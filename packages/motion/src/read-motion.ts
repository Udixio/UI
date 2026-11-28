// The reader of a motion for the new model (spec §3.1, "Reading a motion"). The core defines motions; the engine reads them into
// what `attach` plays, or into an `UnreadMotion` when it cannot play one.
import {
  canonicalOf,
  checkSpec,
  contentKeyOf,
  isVerbless,
  resolveMotion,
  type MotionReading,
  type MotionRef,
  type MotionSource,
  type MotionSpec,
} from './define-motion.js';
import {
  isMotionFrames,
  keyframeList,
  readKeyframes,
  type StyleKeyframe,
} from './keyframes.js';
import { readReducedWord, type ReducedForm } from './reduced-form.js';

/** A defined motion that the new model cannot play: it has no frames, and `reason` says why. */
export interface UnreadMotion {
  /** The name the motion is defined with; absent for a spec given inline. */
  readonly name?: string;
  /** The content key of the spec (`contentKeyOf`). */
  readonly key: string;
  /** Nothing to play. */
  readonly frames: null;
  /** `no-keyframes`: a layout motion. `empty-keyframe`: a keyframe holds nothing once `draw` and `along` are skipped. */
  readonly reason: 'no-keyframes' | 'empty-keyframe';
}

/** The fields of the old model's SVG keyframes, which the reader skips until the new model reads them. */
const SKIPPED_FIELDS: readonly string[] = ['draw', 'along'];
/** The keys of the motions whose skipped fields were already reported. */
const reportedSkips = new Set<string>();

/** The frames without `draw` and `along`; the skip is reported once per motion in development. */
function withoutSkippedFields(
  frames: readonly StyleKeyframe[],
  key: string,
  development: boolean,
): readonly StyleKeyframe[] {
  if (!frames.some((frame) => SKIPPED_FIELDS.some((field) => field in frame)))
    return frames;
  if (development && !reportedSkips.has(key)) {
    reportedSkips.add(key);
    console.warn(
      '[@udixio/motion] draw and along are not read yet: this motion skips them.',
    );
  }
  return frames.map(
    (frame) =>
      Object.fromEntries(
        Object.entries(frame).filter(
          ([field]) => !SKIPPED_FIELDS.includes(field),
        ),
      ) as StyleKeyframe,
  );
}

/** The keyframes of a spec as a list; none for a layout motion, which has no keyframes. */
function framesOf(
  keyframes: StyleKeyframe | readonly StyleKeyframe[] | undefined,
): readonly StyleKeyframe[] {
  return keyframes === undefined ? [] : keyframeList(keyframes);
}

/** The reduced form of a spec: a spec without a verb as written, a spec with one with its old word read as the new one. */
function reducedOf(spec: Readonly<MotionSpec>): ReducedForm | undefined {
  if (isVerbless(spec)) return spec.reduced;
  return typeof spec.reduced === 'string'
    ? readReducedWord(spec.reduced)
    : undefined;
}

/** An unread motion: its name and key, and the reason it has nothing to play. */
function unread(
  named: { readonly name?: string; readonly key: string },
  reason: UnreadMotion['reason'],
): UnreadMotion {
  return Object.freeze({ ...named, frames: null, reason });
}

/** The reading of a validated spec, under the name it is defined with, if any: a motion the new model cannot play is unread. */
function readSpec(
  spec: Readonly<MotionSpec>,
  name: string | undefined,
  development: boolean,
): MotionReading | UnreadMotion {
  const key = contentKeyOf(spec);
  const named = { ...(name !== undefined && { name }), key };
  const listed = framesOf(spec.keyframes);
  if (listed.length === 0) return unread(named, 'no-keyframes');
  // A legacy motion is read whole or not at all: its draw and along are skipped, and a keyframe left with no property unreads it.
  const frames = isVerbless(spec)
    ? listed
    : withoutSkippedFields(listed, key, development);
  if (!isMotionFrames(frames)) return unread(named, 'empty-keyframe');
  const reduced = reducedOf(spec);
  return Object.freeze({
    ...named,
    frames: readKeyframes(frames),
    ...(spec.timing !== undefined && { timing: spec.timing }),
    delay: isVerbless(spec) ? (spec.delay ?? 0) : 0,
    ...(reduced !== undefined && { reduced }),
  });
}

/** Whether a source is a definition, as `defineMotion` returns it. */
function isMotionRef(
  source: MotionRef | Readonly<MotionSpec>,
): source is MotionRef {
  return 'name' in source && 'spec' in source;
}

/**
 * Read a motion for the new model: a defined name (undefined while no motion of that name is defined), a definition, or a
 * spec of either shape. An inline spec is validated and frozen in development, and kept nowhere. A spec with a verb gives
 * its keyframes, its timing and its reduced form only: its `draw` and `along` fields are skipped, and a motion left with
 * nothing to play (a layout, or a keyframe that held only those fields) is an `UnreadMotion`, whole.
 * @param source - The motion to read.
 * @param development - Whether to report the skipped fields.
 * @returns The reading, the unread motion, or undefined for a name that is not defined yet.
 */
export function readMotion(
  source: MotionSource,
  development: boolean = __MOTION_CHECKS__,
): MotionReading | UnreadMotion | undefined {
  if (typeof source === 'string') {
    const ref = resolveMotion(source);
    return ref && readSpec(ref.spec, ref.name, development);
  }
  if (isMotionRef(source))
    return readSpec(source.spec, source.name, development);
  checkSpec(source);
  return readSpec(canonicalOf(source), undefined, development);
}
