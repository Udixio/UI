// The slots of the attachments that wait for a definition (spec §3.2): a trigger, a motion, or a built-in trigger or binder of a lazy entry.
// A definition retries every waiting slot; the lazy entries register their built-in triggers and binders here, which retries them too.
import { onMotionDefinedFirst } from './definition-store.js';
import { addBinder, addBuiltIn } from './trigger-definitions.js';
import {
  isReservedTriggerName,
  onTriggerDefinedFirst,
  resolveTrigger,
  type DriverTrigger,
  type StateTrigger,
} from './trigger.js';
import type { BuiltInBinder } from './binders/shared.js';

/** What waits: the slot of a trigger of an attachment, which binds, or waits again, when it is attempted. */
export interface Waiter {
  /** Binds the trigger when it can: a failure is reported, and the other waiters are still attempted. */
  readonly attempt: () => void;
}

/** The slots waiting for a trigger, a motion or a built-in binder to be defined. */
const waiting = new Set<Waiter>();
/** Whether `retryWaiting` is subscribed to the definitions: `addWaiting` subscribes it at the first wait. */
let subscribed = false;

/**
 * Makes a slot wait: the only place that adds to `waiting`. The first wait subscribes `retryWaiting` to the definitions of triggers and of
 * motions, first among their listeners, so that a listener of the public lists finds the waiting attachments bound. A definition made
 * before this call is read by the slot itself, in the same synchronous call, so no definition falls between the two.
 * @param slot - The slot that waits.
 */
export function addWaiting(slot: Waiter): void {
  if (!subscribed) {
    subscribed = true;
    onTriggerDefinedFirst(retryWaiting);
    onMotionDefinedFirst(retryWaiting);
  }
  waiting.add(slot);
}

/** Whether a slot waits for a definition. */
export function isWaiting(slot: Waiter): boolean {
  return waiting.has(slot);
}

/** Stops a slot waiting: it binds, it is detached, or it found nothing to wait for. */
export function stopWaiting(slot: Waiter): void {
  waiting.delete(slot);
}

/**
 * Registers a built-in trigger of the `states` or `drivers` entry: a state or a driver, bound by the binder of its contract as a defined
 * trigger is, at the level its name gives. The name must be one the model reserves for a built-in trigger, and no trigger of the app may be
 * defined under it. An attachment that names the trigger binds once it is registered, and the attachments waiting for it bind now.
 * @param name - The built-in trigger.
 * @param trigger - Its trigger: a state or a driver.
 */
export function registerBuiltInTrigger(
  name: string,
  trigger: StateTrigger | DriverTrigger,
): void {
  if (!isReservedTriggerName(name))
    throw new TypeError(
      `"${name}" is not a name reserved for a built-in trigger`,
    );
  if (resolveTrigger(name) !== undefined)
    throw new TypeError(`Trigger name "${name}" is already defined`);
  addBuiltIn(name, trigger);
  retryWaiting();
}

/**
 * Registers the binder of a built-in trigger of a lazy entry, such as `loop` from the drivers entry. A registration made here is found before
 * the engine's own table of binders (`trigger-definitions.ts`), and the last registration of a name wins. An attachment that names the
 * trigger binds once it is registered, and the attachments waiting for it bind now.
 * @param name - The built-in trigger.
 * @param binder - Its binder.
 */
export function registerBuiltInBinder(
  name: string,
  binder: BuiltInBinder,
): void {
  if (!isReservedTriggerName(name))
    throw new TypeError(
      `"${name}" is not a name reserved for a built-in trigger`,
    );
  addBinder(name, binder);
  retryWaiting();
}

/**
 * Calls each waiting slot again: a trigger, a motion or a built-in binder was defined. `addWaiting` subscribes it, before the public
 * listeners of the definitions.
 */
function retryWaiting(): void {
  for (const slot of [...waiting]) slot.attempt();
}
