// What a trigger name resolves to (spec §3.5): a binder the engine registered, a built-in state or driver its entry registered, or a
// trigger the app defined. An attachment binds the trigger of each name through here; `attachment.ts` registers the built-in ones.
import { builtInFactsOf } from './built-in-triggers.js';
import type { BuiltInBinder } from './binders/shared.js';
import {
  resolveTrigger,
  type DriverTrigger,
  type StateTrigger,
  type Trigger,
} from './trigger.js';

/** The built-in states and drivers other than the presence, by name, as the modules that hold them register them. */
const builtIns = new Map<string, StateTrigger | DriverTrigger>();

/** The binders of the built-in triggers that the engine binds itself, by name: the presence, and the engine's own triggers. */
const binders = new Map<string, BuiltInBinder>();

/** What a trigger name resolves to: a binder of the engine, a built-in state or driver, or a trigger the app defined. */
export type Definition =
  | { readonly builtIn: StateTrigger | DriverTrigger }
  | { readonly binder: BuiltInBinder }
  | { readonly defined: Trigger };

/** Records a built-in state or driver of its entry, by name. */
export function addBuiltIn(
  name: string,
  trigger: StateTrigger | DriverTrigger,
): void {
  builtIns.set(name, trigger);
}

/** Records the binder of a built-in trigger that the engine binds itself, by name. */
export function addBinder(name: string, binder: BuiltInBinder): void {
  binders.set(name, binder);
}

/**
 * Whether a built-in trigger has its binder registered: a binder of the engine, or a state or a driver of its entry. A trigger whose binder
 * is not registered yet takes no legacy kind, and binds nothing (spec §5.1).
 * @param name - The built-in trigger.
 * @returns Whether the trigger can be bound now.
 */
export function hasBuiltInDefinition(name: string): boolean {
  return binders.has(name) || builtIns.has(name);
}

/** The binders and the defined triggers a name resolves to, once it is defined. */
export function definitionOf(name: string): Definition | undefined {
  const binder = binders.get(name);
  if (binder !== undefined) return { binder };
  const builtIn = builtIns.get(name);
  if (builtIn !== undefined) return { builtIn };
  // A built-in trigger that its module has not registered yet is waited for, not looked up as a defined one.
  if (builtInFactsOf(name) !== undefined) return undefined;
  const defined = resolveTrigger(name);
  return defined === undefined ? undefined : { defined };
}
