// The `in-view` trigger (spec §3.6): out of view, the element waits in the first keyframe of its motion, held at once by a claim of its
// own at level 8. Entering the view plays the motion from that keyframe, and the play replaces the hold. An element in view when it is
// attached is held the same way, and plays on the first report of the view, unless `playWhenVisible` is false. Under a reduced policy,
// and where no view can be read, nothing waits and nothing plays. Nothing is written in the `style` attribute.
import { playedMotion } from '../played-motion.js';
import { cancelledHandle } from '../compose.js';
import type { HeldClaim } from '../claims.js';
import type { MotionHandle } from '../contract.js';
import type { MotionReading } from '../define-motion.js';
import { channelsOf } from '../keyframes.js';
import { BUILT_IN_FACTS } from '../built-in-triggers.js';
import { sourceOf } from '../manual-play.js';
import { AT_ONCE_PLAN } from '../timing-plan.js';
import { playOnTarget } from '../target.js';
import {
  canReadView,
  rootBoxOf,
  viewAmountOf,
  viewedBox,
  visibleBox,
  watchView,
  type ViewAxis,
  type ViewOptions,
} from '../viewport.js';
import type { TriggerBinding, TriggerRuntime } from '../attach.js';
import { once, playEventOnce, reportOnce, runningCounter } from './shared.js';

/** The area two boxes share: 0 when they do not overlap, and a box that only touches the other one shares none. */
function sharedArea(box: DOMRectReadOnly, area: DOMRectReadOnly): number {
  const width = Math.min(box.right, area.right) - Math.max(box.left, area.left);
  const height =
    Math.min(box.bottom, area.bottom) - Math.max(box.top, area.top);
  return width > 0 && height > 0 ? width * height : 0;
}

/** The view options of the trigger, each one only when its value is given. An amount out of range is read clamped, and reported once. */
function viewOptionsOf(first: TriggerRuntime): ViewOptions {
  const root = first.option<Element | null>('root');
  const margin = first.option<string>('margin');
  const amount = first.option<number>('amount');
  return {
    ...(root !== undefined && { root }),
    ...(margin !== undefined && { margin }),
    ...(amount !== undefined && {
      amount: viewAmountOf(amount, (message) =>
        reportOnce(first.element, first.development, 'amount', message),
      ),
    }),
  };
}

/**
 * The in-view binder. Out of view it holds the first keyframe; entering the view plays the motion from it, once (`once`, true by
 * default) or at each entry. In view when it is attached it is held at once, and plays on the first report, unless `playWhenVisible` is
 * false, which leaves it at rest. Under a reduced policy it rests, and where no view can be read it holds and plays nothing.
 * @param first - The runtime of the trigger.
 * @returns The binding of the trigger.
 */
export function bindInView(first: TriggerRuntime): TriggerBinding {
  let current = first;
  const playsOnce = first.option<boolean>('once') ?? true;
  const playWhenVisible = first.option<boolean>('playWhenVisible') ?? true;
  const atEnd = first.option<'release' | 'keep'>('atEnd') ?? 'release';
  const axis = first.option<ViewAxis>('axis') ?? 'block';
  const viewOptions = viewOptionsOf(first);
  /** The element the view is read in: the viewport when it is null. */
  const root = viewOptions.root ?? null;
  /** The part of the element that must be in view, from 0 to 1. */
  const amount = viewOptions.amount ?? 0;
  /** Whether the element is in view by the last report; undefined before the first one. */
  let visible: boolean | undefined;
  /** Whether the first report is still to come: the element is in view, or out of it, when it is attached. */
  let initial = true;
  /** Whether a replay was asked before the first report: that report does not undo the replay, which plays the entry it would make (F-6). */
  let replayedBeforeReport = false;
  /** Whether a play began where the box at rest was read: the entry the element makes while that play runs is part of it. */
  let coveredEntry = false;
  let held: HeldClaim | undefined;
  let handle: MotionHandle | null = null;
  let running = false;
  let stopWatching: () => void = () => undefined;
  let stopPolicy: () => void = () => undefined;

  /**
   * The motion the trigger plays now: its variable names it, read as it is asked for, and `none` plays nothing (spec §4.6).
   * @returns The motion, `'none'`, or undefined when the trigger has no motion.
   */
  function playedNow(): MotionReading | 'none' | undefined {
    return playedMotion(
      current.element,
      first.name,
      current.motion,
      current.development,
    );
  }

  /**
   * Holds the first keyframe of the motion its variable names now, at once, by a claim of the trigger at level 8: `none` holds nothing.
   * Nothing is held twice, so the variable is read only when a hold is made (N5).
   */
  function hold(): void {
    if (held !== undefined) return;
    const reading = playedNow();
    if (reading === undefined || reading === 'none') return;
    const [frame] = reading.frames;
    if (frame === undefined) return;
    held = current.claims.hold(
      sourceOf(
        first.name,
        BUILT_IN_FACTS['in-view'].level,
        current.owner,
        reading,
        { development: current.development },
      ),
      [frame],
      AT_ONCE_PLAN,
      { atOnce: channelsOf([frame]) },
    );
  }

  /**
   * Whether a box of the element is in view by the rule of the observer (spec §3.6): at least `amount` of the whole box is shared with the
   * root's box. The visible part of the box is read as its ancestors leave it, so that a track that clips the element is read as it shows.
   * @param shown - The visible part of the box, or null when none of it is visible.
   * @returns Whether the box is in view.
   */
  function isInView(shown: DOMRectReadOnly | null): boolean {
    if (shown === null) return false;
    const shared = sharedArea(shown, rootBoxOf(viewOptions, axis));
    if (shared === 0) return false;
    const box = current.element.getBoundingClientRect();
    return shared >= amount * box.width * box.height;
  }

  /** Gives the hold up at once, with nothing left of it: the element is at rest. */
  function unhold(): void {
    held?.handle.cancel();
    held = undefined;
  }

  /** Ends the play that runs, at once, with nothing left of it. */
  function cancelPlay(): void {
    handle?.cancel();
  }

  /**
   * Plays the motion from its first keyframe, as its variable names it when the play starts (N5): the play replaces the hold of the
   * element, and `none` lifts the hold and plays nothing. The play is the element's: a cascade of its target delays it, and a split sends
   * it to the pieces of its text (`playOnTarget`).
   */
  function play(): MotionHandle {
    unhold();
    const reading = playedNow();
    if (reading === undefined || reading === 'none') return cancelledHandle();
    const counted = runningCounter((active) => {
      running = active;
    });
    handle = playOnTarget(
      current,
      'enter',
      { reading, level: BUILT_IN_FACTS['in-view'].level },
      (to) =>
        playEventOnce(
          current,
          reading,
          BUILT_IN_FACTS['in-view'],
          { atEnd, from: 'first' },
          counted,
          to,
        ),
    );
    return handle;
  }

  /**
   * `play({ trigger: 'in-view' })`: plays the motion now, from its first keyframe and in place of the hold, as entering the view does.
   * With `once` the watch ends here, as the first entry ends it. Reduced, or with no motion, it gives a cancelled handle.
   */
  function replay(): MotionHandle {
    if (current.motion === undefined || current.reducedCause() !== null)
      return cancelledHandle();
    if (playsOnce) stopWatching();
    if (initial) replayedBeforeReport = true;
    return play();
  }

  /**
   * Decides a held element at a report that leaves it out of view (spec §3.6: the first report plays from the held keyframe or leaves it
   * held). The hold is taken away for the read of the box at rest, and that read decides in the same task, so that no frame is drawn
   * between the two: a box at rest in view plays from the first keyframe, as entering the view does. A box at rest out of view is held
   * again, unless the held box is in view by the rule of the observer: the observer would then report an entry at once, and the motion
   * would replay over and over, so the hold is lifted and the element rests where it is, without a replay.
   */
  function settleHeld(): void {
    unhold();
    if (isInView(visibleBox(current.element, root))) {
      if (playsOnce) stopWatching();
      coveredEntry = true;
      play();
      return;
    }
    hold();
    if (isInView(visibleBox(current.element, root))) unhold();
  }

  /** The reduced policy changes: under it the element is at rest; once it is not, an element still out of view waits again. */
  function sync(): void {
    if (current.motion === undefined) return;
    if (current.reducedCause() !== null) {
      unhold();
      cancelPlay();
    } else if (visible === false) {
      settleHeld();
    }
  }

  /**
   * The view changes: an element that enters plays, and one that leaves is held again, or plays at once when its box at rest is in view
   * (`settleHeld`). The first report decides an element that is in view when it is attached: it plays, unless `playWhenVisible` is false.
   * Where no view can be read, nothing plays.
   * @param inView - Whether the element is in view by this report.
   */
  function onView(inView: boolean): void {
    const atAttach = initial;
    initial = false;
    visible = inView;
    if (atAttach && replayedBeforeReport) return;
    if (!inView) {
      coveredEntry = false;
      if (current.motion !== undefined && current.reducedCause() === null) {
        cancelPlay();
        settleHeld();
      }
      return;
    }
    // With `once` the first entry ends the watch, so that the element is never held again.
    if (playsOnce) stopWatching();
    if (current.motion === undefined || current.reducedCause() !== null) return;
    if (!canReadView() || (atAttach && !playWhenVisible)) {
      unhold();
      return;
    }
    if (coveredEntry) {
      coveredEntry = false;
      return;
    }
    play();
  }

  /** Stops the trigger: its watch and its policy lease end, and its claims are given back. */
  function dispose(): void {
    stopWatching();
    stopPolicy();
    held?.handle.cancel();
    held = undefined;
    cancelPlay();
  }

  stopPolicy = once(first.onReducedChange(sync));
  // In view when it is attached, it plays too (spec §3.6): its first keyframe is held now, before the first report of the view, so that it is
  // never painted at rest before its play. A reduced policy holds nothing, and so does a view that cannot be read.
  if (
    playWhenVisible &&
    canReadView() &&
    current.motion !== undefined &&
    current.reducedCause() === null
  )
    hold();
  stopWatching = once(
    watchView(viewedBox(first.element), axis, onView, viewOptions),
  );

  return {
    binding: {
      trigger: first.name,
      contract: 'event',
      get handle() {
        return handle;
      },
      get active() {
        return running;
      },
      detach: dispose,
    },
    update(next) {
      current = next;
    },
    replay,
    release() {
      stopWatching();
      stopPolicy();
      held?.release();
      held = undefined;
    },
    detach: dispose,
  };
}
