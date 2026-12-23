// The failures of the built-in triggers an attachment could not run (spec §4.1). A trigger that fails to start, or whose listener or call
// throws, is contained and reported, and it is remembered per element: it takes no kind, and it is not tried again until it is given again.
import { reportTriggerFailure } from './trigger-failure.js';

/** The built-in triggers that failed to start on each element, with the attachment whose trigger failed: they take no kind (spec §4.1). */
const failures = new WeakMap<Element, Map<string, object>>();

/** The failures of an element: the built-in triggers that failed to start on it, with their attachments. */
function failuresOf(element: Element): Map<string, object> {
  const failed = failures.get(element) ?? new Map<string, object>();
  failures.set(element, failed);
  return failed;
}

/**
 * Records that a built-in trigger of an attachment failed on an element, and reports it. The caller stops the trigger: a failed one holds
 * no name, no listener and no kind (spec §4.1).
 * @param element - The element the trigger is on.
 * @param name - The built-in trigger.
 * @param owner - The attachment whose trigger failed.
 * @param error - The error the trigger threw.
 * @param development - Whether the development checks are on.
 */
export function failTrigger(
  element: Element,
  name: string,
  owner: object,
  error: unknown,
  development: boolean,
): void {
  failuresOf(element).set(name, owner);
  reportTriggerFailure(element, name, error, development);
}

/** Forgets the failure of a name, once its slot is replaced or removed: a slot given again is tried again (spec §4.1). */
export function forgetFailure(
  element: Element,
  name: string,
  owner: object,
): void {
  const failed = failures.get(element);
  if (failed?.get(name) === owner) failed.delete(name);
}

/**
 * The built-in triggers an attachment failed to start on an element: they take no kind, and they are not tried again until their value
 * changes or they are given again (spec §4.1).
 * @param element - The element.
 * @param owner - The attachment.
 * @returns The names of the attachment's failed triggers.
 */
export function failedNamesOf(element: Element, owner: object): string[] {
  const failed = failures.get(element);
  if (failed === undefined) return [];
  return [...failed]
    .filter(([, holder]) => holder === owner)
    .map(([name]) => name);
}

/**
 * Calls a trigger's action and contains what it throws: the failure is reported, once per element and trigger, and `onFailure` gives the
 * result instead.
 * @param element - The element the trigger is on.
 * @param name - The trigger.
 * @param development - Whether the development checks are on.
 * @param call - The call of the trigger.
 * @param onFailure - Gives the result when the call throws.
 * @returns The result of the call, or of `onFailure`.
 */
export function containCall<T>(
  element: Element,
  name: string,
  development: boolean,
  call: () => T,
  onFailure: () => T,
): T {
  try {
    return call();
  } catch (error) {
    reportTriggerFailure(element, name, error, development);
    return onFailure();
  }
}
