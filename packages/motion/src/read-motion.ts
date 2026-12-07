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
import { isRecord } from './record.js';
import { motionManifestBase } from './manifest-contract.js';
import {
  isMotionFrames,
  keyframeList,
  readKeyframes,
  type StyleKeyframe,
} from './keyframes.js';
import { readReducedWord, type ReducedForm } from './reduced-form.js';
import type { Timing } from './tokens.js';

/**
 * The timing of a call, which joins the spec before the spec is read and validated: a keyframe easing is valid under a curve timing
 * only (spec §3.1), so the validation needs the timing the call gives.
 */
export interface TimingOverlay {
  readonly timing?: Timing;
  readonly timingBy?: Readonly<Record<string, Timing>>;
}

/** A verb the new model refuses, as the manifest names it (`domains.refusedVerbs`): the reason of an unread motion of that verb is the verb. */
type RefusedVerb = (typeof motionManifestBase.domains.refusedVerbs)[number];

/** Whether a verb is one the new model refuses. */
function isRefusedVerb(verb: string): verb is RefusedVerb {
  return (motionManifestBase.domains.refusedVerbs as readonly string[]).includes(verb);
}

/** What an unread motion of a refused verb says: the new model refuses each one, and names what to write instead. */
const REFUSED_VERB_REASON: Readonly<Record<RefusedVerb, string>> = {
  disappear:
    'a disappear motion is the old writing; define its keyframes without a verb and give them to presence as { exit }.',
};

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
   * A refused verb, such as `disappear`: the old verb, which the new model does not play; the reason is that verb. `invalid`: an inline spec that its validator refuses.
   */
  readonly reason: 'no-keyframes' | 'empty-keyframe' | 'invalid' | RefusedVerb;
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

/**
 * The spec with the timing of a call, for a spec without a verb: the timing the validator reads. An option wins over the same key of the
 * spec. A spec with a verb keeps its own timing here, and the reading takes the call's timing over it (`playRead`).
 * A value that is not an object is returned as it is: the validator reads it unread.
 * @param spec - The spec, as written.
 * @param overlay - The timing of the call; a key it does not give keeps the spec's own.
 * @returns The spec with the timing of the call.
 */
function withTiming(
  spec: Readonly<MotionSpec>,
  overlay: TimingOverlay,
): Readonly<MotionSpec> {
  return isRecord(spec) && isVerbless(spec) ? { ...spec, ...overlay } : spec;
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
  if (isRefusedVerb(read.reason)) return REFUSED_VERB_REASON[read.reason];
  switch (read.reason) {
    case 'invalid':
      return `it is invalid (${(read.issues ?? []).join('; ')}).`;
    case 'no-keyframes':
      return 'it has no keyframes.';
    case 'empty-keyframe':
      return 'a keyframe holds no property, only an offset or an easing.';
  }
}

/** The unread motion of a spec that its validator refuses: its name if it is defined, and its key is its issues. */
function invalidUnread(issues: readonly string[], name?: string): UnreadMotion {
  const read: UnreadMotion = {
    ...(name !== undefined && { name }),
    key: `invalid:${issues.join('; ')}`,
    frames: null,
    reason: 'invalid',
    issues: Object.freeze([...issues]),
  };
  return Object.freeze(read);
}

/** Whether a call gives a timing, which changes a spec without a verb: only then is the spec validated again. */
function changesSpec(overlay: TimingOverlay): boolean {
  return overlay.timing !== undefined || overlay.timingBy !== undefined;
}

/**
 * The reading of a defined spec under the timing of a call. A call that changes a spec without a verb validates the merged spec, as an
 * inline spec is validated: a keyframe easing under a spring, or a bad timingBy, is an unread motion, never a throw.
 * @param spec - The defined spec, as it was defined.
 * @param name - The name the spec is defined with.
 * @param overlay - The timing of the call.
 * @returns The reading, or the unread motion.
 */
function readDefined(
  spec: Readonly<MotionSpec>,
  name: string,
  overlay: TimingOverlay,
): MotionReading | UnreadMotion {
  if (!isVerbless(spec) || !changesSpec(overlay)) return readSpec(spec, name);
  const merged = withTiming(spec, overlay);
  const issues = specIssuesOf(merged);
  return issues.length > 0
    ? invalidUnread(issues, name)
    : readSpec(canonicalOf(merged), name);
}

/** The reading of a validated spec, under the name it is defined with, if any: a motion the new model cannot play is unread. */
function readSpec(
  spec: Readonly<MotionSpec>,
  name: string | undefined,
): MotionReading | UnreadMotion {
  const key = contentKeyOf(spec);
  const named = { ...(name !== undefined && { name }), key };
  if (!isVerbless(spec) && isRefusedVerb(spec.verb))
    return unread(named, spec.verb);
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
 * Read a defined motion by its name, as it was defined: a definition was validated when it was defined, so this reading validates
 * nothing and links no validator. The binders read the motion a variable names at each play through it (`playedMotion`); a page that
 * never reads an inline spec keeps the validator out of its bundle.
 * @param name - The name the motion is defined with.
 * @returns The reading, the unread motion, or undefined for a name that is not defined yet.
 */
export function readNamedMotion(
  name: string,
): MotionReading | UnreadMotion | undefined {
  const ref = resolveMotion(name);
  return ref && readSpec(ref.spec, ref.name);
}

/**
 * Read a motion for the new model: a defined name (undefined while no motion of that name is defined), a definition, or a
 * spec of either shape. A spec is validated in every build and kept nowhere, the merged one when the call gives a timing; an invalid
 * one is unread, with its issues, and is never thrown. A spec with a verb gives its keyframes, its timing and its reduced form only,
 * and is unread when its verb is refused (`disappear`). A motion left with nothing to play (a layout, or a keyframe that holds no property) is
 * an `UnreadMotion`, whole.
 * @param source - The motion to read.
 * @param overlay - The timing of the call, which joins the spec before it is validated and read.
 * @returns The reading, the unread motion, or undefined for a name that is not defined yet.
 */
export function readMotion(
  source: MotionSource,
  overlay: TimingOverlay = {},
): MotionReading | UnreadMotion | undefined {
  if (typeof source === 'string') {
    if (!changesSpec(overlay)) return readNamedMotion(source);
    const ref = resolveMotion(source);
    return ref && readDefined(ref.spec, ref.name, overlay);
  }
  if (isMotionRef(source))
    return readDefined(source.spec, source.name, overlay);
  const spec = withTiming(source, overlay);
  const issues = specIssuesOf(spec);
  if (issues.length > 0) return invalidUnread(issues);
  return readSpec(canonicalOf(spec), undefined);
}
