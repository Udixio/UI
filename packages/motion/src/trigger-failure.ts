import { reportsIn } from './development.js';
/** The triggers the core has reported as failed, by element: each trigger is reported once per element. */
const reported = new WeakMap<Element, Set<string>>();

/**
 * Reports a trigger that failed on an element: in development, once per element and trigger, with the error as the cause of the report.
 * Production is silent. The failure is contained either way by the caller, so this report is the only trace of it (spec §4.1).
 * @param element - The element the trigger is on.
 * @param trigger - The name of the trigger.
 * @param cause - The error the trigger threw.
 * @param development - Whether the development checks are on.
 */
export function reportTriggerFailure(
  element: Element,
  trigger: string,
  cause: unknown,
  development: boolean,
): void {
  if (!reportsIn(development)) return;
  let names = reported.get(element);
  if (names === undefined) {
    names = new Set();
    reported.set(element, names);
  }
  if (names.has(trigger)) return;
  names.add(trigger);
  console.error(
    new Error(
      `[@udixio/motion] The trigger "${trigger}" failed on this element. The failure is contained: the other triggers of the element are not affected, and the cause is the cause of this error.`,
      { cause },
    ),
  );
}
