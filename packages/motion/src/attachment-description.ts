// What an attachment was given, read (spec §3.2 to §3.4): its entries, its target, the value it gives each built-in trigger, the motion a
// report names, and the reading of a motion it names. The engine in `attachment.ts` and the facade in `attach.ts` read it through here.
import {
  APP_STATE_PREFIX,
  BUILT_IN_TRIGGERS,
  builtInFactsOf,
} from './built-in-triggers.js';
import type { MotionReading, MotionSource } from './define-motion.js';
import { reportOnce } from './binders/shared.js';
import { readMotion, readUnder, type UnreadMotion } from './read-motion.js';
import type { Contract } from './timing-plan.js';
import { nameOf, parseOf } from './trigger-value.js';
import type { Attached, Target, TriggerReplay } from './attach.js';

/**
 * The motion a report names: the first motion the triggers of an attachment give, by its name, or "a motion spec" for one given inline.
 * @param description - What the attachment was given.
 * @returns The name the report gives the motion.
 */
export function motionLabelOf(description: Attached): string {
  const values: Array<[string, unknown]> = [
    ...BUILT_IN_TRIGGERS.map((name): [string, unknown] => [
      name,
      builtInValueOf(description, name),
    ]),
    ...Object.entries(description.triggers ?? {}),
  ];
  for (const [name, value] of values) {
    if (value === undefined) continue;
    const { motion } = parseOf(name, value);
    if (motion !== undefined) return nameOf(motion) ?? 'a motion spec';
  }
  return 'a motion spec';
}

/**
 * The motion a trigger of a description plays, by name: the motion's name, `inline` for a spec given in the call, or null for a trigger
 * that plays none (a layout, a driver). `inspect` reads it per trigger.
 * @param what - The description of the attachment.
 * @param name - The trigger: a built-in one, an app state (`state-<name>`), or a defined one.
 * @returns The name, `inline`, or null.
 */
export function motionOfTrigger(what: Attached, name: string): string | null {
  const value = valueOfTrigger(what, name);
  if (value === undefined) return null;
  const { motion } = parseOf(name, value);
  if (motion === undefined) return null;
  return nameOf(motion) ?? 'inline';
}

/** The value a trigger of a description gives: a built-in row, an app state's motion, or a defined trigger's value. */
function valueOfTrigger(what: Attached, name: string): unknown {
  if (builtInFactsOf(name) !== undefined) return builtInValueOf(what, name);
  if (name.startsWith(APP_STATE_PREFIX))
    return (what.states as Record<string, unknown> | undefined)?.[
      name.slice(APP_STATE_PREFIX.length)
    ];
  return (what.triggers as Record<string, unknown> | undefined)?.[name];
}

/** The readings of the motions defined by name: one reading, so one frames array, per motion. */
const namedReadings = new Map<string, MotionReading | UnreadMotion>();

/**
 * The reading of a motion under the contract that plays it (`readUnder`).
 * @param source - The motion.
 * @param contract - The contract of the trigger that plays it: an event for a play by hand.
 * @returns The reading, the unread motion, or undefined for a name that is not defined yet.
 */
export function readingOf(
  source: MotionSource,
  contract: Contract,
): MotionReading | UnreadMotion | undefined {
  return readUnder(readOnce(source), contract);
}

/** The reading of a motion as it is written: one per name, read once; an inline spec is read at each use. */
function readOnce(
  source: MotionSource,
): MotionReading | UnreadMotion | undefined {
  const name = nameOf(source);
  if (name === undefined) return readMotion(source);
  const known = namedReadings.get(name);
  if (known !== undefined) return known;
  const read = readMotion(source);
  if (read !== undefined) namedReadings.set(name, read);
  return read;
}

/**
 * The value an attachment gives a built-in trigger, read under the key of the trigger's row (`inView` for `in-view`).
 * @param what - The description of the attachment.
 * @param name - The built-in trigger.
 * @returns The value, or undefined when the attachment gives none.
 */
export function builtInValueOf(what: Attached, name: string): unknown {
  const key = builtInFactsOf(name)?.key;
  return key === undefined ? undefined : what[key];
}

/**
 * The target of a description: its stagger, its split and its shared identity, as the description gives them.
 * @param what - The description of the attachment.
 * @returns The target.
 */
export function targetOf(what: Attached): Readonly<Target> {
  return { stagger: what.stagger, split: what.split, shared: what.shared };
}

/** The entries of a description: each built-in trigger by its key, and each defined trigger under `triggers`. */
export function entriesOf(
  what: Attached,
  element: Element,
  development: boolean,
): Array<[string, unknown]> {
  const entries: Array<[string, unknown]> = [];
  for (const name of BUILT_IN_TRIGGERS) {
    const value = builtInValueOf(what, name);
    if (value !== undefined) entries.push([name, value]);
  }
  for (const [name, value] of Object.entries(what.triggers ?? {})) {
    if (value === undefined) continue;
    if (builtInFactsOf(name) !== undefined)
      reportOnce(
        element,
        development,
        `misplaced:${name}`,
        `[@udixio/motion] "${name}" is a reserved word: it is a built-in trigger, so give it as a key of the attachment, not under triggers.`,
      );
    else entries.push([name, value]);
  }
  return entries;
}

/** Whether a play names a trigger to replay, rather than a motion. */
export function isTriggerReplay(
  what: MotionSource | TriggerReplay,
): what is TriggerReplay {
  return typeof what === 'object' && what !== null && 'trigger' in what;
}
