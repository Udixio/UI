import {
  channelsOf,
  channelsOfKey,
  type MotionFrames,
  type StyleKeyframe,
} from './keyframes.js';
import { motionManifestBase, NAME_PATTERN } from './manifest-contract.js';
import {
  timingIssues,
  validateMotionDocument,
  type MotionDocument,
  type MotionValidationCode,
} from './manifest-validation.js';
import type { ReducedForm } from './reduced-form.js';
import {
  isSpringParams,
  isValidSpringParams,
  type SpringParams,
} from './spring.js';
import type { Timing } from './tokens.js';

/** A motion spec with a verb: the old model, as `validateMotionDocument` accepts it. */
export type LegacySpec = MotionDocument['spec'];

/** A motion of the new model: no verb, and only the options that a trigger reads. */
export interface VerblessSpec {
  /** One keyframe, or a list of them: at least one. A keyframe takes any CSS property, shorthands kept. */
  keyframes: StyleKeyframe | readonly StyleKeyframe[];
  /** A spring of the manifest, a free spring or a curve; without one, each property takes its default timing. */
  timing?: Timing;
  /** The timing of some keys of the keyframes, by key: a key that no keyframe writes is refused. A channel takes its key's timing, else `timing`. */
  timingBy?: Readonly<Record<string, Timing>>;
  /** Milliseconds before the motion starts: a finite number, not negative. */
  delay?: number;
  /** How many times the motion plays: a finite number above 0. `Infinity` is refused until the loop trigger exists. */
  iterations?: number;
  /** Whether each iteration plays back and forth: the direction alternates. */
  alternate?: boolean;
  /** The reduced form: `fade`, `end`, `start` or `none`, or a keyframe shown at once. */
  reduced?: 'fade' | 'end' | 'start' | 'none' | StyleKeyframe;
  // A motion without a verb takes none of the options of a spec with a verb: each is typed never, as the legacy branches do.
  verb?: never;
  interrupt?: never;
  stagger?: never;
  origin?: never;
  split?: never;
  exit?: never;
  shared?: never;
  repeat?: never;
  axis?: never;
  range?: never;
  pause?: never;
  reason?: never;
}

/** A motion spec: with a verb (`LegacySpec`), or without one (`VerblessSpec`). */
export type MotionSpec = LegacySpec | VerblessSpec;

/** What a motion can be given by: a defined name, a definition, or a spec of either shape. */
export type MotionSource = MotionName | MotionRef | Readonly<MotionSpec>;

/** Named, validated motion definition. */
export interface MotionRef<N extends string = string, S extends MotionSpec = MotionSpec> {
  /** The name the motion was defined with. */
  readonly name: N;
  /** The validated definition. */
  readonly spec: Readonly<S>;
}

/**
 * The motion names the types know, so that they autocomplete: the presets, and the names an app defines, which it adds to
 * this interface with declaration merging (`interface MotionRegistry { 'card-enter': true }`). A name missing here still
 * works, as a string: see `MotionName`.
 */
export interface MotionRegistry {
  fade: true;
  slide: true;
  cascade: true;
  scale: true;
  draw: true;
  trace: true;
  press: true;
  reflow: true;
  rise: true;
  parallax: true;
  rotate: true;
  breathe: true;
  blink: true;
  shake: true;
  grow: true;
  dip: true;
}

/** A motion name: one of the registered names, or any string, so that the names that are not registered keep working. */
export type MotionName = keyof MotionRegistry | (string & {});

type Listener = (ref: MotionRef) => void;

const DEFINITIONS = Symbol.for('udixio.motion.definitions.preview.1');
const LISTENERS = Symbol.for('udixio.motion.definition-listeners.preview.1');
const SPEC_KEYS: readonly string[] = [
  ...motionManifestBase.spec.required,
  ...motionManifestBase.spec.optional,
];
const reservedNames: readonly string[] = motionManifestBase.reserved.names;
const reservedMotionNames: readonly string[] = motionManifestBase.reserved.motionNames;
const reservedPrefixes: readonly string[] = motionManifestBase.reserved.prefixes;

/** Registries live on globalThis so that every copy of the package shares them. */
const shared = globalThis as unknown as Record<symbol, unknown>;

function definitions(): Map<string, MotionRef> {
  shared[DEFINITIONS] ??= new Map<string, MotionRef>();
  return shared[DEFINITIONS] as Map<string, MotionRef>;
}

function listeners(): Set<Listener> {
  shared[LISTENERS] ??= new Set<Listener>();
  return shared[LISTENERS] as Set<Listener>;
}

/** Throw a `TypeError` when `name` is not kebab-case or is reserved; `what` names it in the message. */
export function assertName(name: string, what = 'Motion name'): void {
  if (!NAME_PATTERN.test(name))
    throw new TypeError(`${what} "${name}" must be kebab-case`);
  if (
    reservedNames.includes(name) ||
    reservedPrefixes.some(prefix => name.startsWith(prefix))
  )
    throw new TypeError(`${what} "${name}" is reserved`);
}

/**
 * Throw a `TypeError` when `name` cannot name a motion: `assertName`, then the words a trigger or a kind reads, which only a
 * motion name refuses (`reserved.motionNames`). A shared identity or a sequence checks `assertName` alone.
 * @param name - The name to check.
 */
export function assertMotionName(name: string): void {
  assertName(name);
  if (reservedMotionNames.includes(name))
    throw new TypeError(`Motion name "${name}" is reserved`);
}

/**
 * Name a shared identity: the layout motions that bear the same name follow one element into another (a thumbnail
 * that becomes the card it opens). Validated as a name (kebab-case, not reserved), and returned as given.
 * @param name - A kebab-case key.
 * @returns The key, as given.
 */
export function defineShared<N extends string>(name: N): N {
  assertName(name, 'Shared identity');
  return name;
}

function inOrder(
  source: Record<string, unknown>,
  keys: readonly string[],
): Record<string, unknown> {
  return Object.fromEntries(
    keys.filter(key => key in source).map(key => [key, source[key]]),
  );
}

/** Copy a validated spec with keys in manifest order, frozen at every level. A layout has `keyframes: []`. */
function canonicalSpec(spec: LegacySpec): Readonly<LegacySpec> {
  const source: Record<string, unknown> = { keyframes: [], ...(spec as unknown as Record<string, unknown>) };
  const copy = inOrder(source, SPEC_KEYS);
  copy.keyframes = (source.keyframes as Record<string, unknown>[]).map(frame =>
    Object.freeze(inOrder(frame, motionManifestBase.domains.visualFields)),
  );
  if (typeof source.timing === 'object')
    copy.timing = Object.freeze(
      inOrder(source.timing as Record<string, unknown>, ['duration', 'easing']),
    );
  Object.freeze(copy.keyframes);
  return Object.freeze(copy) as unknown as Readonly<LegacySpec>;
}

/** Canonical specs by structure: structurally equal specs share one object, so bindings of one spec form one group. */
const canonicalSpecs = new Map<string, Readonly<MotionSpec>>();

/** Whether a value is an object that is not an array. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** The keys of an object whose value is set: an undefined value is an absent option. */
function setKeys(value: Record<string, unknown>): string[] {
  return Object.keys(value).filter((key) => value[key] !== undefined);
}

/** Whether a spec as written has no verb: a motion of the new model. */
function isVerblessInput(spec: unknown): spec is Record<string, unknown> {
  return isRecord(spec) && spec.verb === undefined;
}

/** The keys of a spec without a verb: its keyframes, and its timing, timingBy, delay, iterations, alternate and reduced form. */
const VERBLESS_KEYS: readonly string[] = [
  'keyframes',
  'timing',
  'timingBy',
  'delay',
  'iterations',
  'alternate',
  'reduced',
];
/** The easing tokens of the manifest: an `easing.*` name that is not one of them is refused. */
const EASING_TOKENS: readonly string[] = motionManifestBase.domains.easings;
/** The params of a free spring. */
const SPRING_PARAM_KEYS: readonly string[] = ['dampingRatio', 'stiffness'];
/** The reduced forms of a spec without a verb; the old words `instant` and `static` are read by `readMotion` only. */
const VERBLESS_REDUCED: readonly string[] = ['fade', 'end', 'start', 'none'];
/** The frame fields that are fractions, from 0 to 1, as the manifest checks them (`constraints.fractionVisualFields`). */
const FRACTION_FRAME_FIELDS: readonly string[] =
  motionManifestBase.constraints.fractionVisualFields;

/** Whether a value is a keyframe offset: a finite number from 0 to 1. */
function isOffset(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 1
  );
}

/** Adds the issues of one frame at `path`: a CSS property with a finite number, a string or `null`, a fraction (`draw`, `along`) a number from 0 to 1 or `null`, and no conflict. */
function frameIssues(frame: unknown, path: string, add: (path: string, code: MotionValidationCode) => void): void {
  if (!isRecord(frame)) {
    add(path, 'type');
    return;
  }
  const keys = setKeys(frame);
  if (keys.length === 0) add(path, 'empty');
  for (const key of keys) {
    const value = frame[key];
    if (key === 'offset') {
      if (typeof value !== 'number') add(`${path}/${key}`, 'type');
      else if (!isOffset(value)) add(`${path}/${key}`, 'invalid_value');
    } else if (FRACTION_FRAME_FIELDS.includes(key)) {
      if (value === null) continue; // as every channel: a null writes nothing
      if (typeof value !== 'number') add(`${path}/${key}`, 'type');
      else if (!Number.isFinite(value) || value < 0 || value > 1)
        add(`${path}/${key}`, 'invalid_value');
    } else if (typeof value === 'number') {
      if (!Number.isFinite(value)) add(`${path}/${key}`, 'invalid_value');
    } else if (value !== null && typeof value !== 'string') add(`${path}/${key}`, 'type');
  }
  // `null` keeps the underlying value: it writes nothing, so it cannot conflict.
  const written = keys.filter((key) => frame[key] !== null);
  if (written.includes('translate') && (written.includes('x') || written.includes('y'))) add(path, 'conflict');
  if (written.includes('scale') && (written.includes('scaleX') || written.includes('scaleY'))) add(path, 'conflict');
}

/** A problem of a spec without a verb: a code of the manifest, or one of the three codes this model adds. */
type VerblessIssueCode =
  | MotionValidationCode
  | 'unknown-key'
  | 'duplicate-key'
  | 'spring-timing'
  | 'needs-loop';
/** Records a problem of a spec without a verb at its path. */
type IssueAdder = (path: string, code: VerblessIssueCode) => void;

/** Whether a timing is a curve: an object that is not a free spring. Its parts are checked by `timingIssues`. */
function isCurveInput(value: unknown): boolean {
  return isRecord(value) && !isSpringParams(value);
}

/** Adds the issues of a free spring's params at `path`: a key that is not `stiffness` or `dampingRatio`, and params that `isValidSpringParams` refuses (spec §3.2). */
function springParamsIssues(
  params: Record<string, unknown> & SpringParams,
  path: string,
  add: IssueAdder,
): void {
  for (const key of setKeys(params))
    if (!SPRING_PARAM_KEYS.includes(key))
      add(`${path}/${key}`, 'unknown_field');
  if (!isValidSpringParams(params)) add(path, 'invalid_value');
}

/** Adds the issues of a timing of a spec without a verb at `path`: a spring token, a free spring or a curve. */
function timingIssuesAt(timing: unknown, path: string, add: IssueAdder): void {
  if (isRecord(timing) && isSpringParams(timing))
    springParamsIssues(timing, path, add);
  else
    for (const issue of timingIssues(timing, ['spring', 'curve']))
      add(`${path}${issue.path}`, issue.code);
}

/** The keyframes of a spec without a verb that are records, as a list. */
function keyframeRecords(keyframes: unknown): StyleKeyframe[] {
  return (Array.isArray(keyframes) ? keyframes : [keyframes]).filter(
    isRecord,
  ) as StyleKeyframe[];
}

/**
 * Adds the offsets of a list that go down: a keyframe whose offset is lower than the highest offset before it is refused on its own
 * `offset`. A keyframe without a valid offset is not compared, and equal offsets are valid (spec §3.1).
 */
function offsetOrderIssues(
  keyframes: readonly unknown[],
  add: IssueAdder,
): void {
  let highest: number | undefined;
  keyframes.forEach((frame, index) => {
    const offset = isRecord(frame) ? frame.offset : undefined;
    if (!isOffset(offset)) return;
    if (highest !== undefined && offset < highest)
      add(`/spec/keyframes/${index}/offset`, 'invalid_value');
    highest = Math.max(highest ?? offset, offset);
  });
}

/** Whether a key of `timingBy` names a channel that the keyframes write: `translate` names x and y, `scale` names scaleX and scaleY. */
function namesWritten(key: string, written: ReadonlySet<string>): boolean {
  // `offset` and `easing` are not properties. The channels a key names are those of a frame that holds only that key.
  if (key === 'offset' || key === 'easing') return false;
  return [...channelsOf([{ [key]: 0 }])].some((channel) =>
    written.has(channel),
  );
}

/**
 * The issues of a spec without a verb, as `path: code` with paths from `/spec`; empty when it is valid. Its keyframes are one
 * frame or a list of them, and a frame takes any CSS property (`x`, `scale`, `backgroundColor`, `--x`). The offsets of a list go up,
 * in its order.
 * @param spec - The spec, as written.
 * @returns The issues.
 */
export function validateVerblessSpec(spec: unknown): readonly string[] {
  const issues: string[] = [];
  const add: IssueAdder = (path, code) => {
    issues.push(`${path}: ${code}`);
  };
  if (!isRecord(spec)) {
    add('/spec', 'type');
    return issues;
  }
  for (const key of setKeys(spec)) if (!VERBLESS_KEYS.includes(key)) add(`/spec/${key}`, 'unknown_field');
  if (spec.keyframes === undefined) add('/spec/keyframes', 'required');
  else if (Array.isArray(spec.keyframes)) {
    if (spec.keyframes.length === 0) add('/spec/keyframes', 'empty');
    spec.keyframes.forEach((frame: unknown, index: number) => frameIssues(frame, `/spec/keyframes/${index}`, add));
    offsetOrderIssues(spec.keyframes, add);
  } else frameIssues(spec.keyframes, '/spec/keyframes', add);
  if (spec.timing !== undefined)
    timingIssuesAt(spec.timing, '/spec/timing', add);
  const timingBy: Record<string, unknown> = isRecord(spec.timingBy)
    ? spec.timingBy
    : {};
  if (spec.timingBy !== undefined && !isRecord(spec.timingBy))
    add('/spec/timingBy', 'type');
  const written = channelsOf(keyframeRecords(spec.keyframes));
  for (const key of setKeys(timingBy)) {
    if (!namesWritten(key, written))
      add(`/spec/timingBy/${key}`, 'unknown-key');
    timingIssuesAt(timingBy[key], `/spec/timingBy/${key}`, add);
  }
  // Two keys that name the same channels are refused on each of them: no order decides between them (spec §3.1).
  const keysByChannels = new Map<string, string[]>();
  for (const key of setKeys(timingBy)) {
    const channels = [...channelsOfKey(key)].sort().join(' ');
    keysByChannels.set(channels, [
      ...(keysByChannels.get(channels) ?? []),
      key,
    ]);
  }
  for (const keys of keysByChannels.values())
    if (keys.length > 1)
      for (const key of keys) add(`/spec/timingBy/${key}`, 'duplicate-key');
  // A keyframe easing is WAAPI's own, for each keyframe: it takes a curve timing, and a curve in every timingBy entry (spec §3.1).
  const curves =
    isCurveInput(spec.timing) &&
    setKeys(timingBy).every((key) => isCurveInput(timingBy[key]));
  const easingAt = (frame: unknown, path: string): void => {
    if (!isRecord(frame) || frame.easing === undefined) return;
    const { easing } = frame;
    if (!curves) add(`${path}/easing`, 'spring-timing');
    else if (typeof easing !== 'string') add(`${path}/easing`, 'type');
    else if (
      easing === '' ||
      (easing.startsWith('easing.') && !EASING_TOKENS.includes(easing))
    )
      add(`${path}/easing`, 'invalid_value');
  };
  if (Array.isArray(spec.keyframes))
    spec.keyframes.forEach((frame: unknown, index: number) =>
      easingAt(frame, `/spec/keyframes/${index}`),
    );
  else easingAt(spec.keyframes, '/spec/keyframes');
  if (spec.delay !== undefined && !(typeof spec.delay === 'number' && Number.isFinite(spec.delay) && spec.delay >= 0))
    add('/spec/delay', typeof spec.delay === 'number' ? 'invalid_value' : 'type');
  if (spec.iterations !== undefined) {
    const { iterations } = spec;
    if (typeof iterations !== 'number') add('/spec/iterations', 'type');
    else if (iterations === Infinity) add('/spec/iterations', 'needs-loop');
    else if (!Number.isInteger(iterations) || iterations <= 0)
      add('/spec/iterations', 'invalid_value');
  }
  if (spec.alternate !== undefined && typeof spec.alternate !== 'boolean')
    add('/spec/alternate', 'type');
  if (typeof spec.reduced === 'string') {
    if (!VERBLESS_REDUCED.includes(spec.reduced)) add('/spec/reduced', 'invalid_value');
  } else if (spec.reduced !== undefined) frameIssues(spec.reduced, '/spec/reduced', add);
  return issues;
}

/** A copy of an object with its keys sorted and frozen; any other value as it is. */
function sortedCopy(value: unknown): unknown {
  if (!isRecord(value)) return value;
  const entries = Object.entries(value).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return Object.freeze(Object.fromEntries(entries));
}

/** A copy of `timingBy` with its keys sorted, each timing a sorted, frozen copy; the entries that are not set are left out. */
function timingByCopy(
  timingBy: Record<string, unknown>,
): Readonly<Record<string, unknown>> {
  return Object.freeze(
    Object.fromEntries(
      setKeys(timingBy)
        .sort()
        .map((key) => [key, sortedCopy(timingBy[key])]),
    ),
  );
}

/** The canonical copy of a spec without a verb: its keyframes as a list, every object with its keys sorted, frozen. */
function canonicalVerbless(spec: Record<string, unknown>): Readonly<VerblessSpec> {
  const frames = Array.isArray(spec.keyframes) ? spec.keyframes : [spec.keyframes];
  const copy: Record<string, unknown> = { keyframes: Object.freeze(frames.map(sortedCopy)) };
  if (spec.timing !== undefined) copy.timing = sortedCopy(spec.timing);
  if (spec.timingBy !== undefined)
    copy.timingBy = isRecord(spec.timingBy)
      ? timingByCopy(spec.timingBy)
      : spec.timingBy;
  if (spec.delay !== undefined) copy.delay = spec.delay;
  if (spec.iterations !== undefined) copy.iterations = spec.iterations;
  if (spec.alternate !== undefined) copy.alternate = spec.alternate;
  if (spec.reduced !== undefined) copy.reduced = sortedCopy(spec.reduced);
  return Object.freeze(copy) as Readonly<VerblessSpec>;
}

/** The canonical frozen copy of a spec of either shape, with no validation and no cache. */
export function canonicalOf(spec: unknown): Readonly<MotionSpec> {
  return isVerblessInput(spec) ? canonicalVerbless(spec) : canonicalSpec(spec as LegacySpec);
}

/** The issues of a spec with a verb, from the manifest's validator. */
function legacyIssues(spec: unknown): string[] {
  const result = validateMotionDocument({ version: motionManifestBase.version, spec });
  return result.valid ? [] : result.errors.map(({ path, code }) => `${path}: ${code}`);
}

/**
 * The issues of a spec of either shape, as `path: code`; empty when it is valid. It returns for any value and never throws: a value
 * that is not a record has the issue `/spec: type`. A definition is refused on these issues, and an inline spec is unread, in every build.
 * @param spec - The spec, as written.
 * @returns The issues.
 */
export function specIssuesOf(spec: unknown): readonly string[] {
  if (!isRecord(spec)) return ['/spec: type'];
  return isVerblessInput(spec)
    ? [...validateVerblessSpec(spec)]
    : legacyIssues(spec);
}

/** The refusal of a spec: a `TypeError` that lists its issues, and names the definition when it has one. */
function refusalOf(issues: readonly string[], name?: string): TypeError {
  const subject =
    name === undefined
      ? 'Invalid motion spec'
      : `Invalid motion spec "${name}"`;
  return new TypeError(`${subject}: ${issues.join('; ')}`);
}

/**
 * Throws the refusal of a spec that has issues, in every build: development adds reports, never the refusal.
 * @param spec - The spec, as written.
 * @param name - The name of the definition the spec is for, if it has one.
 */
export function checkSpec(spec: unknown, name?: string): void {
  const issues = specIssuesOf(spec);
  if (issues.length > 0) throw refusalOf(issues, name);
}

/**
 * Validate a spec and return its canonical frozen copy, shared by every structurally equal spec; throws `TypeError`.
 * A spec with a verb goes through the manifest's validator, one without a verb through `validateVerblessSpec`.
 * The check runs in every build: a production build refuses what development refuses.
 * @param spec - The spec, as written.
 * @returns The canonical copy.
 */
export function validateMotionSpec(spec: { verb: unknown; [key: string]: unknown }): Readonly<LegacySpec>;
export function validateMotionSpec(spec: unknown): Readonly<MotionSpec>;
export function validateMotionSpec(spec: unknown): Readonly<MotionSpec> {
  return canonicalChecked(spec);
}

/** Checks a spec, named or not, and returns its canonical frozen copy: the one path of a definition and of `validateMotionSpec`. */
function canonicalChecked(spec: unknown, name?: string): Readonly<MotionSpec> {
  checkSpec(spec, name);
  const canonical = canonicalOf(spec);
  const key = JSON.stringify(canonical);
  const cached = canonicalSpecs.get(key);
  if (cached) return cached;
  canonicalSpecs.set(key, canonical);
  return canonical;
}

/**
 * Define a named motion. Re-defining a name with an identical spec returns the
 * existing reference; a different spec throws. The spec is validated in every build: an invalid one throws, naming the motion, and registers nothing.
 * @param name - A kebab-case name, unique on the page.
 * @param spec - The verb, the keyframes and the options of the motion.
 * @returns The reference of the definition, to pass to `motion()` or an adapter.
 */
export function defineMotion<N extends string>(name: N, spec: LegacySpec): MotionRef<N, LegacySpec>;
export function defineMotion<N extends string>(name: N, spec: VerblessSpec): MotionRef<N, VerblessSpec>;
export function defineMotion<N extends string>(name: N, spec: MotionSpec): MotionRef<N>;
export function defineMotion<N extends string>(name: N, spec: MotionSpec): MotionRef<N> {
  assertMotionName(name);
  const validated = canonicalChecked(spec, name);
  const registry = definitions();
  const existing = registry.get(name);
  if (existing) {
    if (JSON.stringify(existing.spec) === JSON.stringify(validated))
      return existing as MotionRef<N>;
    throw new Error(`Motion "${name}" is already defined with a different spec`);
  }
  const ref = Object.freeze({ name, spec: validated });
  registry.set(name, ref);
  for (const listener of [...listeners()]) {
    try {
      listener(ref);
    } catch (error) {
      console.error('[@udixio/motion] A definition listener failed:', error);
    }
  }
  return ref;
}

/** Whether a verb is a presence verb, which enters and leaves the page. */
export function isPresenceVerb(verb: LegacySpec['verb']): verb is 'appear' | 'disappear' {
  return verb === 'appear' || verb === 'disappear';
}

/** The kind of a motion: an element holds at most one binding of each kind. */
export type MotionKind = 'presence' | 'emphasis' | 'layout' | 'view' | 'loop';

/**
 * The kind of a verb: `appear` and `disappear` are presence motions, `emphasize` an emphasis, `layout` a layout,
 * `reveal` and `scrub` view motions (driven by the viewport and the scroll), `loop` a loop.
 */
export function kindOf(verb: LegacySpec['verb']): MotionKind {
  if (isPresenceVerb(verb)) return 'presence';
  if (verb === 'emphasize') return 'emphasis';
  if (verb === 'reveal' || verb === 'scrub') return 'view';
  if (verb === 'loop') return 'loop';
  return 'layout';
}

/** The definition of a motion name, or undefined while no motion of that name is defined. */
export function resolveMotion(name: string): MotionRef | undefined {
  return definitions().get(name);
}

/** The names of the defined motions, in definition order. */
export function definedMotions(): readonly string[] {
  return [...definitions().keys()];
}

/** Call `listener` for each newly defined motion; returns an unsubscribe function. */
export function onMotionDefined(listener: Listener): () => void {
  const set = listeners();
  set.add(listener);
  return () => {
    set.delete(listener);
  };
}

/**
 * The content key of a spec: the JSON of its canonical copy, so that equal motions have equal keys, whatever the order of
 * their keys and the form of their keyframes (one frame, or a list of one).
 * @param spec - A spec of either shape.
 * @returns The key.
 */
export function contentKeyOf(spec: Readonly<MotionSpec>): string {
  return JSON.stringify(canonicalOf(spec));
}

/**
 * Whether a spec has no verb: a motion of the new model, which `attach` takes and the old entry points refuse.
 * @param spec - A spec of either shape.
 * @returns Whether the spec has no verb.
 */
export function isVerbless(spec: Readonly<MotionSpec>): spec is Readonly<VerblessSpec> {
  return spec.verb === undefined;
}

/** A motion as the new model reads it: its frames, its timing, its delay and its reduced form, with the key of its spec. */
export interface MotionReading {
  /** The name the motion is defined with; absent for a spec given inline. */
  readonly name?: string;
  /** The content key of the spec (`contentKeyOf`): equal for equal motions. */
  readonly key: string;
  /** The keyframes as a list, shorthands kept: at least one, and each holds a property. */
  readonly frames: MotionFrames;
  /** The timing as written; absent when each property takes its default timing. */
  readonly timing?: Timing;
  /** The timing of some keys of the keyframes, as written; absent when none is set. */
  readonly timingBy?: Readonly<Record<string, Timing>>;
  /** Milliseconds before the motion starts; 0 when none is set. */
  readonly delay: number;
  /** How many times the motion plays, a whole number; absent when it plays once. */
  readonly iterations?: number;
  /** Whether each iteration plays back and forth; absent when it does not. */
  readonly alternate?: boolean;
  /** The reduced form; absent when none is set. The old words of a spec with a verb are read as the new ones. */
  readonly reduced?: ReducedForm;
}
