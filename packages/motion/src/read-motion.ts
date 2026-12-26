// The reader of a motion for the new model (spec §3.1, "Reading a motion"). The core defines motions; the engine reads them into
// what `attach` plays, or into an `UnreadMotion` when it cannot play one.
import {
  contentKeyOf,
  issuesUnder,
  resolveMotion,
  validateMotionSpec,
  type MotionReading,
  type MotionRef,
  type MotionSource,
  type MotionSpec,
} from './define-motion.js';
import { canonicalOf } from './definition-store.js';
import { REMOVED_FIELDS, type RemovedFieldPath } from './motion-spec.js';
import { isRecord } from './record.js';
import {
  isMotionFrames,
  keyframeList,
  readKeyframes,
  type StyleKeyframe,
} from './keyframes.js';
import type { Contract } from './timing-plan.js';
import type { Timing } from './tokens.js';

/**
 * The timing of a call, which joins the spec before the spec is read and validated: a keyframe easing is valid under a curve timing
 * only (spec §3.1), so the validation needs the timing the call gives.
 */
export interface TimingOverlay {
  readonly timing?: Timing;
  readonly timingBy?: Readonly<Record<string, Timing>>;
}

/** Whether a path is the path of a field that a motion spec does not take, as the validator names it. */
function isRemovedFieldPath(path: string): path is RemovedFieldPath {
  return REMOVED_FIELDS.some((field) => path === `/spec/${field}`);
}

/** A defined motion that the new model cannot play: it has no frames, and `reason` says why. */
export interface UnreadMotion {
  /** The name the motion is defined with; absent for a spec given inline. */
  readonly name?: string;
  /** The content key of the spec (`contentKeyOf`). */
  readonly key: string;
  /** Nothing to play. */
  readonly frames: null;
  /**
   * `no-keyframes`: a spec with no keyframe. `empty-keyframe`: a keyframe holds no property, only an offset or an easing.
   * `invalid`: a spec its validator refuses. A spec that carries a field it does not take, such as `verb`, gives the path of that field.
   */
  readonly reason:
    'no-keyframes' | 'empty-keyframe' | 'invalid' | RemovedFieldPath;
  /** The issues of an invalid spec, as `path: code`: present for the reason `invalid` only. */
  readonly issues?: readonly string[];
}

/** The keyframes of a spec as a list; none when it has none. */
function framesOf(
  keyframes: StyleKeyframe | readonly StyleKeyframe[] | undefined,
): readonly StyleKeyframe[] {
  return keyframes === undefined ? [] : keyframeList(keyframes);
}

/**
 * Whether a spec gives a timing, and so changes when a call adds one: only then is the spec validated again.
 * @param overlay - The timing of the call.
 * @returns Whether the call gives a timing.
 */
function changesSpec(overlay: TimingOverlay): boolean {
  return overlay.timing !== undefined || overlay.timingBy !== undefined;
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
  if (isRemovedFieldPath(read.reason))
    return `it carries ${read.reason}, a field a motion spec does not take.`;
  switch (read.reason) {
    case 'invalid':
      return `it is invalid (${(read.issues ?? []).join('; ')}).`;
    case 'no-keyframes':
      return 'it has no keyframes.';
    case 'empty-keyframe':
      return 'a keyframe holds no property, only an offset or an easing.';
  }
}

/** The path of the first removed field among the issues of a spec, if it has one. */
function removedFieldOf(
  issues: readonly string[],
): RemovedFieldPath | undefined {
  for (const issue of issues) {
    const path = issue.slice(0, issue.indexOf(':'));
    if (isRemovedFieldPath(path)) return path;
  }
  return undefined;
}

/**
 * The unread motion of a spec that its validator refuses: a removed field is the reason, any other issue makes it `invalid`.
 * @param issues - The issues of the spec.
 * @param name - The name the spec is defined with, if it is.
 * @returns The unread motion.
 */
function invalidUnread(issues: readonly string[], name?: string): UnreadMotion {
  const removed = removedFieldOf(issues);
  const read: UnreadMotion = {
    ...(name !== undefined && { name }),
    key: `invalid:${issues.join('; ')}`,
    frames: null,
    reason: removed ?? 'invalid',
    ...(removed === undefined && { issues: Object.freeze([...issues]) }),
  };
  return Object.freeze(read);
}

/**
 * The reading of a defined spec under the timing of a call. A call that changes a spec validates the merged spec, as an inline spec is
 * validated: a keyframe easing under a spring, or a bad timingBy, is an unread motion, never a throw.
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
  if (!changesSpec(overlay)) return readSpec(spec, name);
  const merged = withTiming(spec, overlay);
  const issues = validateMotionSpec(merged);
  return issues.length > 0
    ? invalidUnread(issues, name)
    : readSpec(canonicalOf(merged), name);
}

/**
 * The spec with the timing of a call: an option wins over the same key of the spec. A value that is not an object is returned as it
 * is: the validator reads it unread.
 * @param spec - The spec, as written.
 * @param overlay - The timing of the call; a key it does not give keeps the spec's own.
 * @returns The spec with the timing of the call.
 */
function withTiming(
  spec: Readonly<MotionSpec>,
  overlay: TimingOverlay,
): Readonly<MotionSpec> {
  return isRecord(spec) ? { ...spec, ...overlay } : spec;
}

/** The reading of a validated spec, under the name it is defined with, if any: a motion the new model cannot play is unread. */
function readSpec(
  spec: Readonly<MotionSpec>,
  name: string | undefined,
): MotionReading | UnreadMotion {
  const key = contentKeyOf(spec);
  const named = { ...(name !== undefined && { name }), key };
  const frames = framesOf(spec.keyframes);
  if (frames.length === 0) return unread(named, 'no-keyframes');
  if (!isMotionFrames(frames)) return unread(named, 'empty-keyframe');
  return Object.freeze({
    ...named,
    frames: readKeyframes(frames),
    ...(spec.timing !== undefined && { timing: spec.timing }),
    ...(spec.timingBy !== undefined && { timingBy: spec.timingBy }),
    ...(spec.iterations !== undefined && { iterations: spec.iterations }),
    ...(spec.alternate !== undefined && { alternate: spec.alternate }),
    delay: spec.delay ?? 0,
    ...(spec.reduced !== undefined && { reduced: spec.reduced }),
  });
}

/**
 * A motion as a contract plays it: a keyframe easing with no timing is unread under an event or a state, whose default timings are springs,
 * and is read under a driver (`issuesUnder`).
 * @param read - The reading, an unread motion, or undefined for a name that is not defined yet.
 * @param contract - The contract of the trigger that plays the motion.
 * @returns What it was given, or the unread motion.
 */
export function readUnder<T extends MotionReading | UnreadMotion | undefined>(
  read: T,
  contract: Contract,
): T | UnreadMotion {
  if (read === undefined || read.frames === null) return read;
  const issues = issuesUnder(read, contract);
  return issues.length > 0 ? invalidUnread(issues, read.name) : read;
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
 * Read a motion for the new model: a defined name (undefined while no motion of that name is defined), a definition, or a spec.
 * A spec is validated in every build and kept nowhere, the merged one when the call gives a timing; an invalid one is unread, with its
 * issues, and is never thrown. A spec that carries a field it does not take (`verb`, `repeat`…) is unread with that field as its reason.
 * A motion left with nothing to play (a keyframe that holds no property) is an `UnreadMotion`, whole.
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
  const issues = validateMotionSpec(spec);
  if (issues.length > 0) return invalidUnread(issues);
  return readSpec(canonicalOf(spec), undefined);
}
