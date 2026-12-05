// The `in-view` trigger (spec §3.6): out of view, the element waits in the first keyframe of its motion, held at once by a claim of its
// own at level 8. Entering the view plays the motion from that keyframe, and the play replaces the hold. An element in view when it is
// attached is held the same way, and plays on the first report of the view, unless `playWhenVisible` is false. Under a reduced policy,
// and where no view can be read, nothing waits and nothing plays. Nothing is written in the `style` attribute.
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
  viewAmountOf,
  viewedBox,
  visibleBox,
  watchView,
  type ViewAxis,
  type ViewOptions,
} from '../viewport.js';
import type { TriggerRuntime } from '../attach.js';
import {
  type BuiltInBinder,
  once,
  playEventOnce,
  reportOnce,
  runningCounter,
} from './shared.js';

/** Whether two boxes overlap: a box that only touches the other one does not. */
function overlaps(box: DOMRectReadOnly, area: DOMRectReadOnly): boolean {
  return (
    box.left < area.right &&
    box.right > area.left &&
    box.top < area.bottom &&
    box.bottom > area.top
  );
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
export const bindInView: BuiltInBinder = (first) => {
  let current = first;
  const playsOnce = first.option<boolean>('once') ?? true;
  const playWhenVisible = first.option<boolean>('playWhenVisible') ?? true;
  const atEnd = first.option<'release' | 'keep'>('atEnd') ?? 'release';
  const axis = first.option<ViewAxis>('axis') ?? 'block';
  const viewOptions = viewOptionsOf(first);
  /** The element the view is read in: the viewport when it is null. */
  const root = viewOptions.root ?? null;
  /** Whether the element is in view by the last report; undefined before the first one. */
  let visible: boolean | undefined;
  /** Whether the first report is still to come: the element is in view, or out of it, when it is attached. */
  let initial = true;
  /** The root's box the last report was read against: a hold is checked against it. */
  let lastBounds: DOMRectReadOnly | null = null;
  let held: HeldClaim | undefined;
  let handle: MotionHandle | null = null;
  let running = false;
  let stopWatching: () => void = () => undefined;
  let stopPolicy: () => void = () => undefined;

  /**
   * Holds the first keyframe of the motion at once, by a claim of the trigger at level 8. Nothing is held twice.
   * @param reading - The motion whose first keyframe is held.
   */
  function hold(reading: MotionReading): void {
    const [frame] = reading.frames;
    if (held !== undefined || frame === undefined) return;
    held = current.claims.hold(
      sourceOf(
        first.name,
        BUILT_IN_FACTS['in-view'].level,
        current.owner,
        reading,
      ),
      [frame],
      AT_ONCE_PLAN,
      { atOnce: channelsOf([frame]) },
    );
  }

  /**
   * Checks the hold against the root's box, at a report that leaves the element out of view. The hold displaces the box the view is read
   * on, so the held box is read once against the root's box: if the part of it its ancestors leave visible overlaps it, or there is no
   * root's box, the hold is lifted and the element rests out of view. The visible part, not the whole box: an element that a scrolling
   * ancestor clips out of sight waits, even when its own box lies inside the root's. It is read at once, before anything is drawn, so a
   * lifted hold is never seen.
   * @param bounds - The root's box the report was read against, or null.
   */
  function checkHold(bounds: DOMRectReadOnly | null): void {
    if (held === undefined) return;
    if (bounds === null) {
      unhold();
      return;
    }
    const shown = visibleBox(current.element, root);
    if (shown !== null && overlaps(shown, bounds)) unhold();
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
   * Plays the motion from its first keyframe: the play replaces the hold of the element. The play is the element's: a cascade of its
   * target delays it, and a split sends it to the pieces of its text (`playOnTarget`).
   */
  function play(reading: MotionReading): MotionHandle {
    unhold();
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
    const reading = current.motion;
    if (reading === undefined || current.reducedCause() !== null)
      return cancelledHandle();
    if (playsOnce) stopWatching();
    return play(reading);
  }

  /** The reduced policy changes: under it the element is at rest; once it is not, an element still out of view waits again. */
  function sync(): void {
    const reading = current.motion;
    if (reading === undefined) return;
    if (current.reducedCause() !== null) {
      unhold();
      cancelPlay();
    } else if (visible === false) {
      hold(reading);
      checkHold(lastBounds);
    }
  }

  /**
   * The view changes: an element that enters plays, and one that leaves waits in its first keyframe again. The first report decides an
   * element that is in view when it is attached: it plays, unless `playWhenVisible` is false. A report with no root's box plays nothing.
   */
  function onView(inView: boolean, bounds: DOMRectReadOnly | null): void {
    const atAttach = initial;
    initial = false;
    visible = inView;
    lastBounds = bounds;
    const reading = current.motion;
    if (!inView) {
      if (reading !== undefined && current.reducedCause() === null) {
        cancelPlay();
        hold(reading);
        checkHold(bounds);
      }
      return;
    }
    // With `once` the first entry ends the watch, so that the element is never held again.
    if (playsOnce) stopWatching();
    if (reading === undefined || current.reducedCause() !== null) return;
    if (bounds === null || (atAttach && !playWhenVisible)) {
      unhold();
      return;
    }
    play(reading);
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
  const reading = current.motion;
  if (
    playWhenVisible &&
    canReadView() &&
    reading !== undefined &&
    current.reducedCause() === null
  )
    hold(reading);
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
};
