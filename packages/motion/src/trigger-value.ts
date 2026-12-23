// The value of a trigger of an attachment, read: its motion, its exit and its options, and the key that tells two values apart (spec §3.2).
// The engine parses and compares the values through this module, so that the bindings of `attachment.ts` stay about the slots they hold.
import { builtInFactsOf } from './built-in-triggers.js';
import type { MotionSource } from './define-motion.js';
import { REMOVED_FIELDS } from './motion-spec.js';
import { readMotion } from './read-motion.js';

/** A trigger's value, parsed: its motion (a presence's entry), its exit (a presence's, else undefined), and its options. */
export interface Parsed {
  readonly motion: MotionSource | undefined;
  readonly exit: MotionSource | 'none' | undefined;
  readonly options: Record<string, unknown>;
}

/** The identity of each element an option holds, for the comparison of `update`. */
const ids = new WeakMap<Element, number>();
let nextId = 0;

/** The name a motion source is defined under, or undefined for a spec given inline. */
export function nameOf(source: MotionSource): string | undefined {
  if (typeof source === 'string') return source;
  return typeof source === 'object' &&
    source !== null &&
    'name' in source &&
    'spec' in source
    ? source.name
    : undefined;
}

/**
 * The motion, the exit and the options of a trigger's value. A presence gives a motion, or `{ enter, exit }` with its options; any other
 * trigger gives a motion, or `{ motion, ...options }`.
 * @param name - The name of the trigger.
 * @param value - Its value.
 * @returns The parsed value.
 */
export function parseOf(name: string, value: unknown): Parsed {
  if (builtInFactsOf(name)?.enterAndExit === true)
    return parsePresenceOf(value);
  if (builtInFactsOf(name)?.apart === true) return parseFlightOf(value);
  if (typeof value === 'object' && value !== null && 'motion' in value) {
    const { motion, ...options } = value as { motion: MotionSource } & Record<
      string,
      unknown
    >;
    return { motion, exit: undefined, options };
  }
  return { motion: value as MotionSource, exit: undefined, options: {} };
}

/** The keys that make a presence's value a motion: a spec's keys, and the fields a spec does not take. `exit` is the presence's own option. */
function motionMarks(): readonly string[] {
  return [
    'keyframes',
    'spec',
    ...REMOVED_FIELDS.filter((field) => field !== 'exit'),
  ];
}

/**
 * Whether the value of a presence is a motion rather than its options: a name, or an object that has `keyframes`, `spec` (a definition),
 * or a field a spec does not take (`exit` aside, which is the presence's own option). The core parses a presence through this test, and
 * so do the adapters, so that they agree on `{ repeat: 2 }`: a motion, which the core refuses.
 * @param value - The value of the presence.
 * @returns Whether the value is a motion.
 */
export function isMotionSource(value: unknown): value is MotionSource {
  if (typeof value === 'string') return true;
  return (
    typeof value === 'object' &&
    value !== null &&
    motionMarks().some((mark) => mark in value)
  );
}

/**
 * A presence's value: `{ enter, exit }` with its options, unless it is a motion itself. A motion has `keyframes` (a spec), `spec` (a
 * definition), or a field a spec does not take, so that it is read and refused with that field as its reason.
 * @param value - The value of the presence.
 * @returns The parsed value.
 */
function parsePresenceOf(value: unknown): Parsed {
  if (typeof value === 'object' && value !== null && !isMotionSource(value)) {
    const { enter, exit, ...options } = value as {
      enter?: MotionSource;
      exit?: MotionSource | 'none';
    } & Record<string, unknown>;
    return { motion: enter, exit, options };
  }
  return { motion: value as MotionSource, exit: undefined, options: {} };
}

/**
 * A flight's value (an apart trigger, spec §3.9): `true`, or its options, which name no motion: the element's own layout moves it, so its
 * motion and its exit are undefined and its options are read as they are.
 * @param value - The value of the flight.
 * @returns The parsed value.
 */
function parseFlightOf(value: unknown): Parsed {
  const options =
    typeof value === 'object' && value !== null
      ? { ...(value as Record<string, unknown>) }
      : {};
  return { motion: undefined, exit: undefined, options };
}

/**
 * The comparison key of a trigger's value: its motions by name, or by content for an inline spec, its exit likewise, and its data
 * options by content. A function option is never compared.
 * @param name - The name of the trigger.
 * @param value - Its value.
 * @returns The key.
 */
export function keyOf(name: string, value: unknown): string {
  const { motion, exit, options } = parseOf(name, value);
  const live = builtInFactsOf(name)?.live ?? [];
  // A function option is never compared, and a live option is read through the slot when it is used: a change of either attaches nothing.
  const compared = Object.keys(options)
    .filter(
      (key) =>
        options[key] !== undefined &&
        typeof options[key] !== 'function' &&
        !live.includes(key),
    )
    .sort()
    .map((key) => [key, optionKeyOf(options[key])]);
  return JSON.stringify([
    motion === undefined ? null : motionKeyOf(motion),
    exit === undefined ? null : exit === 'none' ? 'none' : motionKeyOf(exit),
    compared,
  ]);
}

/**
 * The comparison key of the app states of an attachment: each name with the key of its motion, sorted by name. A name whose motion is
 * undefined is left out.
 * @param states - The motions of the names, by name.
 * @returns The key.
 */
export function statesKeyOf(
  states: Readonly<Record<string, MotionSource | undefined>>,
): string {
  const defined = Object.entries(states).filter(
    (entry): entry is [string, MotionSource] => entry[1] !== undefined,
  );
  return JSON.stringify(
    defined
      .map(([name, source]) => [name, motionKeyOf(source)] as const)
      .sort(([a], [b]) => (a < b ? -1 : 1)),
  );
}

/** The comparison key of a motion source. */
function motionKeyOf(motion: MotionSource): string {
  const name = nameOf(motion);
  if (name !== undefined) return `name:${name}`;
  return `spec:${readMotion(motion)?.key ?? ''}`;
}

/** The comparison value of an option: an element by identity, at any depth of an array or an object; anything else by its content. */
function optionKeyOf(option: unknown): unknown {
  if (isElement(option)) {
    let id = ids.get(option);
    if (id === undefined) {
      id = ++nextId;
      ids.set(option, id);
    }
    return { element: id };
  }
  if (Array.isArray(option)) return option.map(optionKeyOf);
  if (typeof option === 'object' && option !== null)
    return Object.fromEntries(
      Object.entries(option).map(([key, value]) => [key, optionKeyOf(value)]),
    );
  return option;
}

/** Whether a value is an element of any realm: an element of another window is not an `Element` of this one. */
function isElement(value: unknown): value is Element {
  return (
    typeof value === 'object' &&
    value !== null &&
    (value as Node).nodeType === 1
  );
}
