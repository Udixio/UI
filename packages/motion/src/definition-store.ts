// The defined motions of the page, and the canonical form of a spec. No validator lives in this module: the presets register
// through it alone, so that their entry does not bundle one. `define-motion.ts` checks a spec, then registers it here.
import type { StyleKeyframe } from './keyframes.js';
import { listenerSet, subscribe } from './listener-list.js';
import { motionManifestBase, NAME_PATTERN } from './manifest-contract.js';
import { isRecord } from './record.js';
import type { Timing } from './tokens.js';

/**
 * A motion spec, as `defineMotion` and `attach` take it: its keyframes, and the timing and the options of the motion (spec §3.1).
 * A key that the old model took (`verb`, `repeat`, `range`…) is not a key of the spec: it is refused as an unknown field.
 */
export interface MotionSpec {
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
}

/** Named, validated motion definition. */
export interface MotionRef<
  N extends string = string,
  S extends MotionSpec = MotionSpec,
> {
  /** The name the motion was defined with. */
  readonly name: N;
  /** The validated definition. */
  readonly spec: Readonly<S>;
}

type Listener = (ref: MotionRef) => void;

const DEFINITIONS = /* @__PURE__ */ Symbol.for(
  'udixio.motion.definitions.preview.1',
);
const LISTENERS = /* @__PURE__ */ Symbol.for(
  'udixio.motion.definition-listeners.preview.1',
);
const ENGINE_LISTENERS = /* @__PURE__ */ Symbol.for(
  'udixio.motion.definition-engine-listeners.preview.1',
);
/** The motion names the manifest reserves. */
function reservedNames(): readonly string[] {
  return motionManifestBase.reserved.names;
}

/** The names a motion may not take, per the manifest. */
function reservedMotionNames(): readonly string[] {
  return motionManifestBase.reserved.motionNames;
}

/** The prefixes a motion name may not start with, per the manifest. */
function reservedPrefixes(): readonly string[] {
  return motionManifestBase.reserved.prefixes;
}

/** Registries live on globalThis so that every copy of the package shares them. */
const shared = globalThis as unknown as Record<symbol, unknown>;

function definitions(): Map<string, MotionRef> {
  shared[DEFINITIONS] ??= new Map<string, MotionRef>();
  return shared[DEFINITIONS] as Map<string, MotionRef>;
}

/** The listeners of `onMotionDefined`, told after the engine's. */
function listeners(): Set<Listener> {
  return listenerSet<Listener>(LISTENERS);
}

/** The listeners of `onMotionDefinedFirst`: the engine's own, told before the others. */
function engineListeners(): Set<Listener> {
  return listenerSet<Listener>(ENGINE_LISTENERS);
}

/** Throw a `TypeError` when `name` is not kebab-case or is reserved; `what` names it in the message. */
export function assertName(name: string, what = 'Motion name'): void {
  if (!NAME_PATTERN.test(name))
    throw new TypeError(`${what} "${name}" must be kebab-case`);
  if (
    reservedNames().includes(name) ||
    reservedPrefixes().some((prefix) => name.startsWith(prefix))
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
  if (reservedMotionNames().includes(name))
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

/** Canonical specs by structure: structurally equal specs share one object, so bindings of one spec form one group. */
const canonicalSpecs = new Map<string, Readonly<MotionSpec>>();

/** The keys of an object whose value is set: an undefined value is an absent option. */
export function setKeys(value: Record<string, unknown>): string[] {
  return Object.keys(value).filter((key) => value[key] !== undefined);
}

/** A copy of an object with its keys sorted and frozen; any other value as it is. */
function sortedCopy(value: unknown): unknown {
  if (!isRecord(value)) return value;
  const entries = Object.entries(value).sort(([a], [b]) =>
    a < b ? -1 : a > b ? 1 : 0,
  );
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

/** The canonical copy of a motion spec: its keyframes as a list, every object with its keys sorted, frozen. */
function canonicalSpec(spec: Record<string, unknown>): Readonly<MotionSpec> {
  const frames = Array.isArray(spec.keyframes)
    ? spec.keyframes
    : [spec.keyframes];
  const copy: Record<string, unknown> = {
    keyframes: Object.freeze(frames.map(sortedCopy)),
  };
  if (spec.timing !== undefined) copy.timing = sortedCopy(spec.timing);
  if (spec.timingBy !== undefined)
    copy.timingBy = isRecord(spec.timingBy)
      ? timingByCopy(spec.timingBy)
      : spec.timingBy;
  if (spec.delay !== undefined) copy.delay = spec.delay;
  if (spec.iterations !== undefined) copy.iterations = spec.iterations;
  if (spec.alternate !== undefined) copy.alternate = spec.alternate;
  if (spec.reduced !== undefined) copy.reduced = sortedCopy(spec.reduced);
  return Object.freeze(copy) as Readonly<MotionSpec>;
}

/** The canonical frozen copy of a motion spec, with no validation and no cache: the spec is a record, as the validator has read it. */
export function canonicalOf(spec: unknown): Readonly<MotionSpec> {
  return canonicalSpec(spec as Record<string, unknown>);
}

/** The canonical frozen copy of a spec/** The canonical frozen copy of a spec, shared by every structurally equal spec: no check, the one cache of every path. */
export function sharedCanonical(spec: unknown): Readonly<MotionSpec> {
  const canonical = canonicalOf(spec);
  const key = JSON.stringify(canonical);
  const cached = canonicalSpecs.get(key);
  if (cached) return cached;
  canonicalSpecs.set(key, canonical);
  return canonical;
}

/**
 * Register a canonical spec under `name`, which the caller has checked or known valid. A second definition of the name returns the
 * first when the specs are equal, and throws otherwise.
 * @param name - The name, already checked.
 * @param validated - The canonical spec.
 * @returns The reference of the definition.
 */
export function register<N extends string>(
  name: N,
  validated: Readonly<MotionSpec>,
): MotionRef<N> {
  const registry = definitions();
  const existing = registry.get(name);
  if (existing) {
    if (JSON.stringify(existing.spec) === JSON.stringify(validated))
      return existing as MotionRef<N>;
    throw new Error(
      `Motion "${name}" is already defined with a different spec`,
    );
  }
  const ref = Object.freeze({ name, spec: validated });
  registry.set(name, ref);
  // The engine's listeners first: the attachments that wait for this motion are bound before a page's listener is told.
  for (const listener of [...engineListeners(), ...listeners()]) {
    try {
      listener(ref);
    } catch (error) {
      console.error('[@udixio/motion] A definition listener failed:', error);
    }
  }
  return ref;
}

/**
 * Register one of the package's presets: a spec known to be valid, in its canonical form, so that no validator runs. The presets
 * are the package's own static data, and their validity is a test (`presets.spec.ts`), not a check at run time. Internal: no
 * public entry exports it, and only `presets.ts` calls it.
 * @param name - A kebab-case name, unique on the page.
 * @param spec - A spec the validator accepts.
 * @returns The reference of the definition, as `defineMotion` returns it.
 */
export function registerPreset<N extends string>(
  name: N,
  spec: MotionSpec,
): MotionRef<N> {
  assertMotionName(name);
  return register(name, sharedCanonical(spec));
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
  return subscribe(listeners(), listener);
}

/**
 * Call `listener` for each newly defined motion, before the listeners of `onMotionDefined`. Only the engine subscribes to it, so that
 * the attachments waiting for a motion are bound before any page's listener is told. No entry exports it.
 * @param listener - Receives the reference of the motion.
 * @returns The function that unsubscribes it.
 */
export function onMotionDefinedFirst(listener: Listener): () => void {
  return subscribe(engineListeners(), listener);
}
