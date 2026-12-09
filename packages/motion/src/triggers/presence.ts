// The presence trigger of the engine (spec §3.5 to §3.8): the entry of an element that is present, the exit of one that is not, the phase
// each leaves on the element, and the inert hold of an exit. attach.ts registers it under the built-in name `presence`; its plays
// are claims of level 9 on the registry of the element.
import { playedMotion } from '../played-motion.js';
import type {
  Binding,
  PresenceRuntime,
  TriggerBinding,
  TriggerRuntime,
} from '../attach.js';
import {
  partsEventsOf,
  planOf,
  playParts,
  reducedPartsOf,
  sourceOf,
  type PlayPart,
  type PlayTarget,
} from '../manual-play.js';
import { flushLayoutAround, isHtmlElement } from '../layout-loader.js';
import {
  endHiddenExit,
  holdHiddenDisplay,
  isHiddenDisplayHeld,
  releaseHiddenHold,
} from '../hidden-presence.js';
import { pinOutOfFlow } from '../pin.js';
import { AT_ONCE_PLAN, delayedPlan } from '../timing-plan.js';
import { playOnTarget, wholeOf } from '../target.js';
import { CLAIM_LEVELS } from '../claims.js';
import { seekToEnd } from '../compose.js';
import type { MotionHandle } from '../contract.js';
import type { MotionReading } from '../define-motion.js';
import { backwardsOf, readKeyframes } from '../keyframes.js';
import {
  holdInert,
  presencePhaseOf,
  writePhase,
  type InertHold,
} from '../presence-state.js';

/** How a play of the presence ends: `finished` at its end, `cancelled` when a later claim replaces it, or when it is cancelled. */
type Outcome = 'finished' | 'cancelled';

/**
 * The reading of an exit that is the entry played backwards: its keyframes reversed (`backwardsOf`), with the timing and the reduced form
 * of the entry. It has no delay: the delay of an entry says when that entry starts, and its exit starts at once (spec §3.5).
 */
function backwardsReadingOf(entry: MotionReading): MotionReading {
  return {
    ...entry,
    frames: readKeyframes(backwardsOf(entry.frames)),
    delay: 0,
  };
}

/** Whether a runtime is the presence runtime: the common one, extended with `present()`. */
function isPresenceRuntime(
  runtime: TriggerRuntime,
): runtime is PresenceRuntime {
  return typeof (runtime as { present?: unknown }).present === 'function';
}

/**
 * The presence of an element (spec §3.5 to §3.8): its entry when it is shown, its exit when it is hidden, and the phase it writes. An
 * exit holds its last keyframe, as the presence's own claim, until the element is shown again or is hidden through its `hidden`
 * attribute. Each play is told its start and its end, and is reduced under the cause the runtime reports when it starts. A change of the
 * `hidden` attribute is told to the layout around the element: at once, or, when the element is hidden during its exit, when that exit ends
 * (spec §3.9). With `flow: 'release'`, the element leaves the flow as its exit starts, and returns to it when it is shown again.
 * @param runtime - The runtime the trigger is bound with: the presence runtime, which extends the common one.
 * @returns The binding: `setPresent` shows and hides the element; `release` and `detach` remove the presence, with no exit.
 */
export function presenceTrigger(runtime: TriggerRuntime): TriggerBinding {
  // The engine binds the presence with the presence runtime (attachment.ts, runtimeFor): any other runtime is a wiring error, said at once.
  if (!isPresenceRuntime(runtime))
    throw new TypeError(
      'The presence trigger is bound with the presence runtime, which has present(): it was given the runtime of another trigger.',
    );
  const first = runtime;
  const { element } = first;
  let current: TriggerRuntime = first;
  let present = first.present();
  let stopped = false;
  let handle: MotionHandle | null = null;
  let hold: InertHold | undefined;
  let outcome: Promise<Outcome> = Promise.resolve('finished');
  /** The hold of an exit that has ended: it ends once the element is hidden through its `hidden` attribute. */
  let held: MotionHandle | null = null;
  /** The exit that is playing, if any: while it plays, a hide is told to the layout when the exit ends, not before (spec §3.9). */
  let leaving: MotionHandle | null = null;
  /** The element an exit with `flow: 'release'` took out of the flow, with the function that puts its inline styles back: set until it is shown again or removed. */
  let pinned: { box: HTMLElement; restore: () => void } | undefined;
  const stopWatchingPolicy = first.onReducedChange(() => {
    // The policy turning reduced seeks a play in progress to its end (spec §3.8).
    if (handle !== null && current.reducedCause() !== null) seekToEnd(handle);
  });

  /**
   * The reading an exit plays: the one it names, else the entry played backwards, which `--udx-motion-exit` replaces (spec §4.6). Undefined
   * when the element leaves at once: an exit given `none` names no motion, an element with no entry has nothing to play backwards, and the
   * variable may say `none`.
   */
  function exitOf(): MotionReading | undefined {
    let bound: MotionReading | undefined;
    if (current.exit === undefined)
      bound =
        current.motion === undefined
          ? undefined
          : backwardsReadingOf(current.motion);
    else if (current.exit !== 'none') bound = current.exit;
    const exit = playedMotion(element, 'exit', bound, current.development);
    return exit === 'none' ? undefined : exit;
  }

  /**
   * Plays a reading as the presence: at level 9, reduced under the cause now, with its events. `atOnce` plays it with no timing and no
   * events: the exit of an element that is absent when it is attached, which has no timing to cascade. Otherwise the play goes to the
   * target of the element: a cascade delays it, and a split sends it to the pieces of its text (`playOnTarget`).
   */
  function play(
    reading: MotionReading,
    phase: 'enter' | 'exit',
    atEnd: 'release' | 'hold',
    atOnce: boolean,
  ): MotionHandle {
    if (atOnce) return playAt(reading, phase, atEnd, true, wholeOf(current));
    return playOnTarget(
      current,
      phase,
      { reading, level: CLAIM_LEVELS.presence },
      (to) => playAt(reading, phase, atEnd, false, to),
    );
  }

  /** Plays a reading as the presence, now, on the target it is given: the part of `play` that the target calls. */
  function playAt(
    reading: MotionReading,
    phase: 'enter' | 'exit',
    atEnd: 'release' | 'hold',
    atOnce: boolean,
    to: PlayTarget,
  ): MotionHandle {
    const cause = current.reducedCause();
    const source = sourceOf(
      'presence',
      CLAIM_LEVELS.presence,
      current.owner,
      reading,
    );
    const parts: PlayPart[] = (
      cause === null
        ? [
            {
              frames: reading.frames,
              plan: planOf(to.element, reading, 'event', phase === 'exit'),
              atEnd,
            },
          ]
        : reducedPartsOf(
            to.element,
            { ...reading, reduced: reading.reduced ?? 'fade' },
            cause,
            atEnd,
            phase,
          )
    ).map((part) => ({ ...part, plan: delayedPlan(part.plan, to.delay) }));
    if (atOnce)
      return playParts(
        to.claims,
        source,
        parts.map((part) => ({ ...part, plan: AT_ONCE_PLAN })),
      );
    return playParts(
      to.claims,
      source,
      parts,
      to.events ??
        partsEventsOf(
          to.element,
          'presence',
          phase,
          cause !== null,
          parts.length,
        ),
    );
  }

  /**
   * Shows the element: its exit's hold ends, and its entry plays from the values shown, as `--udx-motion-enter` names it (spec §4.6). Without an
   * entry, or with `none`, the element is at rest.
   */
  function enter(): Promise<Outcome> {
    releaseHiddenHold(element);
    hold?.release();
    hold = undefined;
    held = null;
    abandonLeaving();
    returnToFlow();
    const previous = handle;
    const entry = playedMotion(
      element,
      'enter',
      current.motion,
      current.development,
    );
    handle = null;
    if (entry === undefined || entry === 'none') {
      writePhase(element, 'rest');
      previous?.cancel();
      return Promise.resolve('finished');
    }
    writePhase(element, 'enter');
    const played = play(entry, 'enter', 'release', false);
    handle = played;
    // The exit it replaces is cancelled once the entry is above it, so the entry starts from the values the exit shows.
    previous?.cancel();
    void played.finished.then((result) => {
      if (handle === played && result === 'finished')
        writePhase(element, 'rest');
    });
    return played.finished;
  }

  /**
   * Hides the element: its phase is `exit`, its focus moves and it is `inert` (or once focus has left it), and its exit plays. `atOnce`
   * holds the exit's last keyframe with no transition, as for an element attached absent.
   */
  function leave(atOnce: boolean): Promise<Outcome> {
    // An element its page hid with `hidden`, and that no setPresentByHidden holds, keeps its own display while its exit plays, as that hold
    // keeps it: its focus moves and its exit plays in place (spec §3.5). The display is held first, so the focus move reads it as shown.
    const natural =
      !atOnce && element.hasAttribute('hidden') && !isHiddenDisplayHeld(element)
        ? holdHiddenDisplay(element)
        : undefined;
    // The hold first: the focus move it may make is read with the phase the element had, not `exit` (spec §3.5).
    const inert = holdInert(
      element,
      current.option<Element | (() => Element | null | undefined)>(
        'restoreFocus',
      ),
      current.development,
    );
    writePhase(element, 'exit');
    hold = inert;
    const previous = handle;
    handle = null;
    const exit = exitOf();
    if (exit === undefined) {
      inert.settle();
      previous?.cancel();
      if (natural !== undefined) endHiddenExit(element, natural);
      return Promise.resolve('finished');
    }
    // The element leaves the flow as its exit starts, when the presence says so: its neighbours close the gap while it fades.
    if (!atOnce) leaveFlow();
    const played = play(exit, 'exit', 'hold', atOnce);
    handle = played;
    leaving = played;
    previous?.cancel();
    if (atOnce) inert.settle();
    void played.finished.then((result) => {
      if (leaving === played) leaving = null;
      if (handle !== played || result !== 'finished') return;
      inert.settle();
      held = played;
      if (element.hasAttribute('hidden')) {
        endHold();
        // The exit ends as the legacy hidden presence ends it (`setPresentByHidden`): an element with no box is held out of the flow.
        endHiddenExit(element, getComputedStyle(element).display);
      }
    });
    return played.finished;
  }

  /** Ends the hold of an exit that has ended: an element hidden through its `hidden` attribute has no animation left (spec §3.5). */
  function endHold(): void {
    held?.cancel();
    if (handle === held) handle = null;
    held = null;
  }

  /** Tells the layout around the element that it has left the flow, or has returned to it (spec §3.9). */
  function announce(): void {
    if (isHtmlElement(element)) flushLayoutAround(element);
  }

  /** Drops the exit that is playing, if any, without its end: an element still hidden has left the flow, and the layout is told now. */
  function abandonLeaving(): void {
    if (leaving === null) return;
    leaving = null;
    if (element.hasAttribute('hidden')) announce();
  }

  /**
   * Takes the element out of the flow as its exit starts, when the presence says `flow: 'release'` (the out-of-flow exit of the old model):
   * the element keeps its box where it stands, its neighbours close the gap while it fades. Under reduced motion it stays in the flow, as its
   * exit plays in place then; a binding that is already out of the flow keeps its pin.
   */
  function leaveFlow(): void {
    const box = current.box;
    if (
      pinned !== undefined ||
      current.option<string>('flow') !== 'release' ||
      current.reducedCause() !== null ||
      !isHtmlElement(box)
    )
      return;
    pinned = { box, restore: pinOutOfFlow(box) };
    flushLayoutAround(box);
  }

  /** Puts the element back into the flow, if its exit took it out: its neighbours make room again. */
  function returnToFlow(): void {
    if (pinned === undefined) return;
    const { box, restore } = pinned;
    pinned = undefined;
    restore();
    if (box.isConnected) flushLayoutAround(box);
  }

  /** Shows or hides the element: resolves when its entry or its exit has ended, and never rejects. */
  function setPresent(next: boolean): Promise<Outcome> {
    if (stopped) return Promise.resolve('cancelled');
    if (next === present) {
      // A hide asked again, on an element that is now hidden, ends the hold its exit left.
      if (!next && held !== null && element.hasAttribute('hidden')) endHold();
      return outcome;
    }
    present = next;
    outcome = next ? enter() : leave(false);
    return outcome;
  }

  /**
   * Shows an element that its author shows by removing its `hidden` attribute, as HTML does, while the presence has it absent: this is
   * `setPresent(true)`, and the attachment is told, so that a box bound later is present too. `setPresentByHidden` sets the presence present
   * with the removal it makes, so only a removal made by hand reaches here absent.
   */
  function showByHand(): void {
    first.shownByHand();
    void setPresent(true);
  }

  /** Removes the presence: its play ends, its hold and its `inert` are released, and its phase is removed. No exit plays. */
  function dispose(): void {
    if (stopped) return;
    stopped = true;
    stopWatchingPolicy();
    const playing = handle;
    handle = null;
    held = null;
    playing?.cancel();
    abandonLeaving();
    hold?.release();
    hold = undefined;
    watchHidden.disconnect();
    releaseHiddenHold(element);
    returnToFlow();
    writePhase(element, null);
  }

  /**
   * The `hidden` attribute of the element, watched while the presence is bound. Hiding or showing the element takes it out of the flow or back
   * into it, a change the layout does not see (the presence writes the phase the layout ignores): the presence tells the layout around the
   * element when no exit is playing, and a hide ends the hold that an exit left. A hide during an exit is told when that exit ends.
   */
  const watchHidden = new MutationObserver(() => {
    if (element.hasAttribute('hidden')) {
      endHold();
      // Hidden while its exit plays: the exit's end tells the layout, as the legacy hidden presence does.
      if (leaving !== null) return;
    } else if (!present) showByHand();
    announce();
  });
  watchHidden.observe(element, {
    attributes: true,
    attributeFilter: ['hidden'],
  });

  // At bind: an absent element takes its exit's last keyframe at once, unless it was shown when it was set absent while it waited for its
  // motion: then its exit plays now (`exitOnBind`). A present one enters, unless it is content painted before it was attached, which
  // stays at rest.
  if (!present) outcome = leave(!first.exitOnBind);
  else if (first.enterOnAttach && presencePhaseOf(element) !== 'rest')
    outcome = enter();
  else {
    writePhase(element, 'rest');
  }

  const binding: Binding = {
    trigger: 'presence',
    contract: 'event',
    get handle() {
      return handle;
    },
    get active() {
      return present;
    },
    detach: dispose,
  };
  return {
    binding,
    update(next) {
      current = next;
    },
    setPresent,
    release: dispose,
    detach: dispose,
  };
}
