import type { MotionElement } from './contract.js';
import {
  BUILT_IN_TRIGGERS,
  builtInFactsOf,
  CLAIM_LEVELS,
  type TriggerContract,
} from './built-in-triggers.js';
import { listenerSet, subscribe } from './listener-list.js';
import { NAME_PATTERN } from './manifest-contract.js';
import type { ReducedForm } from './reduced-form.js';

/** A trigger on the event contract: each occurrence plays its motion once. */
export interface EventTrigger<O = unknown> {
  readonly contract: 'event';
  /** The kebab-case names of the options the trigger takes in HTML: each `data-motion-<name>-<option>` on an element is read. */
  readonly options?: readonly string[];
  /**
   * Call `fire` on each occurrence.
   * @returns The function that stops watching.
   */
  watch(element: MotionElement, fire: () => void, options: O): () => void;
}

/** A trigger on the state contract: while its state is active, the motion holds. */
export interface StateTrigger<O = unknown> {
  readonly contract: 'state';
  /** The kebab-case names of the options the trigger takes in HTML: each `data-motion-<name>-<option>` on an element is read. */
  readonly options?: readonly string[];
  /**
   * Call `set` at once with the state the element is in: that first call is the state the trigger starts in, so a state that holds at
   * attach is reported by it (hover and focus do). Then call it with `true` when the state starts and `false` when it stops. The event
   * form of the state (`hold: false`) fires on each `true` that follows the first call: a state that holds at attach plays nothing
   * (spec §3.4).
   * @returns The function that stops watching.
   */
  watch(
    element: MotionElement,
    set: (active: boolean) => void,
    options: O,
  ): () => void;
}

/** A trigger on the driver contract: the motion is held at the progress it gives, from 0 to 1. */
export interface DriverTrigger<O = unknown> {
  readonly contract: 'driver';
  /** The kebab-case names of the options the trigger takes in HTML: each `data-motion-<name>-<option>` on an element is read. */
  readonly options?: readonly string[];
  /**
   * The timeline the browser runs the progress on, where it has one.
   * @returns The timeline, or null when `watch` measures the progress itself.
   */
  timeline?(element: MotionElement, options: O): AnimationTimeline | null;
  /**
   * The range of the timeline the progress runs over, as the start and the end of an animation range (`0%`, `cover 0%`). Read with
   * `timeline`, and not read without one. Undefined for the timeline's default range.
   * @returns The start and the end of the range, or undefined.
   */
  range?(
    element: MotionElement,
    options: O,
  ): readonly [start: string, end: string] | undefined;
  /**
   * Call `set` with the progress, from 0 to 1, as it changes. A driver with no timeline shows nothing until its first call: the element
   * keeps its own style until then (spec §3.7), so a driver that must show a frame from its attach calls `set` in its watch.
   * @param development - Whether the development reports are made: the `development` option of the attachment. Absent, the build's checks.
   * @returns The function that stops watching.
   */
  watch(
    element: MotionElement,
    set: (progress: number) => void,
    options: O,
    development?: boolean,
  ): () => void;
}

/** A trigger of any of the three contracts. */
export type Trigger = EventTrigger | StateTrigger | DriverTrigger;

export { BUILT_IN_FACTS, type TriggerFacts } from './built-in-triggers.js';

/** The level and the default reduced form of a defined trigger, by its contract. */
export const DEFINED_TRIGGER_FACTS = /* @__PURE__ */ definedTriggerFacts();

/** The level and the reduced form of each defined trigger contract. */
function definedTriggerFacts(): Readonly<
  Record<Trigger['contract'], { level: number; reduced: ReducedForm }>
> {
  return {
    event: { level: CLAIM_LEVELS.event, reduced: 'none' },
    state: { level: CLAIM_LEVELS.state, reduced: 'end' },
    driver: { level: CLAIM_LEVELS.driver, reduced: 'none' },
  };
}

/** The built-in trigger names: those of the markup, which `BUILT_IN_TRIGGERS` lists, and `manual`, the play of `attach`. All are reserved. */
const BUILT_IN_NAMES = /* @__PURE__ */ builtInNames();

/** The built-in trigger names: those of the markup, then `manual`. */
function builtInNames() {
  return [...BUILT_IN_TRIGGERS, 'manual'] as const;
}

/** The words a trigger name may not be: the built-in names, the words the package writes after `data-motion-`, and the words of its CSS variables. */
export const RESERVED_TRIGGER_WORDS = /* @__PURE__ */ reservedTriggerWords();

/** The words a trigger name may not be. */
function reservedTriggerWords(): readonly string[] {
  return [
    ...BUILT_IN_NAMES,
    'value',
    'gesture',
    'step',
    'box',
    'phase',
    'policy',
    'scope',
    'shared',
    'stagger',
    'split',
    'state',
    'states',
    'restore-focus',
    'dragging',
    'scale',
    'enter',
    'exit',
  ];
}

/** The prefixes a trigger name may not start with: each built-in name and `-` (the space of its options), the state names, and the prefixes of the CSS variables. */
export const RESERVED_TRIGGER_PREFIXES =
  /* @__PURE__ */ reservedTriggerPrefixes();

/** The prefixes a trigger name may not start with. */
function reservedTriggerPrefixes(): readonly string[] {
  return [
    ...BUILT_IN_NAMES.map((name) => `${name}-`),
    'state-',
    'axis-',
    'duration-',
    'easing-',
    'spring-',
    'distance-',
    'stagger-',
    'value-',
  ];
}

const TRIGGERS = /* @__PURE__ */ Symbol.for('udixio.motion.triggers.preview.1');
const TRIGGER_LISTENERS = /* @__PURE__ */ Symbol.for(
  'udixio.motion.trigger-listeners.preview.1',
);
const TRIGGER_ENGINE_LISTENERS = /* @__PURE__ */ Symbol.for(
  'udixio.motion.trigger-engine-listeners.preview.1',
);
const CONTRACTS: readonly string[] = ['event', 'state', 'driver'];

type Listener = (name: string) => void;

/** Registries live on globalThis so that every copy of the package shares them. */
const shared = globalThis as unknown as Record<symbol, unknown>;

function definitions(): Map<string, Trigger> {
  shared[TRIGGERS] ??= new Map<string, Trigger>();
  return shared[TRIGGERS] as Map<string, Trigger>;
}

/** The listeners of `onTriggerDefined`, told after the engine's. */
function listeners(): Set<Listener> {
  return listenerSet<Listener>(TRIGGER_LISTENERS);
}

/** The listeners of `onTriggerDefinedFirst`: the engine's own, told before the others. */
function engineListeners(): Set<Listener> {
  return listenerSet<Listener>(TRIGGER_ENGINE_LISTENERS);
}

/**
 * Whether a name is reserved: a built-in name, a word the package writes after `data-motion-`, or a word of its CSS variables. No
 * trigger can be defined under it.
 * @param name - The name to check.
 * @returns Whether it is reserved.
 */
export function isReservedTriggerName(name: string): boolean {
  return (
    RESERVED_TRIGGER_WORDS.includes(name) ||
    RESERVED_TRIGGER_PREFIXES.some((prefix) => name.startsWith(prefix))
  );
}

/**
 * Throw a `TypeError` when `name` cannot name a trigger: not kebab-case, reserved, or already defined.
 * @param name - The name to check.
 */
function assertTriggerName(name: string): void {
  if (!NAME_PATTERN.test(name))
    throw new TypeError(`Trigger name "${name}" must be kebab-case`);
  if (isReservedTriggerName(name))
    throw new TypeError(`Trigger name "${name}" is reserved`);
  if (definitions().has(name))
    throw new TypeError(`Trigger name "${name}" is already defined`);
}

/**
 * Throw a `TypeError` when an option cannot name an attribute: not kebab-case, or listed twice.
 * @param name - The trigger the options belong to.
 * @param options - The options to check.
 */
function assertOptionNames(
  name: string,
  options: readonly string[] = [],
): void {
  for (const [index, option] of options.entries()) {
    if (!NAME_PATTERN.test(option))
      throw new TypeError(
        `Option "${option}" of trigger "${name}" must be kebab-case`,
      );
    if (options.indexOf(option) !== index)
      throw new TypeError(
        `Option "${option}" of trigger "${name}" is listed twice`,
      );
  }
}

/**
 * Define a trigger under a name. The name becomes an attribute (`data-motion-<name>`) and a CSS variable (`--udx-motion-<name>`),
 * which is why it is checked. Each listener of `onTriggerDefined` then hears the name.
 * @param name - The name of the trigger.
 * @param trigger - The trigger, on one of the three contracts.
 * @returns The name, with its literal type.
 */
export function defineTrigger<N extends string>(name: N, trigger: Trigger): N {
  assertTriggerName(name);
  assertOptionNames(name, trigger.options);
  if (!CONTRACTS.includes(trigger.contract))
    throw new TypeError(
      `Trigger "${name}" has a contract outside ${CONTRACTS.join(', ')}`,
    );
  definitions().set(name, trigger);
  for (const listener of engineListeners()) listener(name);
  for (const listener of listeners()) listener(name);
  return name;
}

/**
 * The trigger defined under a name. Built-in triggers are not in the registry: `attach` resolves them itself.
 * @param name - The name to look up.
 * @returns The trigger, or undefined when none is defined under the name.
 */
export function resolveTrigger(name: string): Trigger | undefined {
  return definitions().get(name);
}

/**
 * The contract of the trigger attached under a name: the one of a built-in trigger, or of a defined one. The other names that play a
 * motion, a play by hand and the state of an app, play or hold it on a spring, as an event does.
 * @param name - The name the trigger is attached under.
 * @returns The contract.
 */
export function contractOf(name: string): TriggerContract {
  return (
    builtInFactsOf(name)?.contract ?? resolveTrigger(name)?.contract ?? 'event'
  );
}

/**
 * The names of the triggers defined so far, in the order they were defined. `onTriggerDefined` does not repeat them to a listener.
 * @returns The names.
 */
export function definedTriggers(): string[] {
  return [...definitions().keys()];
}

/**
 * Call `listener` with the name of each trigger defined from now on.
 * @param listener - Receives the name.
 * @returns The function that unsubscribes it.
 */
export function onTriggerDefined(listener: Listener): () => void {
  return subscribe(listeners(), listener);
}

/**
 * Call `listener` with the name of each trigger defined from now on, before the listeners of `onTriggerDefined`. Only the engine
 * subscribes to it, so that the attachments waiting for a trigger are bound before any page's listener is told. No entry exports it.
 * @param listener - Receives the name.
 * @returns The function that unsubscribes it.
 */
export function onTriggerDefinedFirst(listener: Listener): () => void {
  return subscribe(engineListeners(), listener);
}
