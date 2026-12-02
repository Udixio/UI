// The reader of a motion for the new model (spec §3.1, "Reading a motion"). The core defines motions; the engine reads them into
// what `attach` plays, or into an `UnreadMotion` when it cannot play one.
import {
  canonicalOf,
  contentKeyOf,
  isVerbless,
  resolveMotion,
  specIssuesOf,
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
  /**
   * `no-keyframes`: a layout motion. `empty-keyframe`: a keyframe holds no property, only an offset or an easing.
   * `disappear`: the old verb `disappear`, which the new model does not play. `invalid`: an inline spec that its validator refuses.
   */
  readonly reason: 'no-keyframes' | 'empty-keyframe' | 'disappear' | 'invalid';
  /** The issues of an invalid spec, as `path: code`: present for the reason `invalid` only. */
  readonly issues?: readonly string[];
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

/**
 * The subject of a report about an unread motion: its name, or a motion spec for one given inline.
 * @param read - The unread motion.
 * @returns The subject, as a noun phrase.
 */
export function unreadSubjectOf(read: UnreadMotion): string {
  return read.name === undefined ? 'a motion spec' : `"${read.name}"`;
}

/**
 * Why an unread motion has nothing to play, as the clause that a report puts after its colon.
 * @param read - The unread motion.
 * @returns The reason, as a sentence in lower case.
 */
export function unreadReasonOf(read: UnreadMotion): string {
  switch (read.reason) {
    case 'disappear':
      return 'a disappear motion is the old writing; define its keyframes without a verb and give them to presence as { exit }.';
    case 'invalid':
      return `it is invalid (${(read.issues ?? []).join('; ')}).`;
    case 'no-keyframes':
      return 'it has no keyframes.';
    case 'empty-keyframe':
      return 'a keyframe holds no property, only an offset or an easing.';
  }
}

/** The unread motion of an inline spec that its validator refuses: it has no name, and its key is its issues. */
function invalidUnread(issues: readonly string[]): UnreadMotion {
  const read: UnreadMotion = {
    key: `invalid:${issues.join('; ')}`,
    frames: null,
    reason: 'invalid',
    issues: Object.freeze([...issues]),
  };
  return Object.freeze(read);
}

/** The reading of a validated spec, under the name it is defined with, if any: a motion the new model cannot play is unread. */
function readSpec(
  spec: Readonly<MotionSpec>,
  name: string | undefined,
): MotionReading | UnreadMotion {
  const key = contentKeyOf(spec);
  const named = { ...(name !== undefined && { name }), key };
  if (!isVerbless(spec) && spec.verb === 'disappear')
    return unread(named, 'disappear');
  const frames = framesOf(spec.keyframes);
  if (frames.length === 0) return unread(named, 'no-keyframes');
  if (!isMotionFrames(frames)) return unread(named, 'empty-keyframe');
  const reduced = reducedOf(spec);
  return Object.freeze({
    ...named,
    frames: readKeyframes(frames),
    ...(spec.timing !== undefined && { timing: spec.timing }),
    ...(isVerbless(spec) &&
      spec.timingBy !== undefined && { timingBy: spec.timingBy }),
    ...(isVerbless(spec) &&
      spec.iterations !== undefined && { iterations: spec.iterations }),
    ...(isVerbless(spec) &&
      spec.alternate !== undefined && { alternate: spec.alternate }),
    delay: isVerbless(spec) ? (spec.delay ?? 0) : 0,
    ...(reduced !== undefined && { reduced }),
  });
}

/** Whether a source is a definition, as `defineMotion` returns it: an object with a name and a spec. */
function isMotionRef(source: unknown): source is MotionRef {
  return (
    typeof source === 'object' &&
    source !== null &&
    'name' in source &&
    'spec' in source
  );
}

/**
 * Read a motion for the new model: a defined name (undefined while no motion of that name is defined), a definition, or a
 * spec of either shape. An inline spec is validated in every build and kept nowhere; an invalid one is unread, with its issues,
 * and is never thrown. A spec with a verb gives its keyframes, its timing and its reduced form only, and is unread when its verb is
 * `disappear`. A motion left with nothing to play (a layout, or a keyframe that holds no property) is an `UnreadMotion`, whole.
 * @param source - The motion to read.
 * @returns The reading, the unread motion, or undefined for a name that is not defined yet.
 */
export function readMotion(
  source: MotionSource,
): MotionReading | UnreadMotion | undefined {
  if (typeof source === 'string') {
    const ref = resolveMotion(source);
    return ref && readSpec(ref.spec, ref.name);
  }
  if (isMotionRef(source)) return readSpec(source.spec, source.name);
  const issues = specIssuesOf(source);
  if (issues.length > 0) return invalidUnread(issues);
  return readSpec(canonicalOf(source), undefined);
}
