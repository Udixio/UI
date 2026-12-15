// What a trigger name resolves to (spec §3.5): a binder, a built-in state or driver its entry registered, or a trigger the app defined.
// An attachment binds the trigger of each name through here. The engine's own binders are a table in this module (spec §3.1.1): a
// binder registered at run time is found first, then the table; the other built-in triggers are registered by their modules.
import { builtInFactsOf } from './built-in-triggers.js';
import type { BuiltInBinder } from './binders/shared.js';
import { bindChange } from './binders/change.js';
import { bindInView } from './binders/in-view.js';
import { bindLayout } from './binders/layout.js';
import { presenceTrigger } from './triggers/presence.js';
import {
  resolveTrigger,
  type DriverTrigger,
  type StateTrigger,
  type Trigger,
} from './trigger.js';

/** The built-in states and drivers other than the presence, by name, as the modules that hold them register them. */
const builtIns = new Map<string, StateTrigger | DriverTrigger>();

/** The binders registered at run time, by name: the lazy triggers, such as `loop`, as their entry registers them. */
const binders = new Map<string, BuiltInBinder>();

/**
 * The engine's own binders, by name: the presence, and the triggers the engine binds itself. Its entries are declared functions, so an
 * import cycle cannot leave one unset. A name is read from the table's own keys only.
 */
const ENGINE_BINDERS: Readonly<Record<string, BuiltInBinder>> = {
  presence: presenceTrigger,
  change: bindChange,
  'in-view': bindInView,
  layout: bindLayout,
};

/** The binder a name resolves to: one registered at run time first, then the engine's table. */
function binderOf(name: string): BuiltInBinder | undefined {
  const registered = binders.get(name);
  if (registered !== undefined) return registered;
  return Object.hasOwn(ENGINE_BINDERS, name) ? ENGINE_BINDERS[name] : undefined;
}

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
 * Whether a built-in trigger has its binder: a binder of the engine, or a state or a driver of its entry. A trigger whose binder is not
 * registered yet takes no legacy kind, and binds nothing (spec §5.1).
 * @param name - The built-in trigger.
 * @returns Whether the trigger can be bound now.
 */
export function hasBuiltInDefinition(name: string): boolean {
  return binderOf(name) !== undefined || builtIns.has(name);
}

/** The binders and the defined triggers a name resolves to, once it is defined. */
export function definitionOf(name: string): Definition | undefined {
  const binder = binderOf(name);
  if (binder !== undefined) return { binder };
  const builtIn = builtIns.get(name);
  if (builtIn !== undefined) return { builtIn };
  // A built-in trigger that its module has not registered yet is waited for, not looked up as a defined one.
  if (builtInFactsOf(name) !== undefined) return undefined;
  const defined = resolveTrigger(name);
  return defined === undefined ? undefined : { defined };
}
