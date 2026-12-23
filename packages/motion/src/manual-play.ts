// The manual play of the engine (spec §5.1, §3.8): the parts a play takes from the registry, the timing and the claim source of a motion
// played by hand, the reduced parts of a play, and the events of its parts. The triggers of the attachments and `animateStyle` play
// through this module, so that neither imports the other.
import type {
  ClaimListeners,
  ClaimOutcome,
  ClaimRegistry,
  ClaimSource,
} from './claims.js';
import { BUILT_IN_FACTS } from './built-in-triggers.js';
import { composeHandles } from './compose.js';
import type { MotionElement, MotionHandle } from './contract.js';
import { reportsIn } from './development.js';
import type { MotionReading } from './define-motion.js';
import {
  dispatchMotionEnd,
  dispatchMotionStart,
  type MotionPhase,
} from './events.js';
import { readKeyframes, type StyleKeyframe } from './keyframes.js';
import type { SpringRef } from './motion-spec.js';
import {
  motionDisabledIn,
  motionScaleIn,
  timeScaleIn,
} from './motion-style.js';
import { getMotionRuntime } from './runtime.js';
import {
  unreadReasonOf,
  unreadSubjectOf,
  type UnreadMotion,
} from './read-motion.js';
import {
  fadeRepeats,
  namesOpacity,
  opacityKeysOf,
  reducedPlan,
  type ReducedCause,
  type ReducedForm,
} from './reduced-form.js';
import {
  AT_ONCE_PLAN,
  delayedPlan,
  planTiming,
  type Contract,
  type TimingPlan,
} from './timing-plan.js';

/** One part of a play: its frames, the plan that times them, and how it ends. */
export interface PlayPart {
  readonly frames: readonly StyleKeyframe[];
  readonly plan: TimingPlan;
  readonly atEnd: 'release' | 'keep' | 'hold';
  /** Where the part starts on each property it is the top of (`ClaimRegistry.play`); the registry's own rule when it gives none. */
  readonly from?: 'first' | 'current';
}

/**
 * Where a play goes: the element, or one of its pieces (`target.ts`), with the registry of its claims, the delay it starts with (in ms,
 * at the motion scale), and the listeners of the cascade it is one piece of. Without listeners, the play sends its own events.
 */
export interface PlayTarget {
  readonly element: MotionElement;
  readonly claims: ClaimRegistry;
  readonly delay: number;
  readonly events?: ClaimListeners;
}

/** The spring of a reduced fade: the effects spring, as the presence's fade plays it (spec `3.8). */
export const FADE_TIMING: SpringRef = 'spring.default.effects';

/**
 * The plan of a reduced fade (spec §3.1.4, amended 2026-12-09). Only the policy keeps a fade (`reducedPlan`), and the policy reduces the
 * motion without cutting the fade: the fade takes the effects spring at scale 1 and with no delay, whatever `--udx-motion-scale`
 * computes to, the 0 that `motion.css` sets under the policy included.
 * @param frames - The frames of the fade.
 * @returns The plan.
 */
export function fadePlanOf(frames: readonly StyleKeyframe[]): TimingPlan {
  return planTiming(frames, {
    contract: 'event',
    timing: FADE_TIMING,
    scale: 1,
  });
}

/**
 * The plan of a reduced fade that repeats (amended 2026-12-11, §3.1.4): its opacity keyframes repeat on the motion's own timing, with
 * the iterations and the alternation of the motion, as written. The fade is not scaled and has no delay, as every reduced fade has none
 * (ruling R1), so the motion scale never reaches it.
 * @param reading - The motion that is played.
 * @param frames - Its opacity keyframes, as `opacityKeysOf` gives them.
 * @returns The plan.
 */
export function repeatedFadePlanOf(
  reading: MotionReading,
  frames: readonly StyleKeyframe[],
): TimingPlan {
  return planTiming(frames, {
    contract: 'event',
    ...(reading.timing !== undefined && { timing: reading.timing }),
    timingBy: reading.timingBy,
    iterations: reading.iterations,
    alternate: reading.alternate,
    delay: 0,
    scale: 1,
  });
}

/**
 * The parts of a reduced play, in order (spec §3.8): the fade of the opacity on the effects spring, then the frame that is set at once.
 * A fade the motion does not name is one the form adds: it is released, except on the exit of a presence, which holds it. Only an opacity
 * the motion names is kept as written. A form that sets nothing is one part with no frames, which starts and ends in the call that makes it.
 * A fade that repeats runs the opacity of the motion on its own timing, for its iterations, instead of the effects spring (amended
 * 2026-12-11, §3.1.4).
 * @param reading - The motion that is played; its reduced form is `fallback` when it has none.
 * @param cause - Why the motion is reduced.
 * @param atEnd - How the play ends, for the parts that keep what they show.
 * @param phase - `exit` for the exit of a presence.
 * @param fallback - The form of a motion that names none: `end` for a manual play, the default of its trigger otherwise.
 * @returns The parts, each with its frames, its plan and how it ends.
 */
export function reducedPartsOf(
  reading: MotionReading,
  cause: ReducedCause,
  atEnd: PlayPart['atEnd'],
  phase: MotionPhase = 'enter',
  fallback: ReducedForm = 'end',
): PlayPart[] {
  const repeat = {
    iterations: reading.iterations,
    alternate: reading.alternate,
  };
  const { fade, set } = reducedPlan(
    reading.frames,
    reading.reduced ?? fallback,
    { contract: 'event', phase, cause, repeat },
  );
  const parts: PlayPart[] = [];
  if (fade !== null) {
    // A fade that repeats keeps the easing of its opacity keyframes, which a curve timing reads; a one-shot fade keeps the opacity alone.
    const repeating = fadeRepeats(reading.frames, repeat);
    const frames = repeating ? opacityKeysOf(reading.frames) : fade;
    parts.push({
      frames: readKeyframes(frames),
      plan: repeating
        ? repeatedFadePlanOf(reading, frames)
        : fadePlanOf(frames),
      atEnd:
        namesOpacity(reading.frames) || phase === 'exit' ? atEnd : 'release',
    });
  }
  if (set !== null)
    parts.push({ frames: readKeyframes(set), plan: AT_ONCE_PLAN, atEnd });
  return parts.length > 0 ? parts : [{ frames: [], plan: AT_ONCE_PLAN, atEnd }];
}

/**
 * Plays the parts of one motion in the registry, in order. The first part is given `onStart`, and every part `onSettle`. The handle is
 * the registry's own for one part, else the composition of the parts' handles.
 * @param claims - The registry of the element the play is on.
 * @param source - The claim source of the play.
 * @param parts - The parts, in order.
 * @param events - The listeners of the play, when it has any.
 * @returns The handle of the play.
 */
export function playParts(
  claims: ClaimRegistry,
  source: ClaimSource,
  parts: readonly PlayPart[],
  events?: ClaimListeners,
): MotionHandle {
  const plays = parts.map((part, index) =>
    claims.play(source, part.frames, part.plan, part.atEnd, {
      onStart: index === 0 ? events?.onStart : undefined,
      onSettle: events?.onSettle,
      from: part.from,
    }),
  );
  return plays.length === 1
    ? plays[0].handle
    : composeHandles(plays.map((played) => played.handle));
}

/**
 * The events of a play made of parts: `motion-start` when the first part starts, and `motion-end` once every part has settled, with
 * `cancelled` when one of them was. The registry calls the listeners; no other code dispatches the events of a play.
 * @param element - The element the play is on.
 * @param trigger - The trigger the events name: `manual` for a manual play, `presence` for an entry or an exit.
 * @param phase - `enter` for a play that comes in, `exit` for a return.
 * @param reduced - Whether the play is reduced.
 * @param parts - How many parts the play is made of.
 * @returns The listeners of the play.
 */
export function partsEventsOf(
  element: MotionElement,
  trigger: string,
  phase: MotionPhase,
  reduced: boolean,
  parts: number,
): ClaimListeners {
  let open = parts;
  let outcome: ClaimOutcome = 'finished';
  return {
    onStart: () => dispatchMotionStart(element, { trigger, phase, reduced }),
    onSettle(result) {
      if (result === 'cancelled') outcome = 'cancelled';
      open -= 1;
      if (open === 0)
        dispatchMotionEnd(element, { trigger, phase, reduced, outcome });
    },
  };
}

/**
 * Plays a reading now, by hand: the registry takes its parts, in order, and the handle is the registry's own, or the composition of
 * theirs. The events of the play are sent from the registry's notifications, or are those of the cascade the play is one piece of.
 * Under a reduced cause the play takes the reduced parts.
 * @param to - Where the play goes: the element or one of its pieces, with its delay and the events of its cascade.
 * @param owner - The attachment that owns the claims of the play.
 * @param reading - The motion, read.
 * @param atEnd - How the play ends.
 * @returns The handle of the play.
 */
export function playManual(
  to: PlayTarget,
  owner: object,
  reading: MotionReading,
  atEnd: 'release' | 'keep',
): MotionHandle {
  const { element, claims, delay, events } = to;
  const cause = reducedCauseOf(element);
  // A reduced play is not delayed by the cascade: a reduced fade starts at once (spec §3.1.4).
  const parts: PlayPart[] =
    cause === null
      ? [
          {
            frames: reading.frames,
            plan: delayedPlan(planOf(element, reading, 'event'), delay),
            atEnd,
          },
        ]
      : reducedPartsOf(reading, cause, atEnd);
  return playParts(
    claims,
    sourceOf('manual', BUILT_IN_FACTS.manual.level, owner, reading),
    parts,
    events ??
      partsEventsOf(element, 'manual', 'enter', cause !== null, parts.length),
  );
}

/** The computed style of an element, in its own window. */
export function styleOf(element: Element): CSSStyleDeclaration {
  return (element.ownerDocument.defaultView ?? window).getComputedStyle(
    element,
  );
}

/**
 * Why an element's motion is reduced now, read in this order: `--udx-motion: none` on it or on an ancestor, then the reduced policy, then
 * a scale of 0. Null when none holds. `none` comes first, so that it still gives no animation under the policy (spec §3.1.4).
 * @param element - The element.
 * @returns The cause, or null.
 */
export function reducedCauseOf(element: MotionElement): ReducedCause | null {
  const style = styleOf(element);
  if (motionDisabledIn(style)) return 'disabled';
  if (getMotionRuntime().policy.reduced) return 'policy';
  return motionScaleIn(style) === 0 ? 'zero-scale' : null;
}

/**
 * The timing of a reading for an element now: its timing, its delay, and the time scale of the element. An exit takes the exit spring
 * unless the motion has a timing of its own.
 * @param element - The element.
 * @param reading - The motion.
 * @param contract - The contract the motion plays on.
 * @param exit - Whether the play is an exit.
 * @returns The plan.
 */
export function planOf(
  element: MotionElement,
  reading: MotionReading,
  contract: Contract,
  exit = false,
): TimingPlan {
  return planTiming(reading.frames, {
    contract,
    exit,
    ...(reading.timing !== undefined && { timing: reading.timing }),
    timingBy: reading.timingBy,
    iterations: reading.iterations,
    alternate: reading.alternate,
    delay: reading.delay,
    scale: timeScaleIn(styleOf(element)),
  });
}

/**
 * The claim source of a trigger: its level, its name, its owner, the motion it plays, and its rank when it has one.
 * @param name - The name of the trigger.
 * @param level - Its level in the claims.
 * @param owner - The attachment that owns the claim.
 * @param reading - The motion it plays, when it plays one.
 * @param order - The rank at its level, when the caller owns one.
 * @returns The source.
 */
export function sourceOf(
  name: string,
  level: number,
  owner: object,
  reading: MotionReading | undefined,
  placed: { readonly order?: number; readonly development?: boolean } = {},
): ClaimSource {
  return {
    level,
    name,
    owner,
    ...(reading?.name !== undefined && { motion: reading.name }),
    ...(placed.order !== undefined && { order: placed.order }),
    ...(placed.development !== undefined && {
      development: placed.development,
    }),
  };
}

/** The development reports made so far, by element: each motion that `animateStyle` leaves out is reported once on an element. */
const unplayedReports = new WeakMap<Element, Set<string>>();

/**
 * Reports in development, once per element and motion, a motion that `animateStyle` plays nothing of: the element stays at rest.
 * @param element - The element the motion was given to.
 * @param read - The motion, unread.
 * @param development - Whether development reports are made.
 */
export function reportUnplayed(
  element: Element,
  read: UnreadMotion,
  development: boolean,
): void {
  if (!reportsIn(development)) return;
  let made = unplayedReports.get(element);
  if (made === undefined) {
    made = new Set();
    unplayedReports.set(element, made);
  }
  if (made.has(read.key)) return;
  made.add(read.key);
  console.warn(
    `[@udixio/motion] ${unreadSubjectOf(read)} plays nothing with animateStyle: ${unreadReasonOf(read)}`,
  );
}
