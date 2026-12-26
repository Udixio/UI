// The motion a trigger plays on an element, read at each play (spec §4.6). Each built-in trigger has a variable, `--udx-motion-<word>`, that
// names the motion the trigger plays in place of its own: `none` turns the trigger off, and an empty variable keeps the bound motion. The
// binders call `playedMotion` where they take the motion they play, hold or drive; no other code reads these variables.
import { expectAxes } from './claims.js';
import { timesAxesApart } from './axis-split-request.js';
import type { TriggerRuntime } from './attach.js';
import type { MotionReading } from './define-motion.js';
import { reportIgnored, reportReserved } from './ignored-report.js';
import { channelsOf } from './keyframes.js';
import { asksOf, refusalOf } from './reservation-check.js';
import { readNamedMotion, readUnder } from './read-motion.js';
import { contractOf } from './trigger.js';
import { reportsIn } from './development.js';

/** The words of the per-trigger variables of the built-in triggers: the two phases of the presence, then each trigger's name. */
export const MOTION_VARIABLE_WORDS = [
  'enter',
  'exit',
  'change',
  'in-view',
  'hover',
  'focus',
  'press',
  'scroll',
  'pointer',
  'loop',
] as const;

/**
 * The custom property of a word: `--udx-motion-<word>`.
 * @param word - A word of `MOTION_VARIABLE_WORDS`, or the name of a defined trigger or of an app state.
 * @returns The name of the custom property.
 */
export function motionVariableOf(word: string): string {
  return `--udx-motion-${word}`;
}

/**
 * The motion a trigger plays on an element now. Its variable is read from the computed style, so a value set on an ancestor counts:
 * with no bound motion, nothing is played, whatever the variable says; an empty variable keeps the bound motion; `none` plays nothing; a
 * defined motion's name plays that motion, of any kind. A name that names no motion that plays is reported once per element and value in
 * development, and the bound motion plays.
 * @param element - The element the trigger plays on.
 * @param word - The word of the trigger's variable.
 * @param bound - The motion the trigger is bound with, read; undefined when it has none.
 * @param development - Whether the development reports are made.
 * @returns The motion to play, `'none'` to play nothing, or undefined when the trigger has no bound motion.
 */
export function playedMotion(
  runtime: TriggerRuntime,
  word: string,
  bound: MotionReading | undefined,
): MotionReading | 'none' | undefined {
  if (bound === undefined) return undefined;
  const { element, development } = runtime;
  const name = motionVariableOf(word);
  const value = (element.ownerDocument.defaultView ?? window)
    .getComputedStyle(element)
    .getPropertyValue(name)
    .trim();
  if (value === '') return bound;
  if (value === 'none') return 'none';
  const read = readUnder(readNamedMotion(value), contractOf(runtime.name));
  if (read === undefined || read.frames === null) {
    if (reportsIn(development))
      reportIgnored(
        element,
        'variable-names-no-motion',
        `${name} "${value}" names no motion that plays: the motion of the trigger is played instead.`,
        value,
      );
    return bound;
  }
  // A motion that a reservation of the box refuses is not played: the bound motion plays (spec §5.3).
  const refusal = refusalOf(
    runtime.box,
    asksOf(undefined, [read]),
    runtime.reservation,
  );
  if (refusal !== undefined) {
    if (reportsIn(development))
      reportReserved(runtime.box, word, value, refusal);
    return bound;
  }
  expectAxes(element, channelsOf(read.frames), timesAxesApart(read.timingBy));
  return read;
}
