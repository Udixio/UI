import { endFrameOf, offsetsOf, type StyleKeyframe } from './keyframes.js';
import type { Contract } from './timing-plan.js';

/**
 * A reduced form (the model, §3.1.4): `fade` animates the opacity and sets the rest, `end` and `start` show the last or
 * the first keyframe at once, `none` writes nothing, and a keyframe is shown at once. A `fade` of a play that repeats (more
 * than one iteration, or `Infinity`) repeats the opacity keyframes on the motion's own timing, and sets the rest to the frame
 * the play ends on (amended 2026-12-11); a motion that names no opacity keeps the one fade it has.
 */
export type ReducedForm = 'fade' | 'end' | 'start' | 'none' | StyleKeyframe;

/** Why a motion is reduced: the policy, `--udx-motion: none` on the element, or a scale of 0. */
export type ReducedCause = 'policy' | 'disabled' | 'zero-scale';

/**
 * What a reduced play writes, as `reducedPlan` plans it. `fade` holds the opacity frames of a one-shot fade, which play on the effects
 * spring (`null`: none); an event's frames take their offsets among all the keyframes of the motion. A fade that repeats (`fadeRepeats`)
 * plays none of them: its caller plays the motion's opacity keyframes on the motion's own timing (`opacityKeysOf`, which keeps their
 * easing), and `fade` holds the same frames without it. `set` is the frame written at once (`null`: none); on an enter, a repeating
 * fade sets the frame its play ends on.
 */
export interface ReducedPlan {
  readonly fade: readonly StyleKeyframe[] | null;
  readonly set: StyleKeyframe | null;
}

const WORDS: ReadonlyMap<string, ReducedForm> = /* @__PURE__ */ new Map<
  string,
  ReducedForm
>([
  ['fade', 'fade'],
  ['end', 'end'],
  ['start', 'start'],
  ['none', 'none'],
  ['instant', 'end'],
  ['static', 'none'],
]);

/** The reduced form a word names (the old words `instant` and `static` included), or undefined. */
export function readReducedWord(word: string): ReducedForm | undefined {
  return WORDS.get(word);
}

const NOTHING: ReducedPlan = { fade: null, set: null };

/** Whether a frame writes a value of opacity. */
const hasOpacity = (frame: StyleKeyframe): boolean =>
  frame.opacity !== undefined && frame.opacity !== null;

/**
 * Whether a motion names an opacity in one of its frames. One that does not gets the fade its reduced form adds, which is released under
 * keep; one that does keeps the opacity it names, as written.
 * @param frames - The keyframes of the motion.
 * @returns Whether one of them writes an opacity.
 */
export function namesOpacity(frames: readonly StyleKeyframe[]): boolean {
  return frames.some(hasOpacity);
}

/**
 * Whether a play repeats: more than one iteration, `Infinity` included, forward or back and forth. A play that runs once does not.
 * @param repeat - The repeat of the play. Only its iterations count: an alternation alone does not make a play repeat.
 * @returns Whether the play repeats.
 */
export function repeatsOf(
  repeat: { iterations?: number; alternate?: boolean } | undefined,
): boolean {
  return (repeat?.iterations ?? 1) > 1;
}

/**
 * Whether the fade of a motion repeats (amended 2026-12-11, §3.1.4): the play repeats, and its frames name an opacity. Only such a
 * fade repeats its opacity on the motion's timing; the fade of a motion that names none is the one fade it had.
 * @param frames - The keyframes of the motion.
 * @param repeat - The repeat of the play.
 * @returns Whether the fade repeats.
 */
export function fadeRepeats(
  frames: readonly StyleKeyframe[],
  repeat: { iterations?: number; alternate?: boolean } | undefined,
): boolean {
  return repeatsOf(repeat) && namesOpacity(frames);
}

/**
 * The opacity keyframes of a motion, as written: each keyframe that names an opacity, with its offset and its easing, which a
 * curve timing reads. A repeating fade plays them, on the motion's own timing; a one-shot fade keeps the opacity alone (`opacityOf`).
 * Their offsets are the ones the Web Animations API gives them among all the keyframes of the motion, so a keyframe that names no
 * opacity still spaces the ones that do.
 * @param frames - The keyframes of the motion.
 * @returns The opacity keyframes, in order.
 */
export function opacityKeysOf(
  frames: readonly StyleKeyframe[],
): StyleKeyframe[] {
  return placedOpacityOf(frames).map(({ frame, offset }) => {
    const keys: StyleKeyframe = { opacity: frame.opacity };
    if (offset !== undefined) keys.offset = offset;
    if (frame.easing !== undefined) keys.easing = frame.easing;
    return keys;
  });
}

/**
 * The keyframes that name an opacity, each with the offset the Web Animations API gives it among all the keyframes of the motion.
 * A keyframe that names no opacity still takes its place in the spacing, so the offsets of the others do not move when it is dropped.
 * A lone opacity keyframe has no spacing to keep: it keeps the offset it wrote (none, usually), and the fade places it at its end,
 * or at its start when the fade is carried from the value shown.
 * @param frames - The keyframes of the motion.
 * @returns Each keyframe that names an opacity, with its offset (undefined when it keeps none), in order.
 */
function placedOpacityOf(
  frames: readonly StyleKeyframe[],
): { frame: StyleKeyframe; offset: number | undefined }[] {
  const offsets = offsetsOf(frames);
  const kept = frames.flatMap((frame, index) =>
    hasOpacity(frame) ? [{ frame, offset: offsets[index] }] : [],
  );
  return kept.length > 1
    ? kept
    : kept.map(({ frame }) => ({ frame, offset: frame.offset }));
}

/** The frame without its opacity and its offset, or null when nothing else is left. */
function restOf(frame: StyleKeyframe): StyleKeyframe | null {
  const entries = Object.entries(frame).filter(
    ([key, value]) => key !== 'opacity' && key !== 'offset' && value !== null,
  );
  return entries.length > 0
    ? (Object.fromEntries(entries) as StyleKeyframe)
    : null;
}

/** The opacity of a frame, at its offset when it has one. */
function opacityFrame(frame: StyleKeyframe): StyleKeyframe {
  return frame.offset === undefined
    ? { opacity: frame.opacity }
    : { opacity: frame.opacity, offset: frame.offset };
}

/** The opacity frames of a motion, at the offsets the Web Animations API gives them, or null when it has none. */
function opacityOf(frames: readonly StyleKeyframe[]): StyleKeyframe[] | null {
  const opacity = placedOpacityOf(frames).map(({ frame, offset }) => {
    const kept: StyleKeyframe = { opacity: frame.opacity };
    if (offset !== undefined) kept.offset = offset;
    return kept;
  });
  return opacity.length > 0 ? opacity : null;
}

/** The frame a reduced end sets: the frame its play ends on, or none when that frame writes nothing. */
function endSetOf(
  frames: readonly StyleKeyframe[],
  repeat: { iterations?: number; alternate?: boolean } = {},
): StyleKeyframe | null {
  const end = endFrameOf(frames, repeat);
  return Object.keys(end).length === 0 ? null : end;
}

/**
 * What a motion shows under a reduced cause, for one phase and one contract. `fade` is `end` under `disabled` and
 * `zero-scale`, and `none` under a driver; `start` is `none` under a state. Under a state, `fade` animates the opacity
 * of the held frame and sets the rest, in both phases; under an event, only opacity animates, and an exit keeps the rest.
 * An event's fade is the opacity the motion names, or, when it names none, the fade the form adds: on an enter, one keyframe at
 * `offset: 0` (from 0 to the element's own opacity, its end left out); on an exit, one keyframe at `offset: 1` (from the element's
 * opacity to 0). On a state's exit the frames returned are read for their keys only, not their values: the registry hands back what it holds.
 * On an enter, a fade whose play repeats (`fadeRepeats`) sets the rest to the frame the play ends on, as `end` does; the others set the
 * last keyframe's rest. The fade of a repeating play is planned by its caller, on the motion's own timing (amended 2026-12-11).
 */
export function reducedPlan(
  frames: readonly StyleKeyframe[],
  form: ReducedForm,
  request: {
    contract: Contract;
    phase: 'enter' | 'exit';
    cause: ReducedCause;
    /** The repeat of the motion, read for an event: a reduced end sets the frame its play ends on. */
    repeat?: { iterations?: number; alternate?: boolean };
  },
): ReducedPlan {
  const last = frames[frames.length - 1];
  if (typeof form !== 'string') return { fade: null, set: form };
  if (form === 'none') return NOTHING;
  if (form === 'fade' && request.contract === 'driver') return NOTHING;
  if (form === 'start' && request.contract === 'state') return NOTHING;
  const effective =
    form === 'fade' && request.cause !== 'policy' ? 'end' : form;
  if (effective === 'end')
    return { fade: null, set: endSetOf(frames, request.repeat) };
  if (effective === 'start') return { fade: null, set: frames[0] };
  if (request.contract === 'state')
    return {
      fade: hasOpacity(last) ? [opacityFrame(last)] : null,
      set: restOf(last),
    };
  if (request.phase === 'exit')
    return {
      fade: opacityOf(frames) ?? [{ opacity: 0, offset: 1 }],
      set: null,
    };
  // A fade that repeats sets the rest to the frame its play ends on, as `end` does; a one-shot fade sets the last keyframe's.
  return {
    fade: opacityOf(frames) ?? [{ opacity: 0, offset: 0 }],
    set: restOf(
      fadeRepeats(frames, request.repeat)
        ? endFrameOf(frames, request.repeat ?? {})
        : last,
    ),
  };
}
