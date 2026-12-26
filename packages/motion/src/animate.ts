// The manual play of `animateStyle` (spec §5.1 to §5.3): a motion, or keyframes, plays through the claims of its element as an event
// of level 8. What the play keeps at its end is a held animation of the registry, and nothing is written inline. The entry loads the
// registry, the reader and the player.
import { CLAIM_LEVELS, claimsOf, type ClaimSource } from './claims.js';
import { isMotionDevelopment } from './development.js';
import { cancelledHandle, deferredHandle } from './compose.js';
import type { MotionElement, MotionHandle } from './contract.js';
import {
  onMotionDefined,
  type MotionReading,
  type MotionRef,
  type MotionSource,
  type MotionSpec,
} from './define-motion.js';
import type { StyleKeyframe } from './keyframes.js';
import {
  partsEventsOf,
  planOf,
  playParts,
  reducedCauseOf,
  reducedPartsOf,
  reportUnplayed,
  type PlayPart,
} from './manual-play.js';
import {
  readMotion,
  readUnder,
  type TimingOverlay,
  type UnreadMotion,
} from './read-motion.js';
import type { ReducedForm } from './reduced-form.js';
import { ownerOf } from './reservations.js';
import { AT_ONCE_PLAN, type TimingPlan } from './timing-plan.js';
import type { Timing } from './tokens.js';

export type { StyleKeyframe } from './keyframes.js';

/** The options of `animateStyle` (spec §5.1): the timing, the repeats, the start, the reduced form and the end of the play. */
export interface AnimateStyleOptions {
  /**
   * The timing of the motion: a spring token, or a curve (`{ duration, easing }`, each a token, or milliseconds and a CSS easing). An
   * option wins over the same key of the motion. Without one, each property takes the default spring of its kind.
   */
  timing?: Timing;
  /** The timing of some keys of the keyframes, as written; a key that is not named takes `timing`. */
  timingBy?: Readonly<Record<string, Timing>>;
  /** Milliseconds before the motion starts, multiplied by the motion scale as the duration is; 0 by default. */
  delay?: number;
  /** How many times the motion plays, `Infinity` for a loop; 1 by default. */
  iterations?: number;
  /** Whether each iteration plays back and forth; false by default. */
  alternate?: boolean;
  /**
   * Where the play starts: true, from the values the element shows; false, from the first keyframe as written, even when the property
   * shows another value. True by default for a single keyframe, false for a list.
   */
  carry?: boolean;
  /**
   * What reduced motion shows: the end, the start, a fade, nothing, or a given frame; the start for an infinite play, the end otherwise.
   * A `fade` of a play that repeats (`iterations` above 1, or `Infinity`) repeats the opacity keyframes of the motion on its own timing,
   * with the same iterations and alternation, and sets the other properties at once to the frame the play ends on. A motion that names
   * no opacity fades once, as a play that runs once does; under `--udx-motion: none` or a scale of 0 a fade is the end, with no fade.
   */
  reduced?: ReducedForm;
  /** What the play leaves at its end: a held animation, or nothing; 'keep' by default. */
  atEnd?: 'release' | 'keep';
  /** Whether `motion-start` and `motion-end` are dispatched with the trigger `manual`; false by default. */
  events?: boolean;
  /** Go to the end frame now, with no motion, and settle the handle; false by default. */
  atOnce?: boolean;
}

/**
 * Plays a motion on an element (spec §5.1): keyframes, a motion name, a definition, or a spec of the motion model. The play is an event
 * of level 8 on the claims of the element. What it keeps at its end is a held animation of the registry: nothing is written inline.
 * @param element - The element the motion plays on.
 * @param what - The keyframes (one, or a list), a motion name (a name not defined yet plays once it is), a definition, or a spec.
 * @param options - The options of the play.
 * @returns The handle of the play.
 */
export function animateStyle(
  element: MotionElement,
  what: StyleKeyframe | readonly StyleKeyframe[] | MotionSource,
  options: AnimateStyleOptions = {},
): MotionHandle {
  validateOptions(options);
  const source = motionOf(what);
  const read = readMotion(source, timingOf(options));
  if (read === undefined) return playWhenDefined(element, source, options);
  return playRead(element, read, options);
}

/**
 * What the motion argument is: a name, a definition (`name` and `spec`), a spec (a `keyframes` key), or keyframes, which are read as a
 * spec without a verb. No CSS property is named `name`, `spec` or `keyframes`.
 * @param what - The argument of `animateStyle`.
 * @returns The motion source.
 */
function motionOf(
  what: StyleKeyframe | readonly StyleKeyframe[] | MotionSource,
): MotionSource {
  if (typeof what === 'string') return what;
  if (Array.isArray(what))
    return { keyframes: what as readonly StyleKeyframe[] };
  if ('name' in what && 'spec' in what) return what as MotionRef;
  if ('keyframes' in what) return what as Readonly<MotionSpec>;
  return { keyframes: what as StyleKeyframe };
}

/**
 * A name not defined yet: nothing is written, and the play starts when the name is defined. Cancelled first, it ends at once, and it
 * stops waiting for the name.
 * @param element - The element the motion plays on.
 * @param source - The motion, which is not read yet.
 * @param options - The options of the play.
 * @returns The handle of the play, which is the play's own once it starts.
 */
function playWhenDefined(
  element: MotionElement,
  source: MotionSource,
  options: AnimateStyleOptions,
): MotionHandle {
  let stop = (): void => undefined;
  const waiting = deferredHandle(() => stop());
  stop = onMotionDefined(() => {
    const read = readMotion(source, timingOf(options));
    if (read === undefined) return;
    stop();
    waiting.resolve(playRead(element, read, options));
  });
  return waiting.handle;
}

/**
 * Plays a reading now: the registry takes its parts, in order. A motion with nothing to play is reported, and its handle is cancelled.
 * @param element - The element the motion plays on.
 * @param given - The reading, or the unread motion.
 * @param options - The options of the play.
 * @returns The handle of the play.
 */
function playRead(
  element: MotionElement,
  given: MotionReading | UnreadMotion,
  options: AnimateStyleOptions,
): MotionHandle {
  const read = readUnder(given, 'event');
  if (read.frames === null) {
    reportUnplayed(element, read, isMotionDevelopment());
    return cancelledHandle();
  }
  const reading = withOptions(read, options);
  const atEnd = options.atEnd ?? 'keep';
  // `carry` is where the play starts (spec §5.1, ruling 21): the registry obeys it, and the keyframes are played as written.
  const from =
    (options.carry ?? reading.frames.length === 1) ? 'current' : 'first';
  // A play set at once plans no part and reports nothing without events, so it reads no style for the reduced cause (spec §5.1).
  const cause =
    options.atOnce && !options.events ? null : reducedCauseOf(element);
  const parts: PlayPart[] = options.atOnce
    ? [{ frames: reading.frames, plan: atOnceOf(reading), atEnd }]
    : cause === null
      ? [
          {
            frames: reading.frames,
            plan: planOf(element, reading, 'event'),
            atEnd,
            from,
          },
        ]
      : reducedPartsOf(
          reading,
          cause,
          atEnd,
          'enter',
          reading.iterations === Infinity ? 'start' : 'end',
        ).map((part) =>
          // `from` is the caller's word for the part that plays; a part set at once plays nothing, so it has none (ruling 21).
          part.plan === AT_ONCE_PLAN ? part : { ...part, from },
        );
  const source: ClaimSource = {
    level: CLAIM_LEVELS.event,
    name: ownerOf(element) ?? 'animateStyle',
    ...(reading.name !== undefined && { motion: reading.name }),
  };
  // `events` dispatches motion-start and motion-end with the trigger `manual`, reduced or not (spec §5.1).
  const events = options.events
    ? partsEventsOf(element, 'manual', 'enter', cause !== null, parts.length)
    : undefined;
  return playParts(claimsOf(element), source, parts, events);
}

/**
 * The plan of an `atOnce` play: it has no timing group, so it ends inside its call, and it keeps the repeat of the motion, which says
 * the keyframe the play ends on (`endFrameOf`).
 * @param reading - The reading, with the options of the call.
 * @returns The plan.
 */
function atOnceOf(reading: MotionReading): TimingPlan {
  return {
    ...AT_ONCE_PLAN,
    repeat: {
      iterations: reading.iterations ?? 1,
      alternate: reading.alternate ?? false,
    },
  };
}

/**
 * The timing of the call, which is read with the spec: a keyframe easing is valid under a curve timing only (spec §3.1), so the spec
 * is validated with the timing the call gives it.
 * @param options - The options of the call.
 * @returns The timing of the call, for the keys the call gives.
 */
function timingOf(options: AnimateStyleOptions): TimingOverlay {
  return {
    ...(options.timing !== undefined && { timing: options.timing }),
    ...(options.timingBy !== undefined && { timingBy: options.timingBy }),
  };
}

/**
 * The reading with the options of the call: an option wins over the same key of the motion.
 * @param read - The reading of the motion.
 * @param options - The options of the call.
 * @returns The reading to play.
 */
function withOptions(
  read: MotionReading,
  options: AnimateStyleOptions,
): MotionReading {
  return {
    ...read,
    ...(options.timing !== undefined && { timing: options.timing }),
    ...(options.timingBy !== undefined && { timingBy: options.timingBy }),
    ...(options.delay !== undefined && { delay: options.delay }),
    ...(options.iterations !== undefined && { iterations: options.iterations }),
    ...(options.alternate !== undefined && { alternate: options.alternate }),
    ...(options.reduced !== undefined && { reduced: options.reduced }),
  };
}

/**
 * The options that are numbers are checked: an iteration count is a whole number above 0 (or `Infinity`), and a delay a number of ms.
 * @param options - The options of the call.
 */
function validateOptions(options: AnimateStyleOptions): void {
  const iterations = options.iterations ?? 1;
  if (
    !(iterations > 0) ||
    (iterations !== Infinity && !Number.isInteger(iterations))
  )
    throw new RangeError('Invalid iterations');
  const delay = options.delay ?? 0;
  if (!Number.isFinite(delay) || delay < 0)
    throw new RangeError('Invalid delay');
}
