// The engine's part of the attachments (spec §3.2 to §3.4): the trigger of each name an attachment gives, the comparison that
// `update` makes, the names an element holds, and the runtime a trigger reads. The facade in `attach.ts` is its only caller, and
// it loads this module with the engine entry.
import {
  claimsOf,
  CLAIM_LEVELS,
  type ClaimSource,
  type HeldClaim,
} from './claims.js';
import type { MotionElement, MotionHandle } from './contract.js';
import {
  onMotionDefined,
  readMotion,
  type MotionReading,
  type MotionSource,
  type UnreadMotion,
} from './define-motion.js';
import { isMotionDevelopment } from './development.js';
import type { MotionPhase } from './events.js';
import { dispatchMotionEnd, dispatchMotionStart } from './events.js';
import { motionBox } from './box.js';
import {
  motionDisabledIn,
  motionScaleIn,
  timeScaleIn,
} from './motion-style.js';
import { getMotionRuntime, retainMotionRuntime } from './runtime.js';
import type { ReducedCause } from './reduced-form.js';
import { planTiming, type Contract, type TimingPlan } from './timing-plan.js';
import {
  BUILT_IN_TRIGGERS,
  onTriggerDefined,
  resolveTrigger,
  type DriverTrigger,
  type EventTrigger,
  type StateTrigger,
  type Trigger,
} from './trigger.js';
import type {
  Attached,
  AttachmentRecord,
  Binding,
  BoundAttachment,
  TriggerBinding,
  TriggerRuntime,
} from './attach.js';

/** The binder of a built-in trigger: it takes the runtime of an attachment and gives the trigger's binding. */
type Binder = (runtime: TriggerRuntime) => TriggerBinding;

/** The binders of the built-in triggers, by name, as the modules that hold them register them. */
const builtIns = new Map<string, Binder>();

/** The owner of each trigger name an element holds: a name is held once per element. */
const holders = new WeakMap<Element, Map<string, object>>();

/** The reports already made, by element, so that each is made once per element. */
const reports = new WeakMap<Element, Set<string>>();

/** The readings of the motions defined by name: one reading, so one frames array, per motion. */
const namedReadings = new Map<string, MotionReading | UnreadMotion>();

/** The slots waiting for a trigger, a motion or a built-in binder to be defined. */
const waiting = new Set<Slot>();

/** The order of each attachment of a defined state: the order it was attached in. */
let stateOrder = 0;

/** The identity of each element an option holds, for the comparison of `update`. */
const ids = new WeakMap<Element, number>();
let nextId = 0;

/** The record of one trigger of an attachment: the value it was given, and its binding once it is bound. */
interface Slot {
  readonly name: string;
  /** The comparison key of the value the trigger was given. */
  key: string;
  motion: MotionSource | undefined;
  /** The options of the value as they were given last: a function option is read through them. */
  options: Record<string, unknown>;
  reading: MotionReading | undefined;
  bound:
    { readonly trigger: TriggerBinding; readonly binding: Binding } | undefined;
  /** Binds the trigger when it can: called at attach, at update, and when a definition it waits for lands. */
  readonly attempt: () => void;
}

/** What a trigger name resolves to: a built-in binder, or a trigger the app defined. */
type Definition = { readonly builtIn: Binder } | { readonly defined: Trigger };

/** One play of a trigger, as the trigger reports it: `motion-start` at once, and `motion-end` once, when it ends or is ended here. */
interface ReportedPlay {
  /** Reports the end of the play with its outcome, once. */
  end(outcome: 'finished' | 'cancelled'): void;
  /** Whether the play has not ended yet. */
  readonly open: boolean;
}

/**
 * Registers the binder of a built-in trigger. An attachment that names the trigger binds once it is registered, and the attachments
 * waiting for it bind now.
 * @param name - The built-in trigger.
 * @param bind - Its binder.
 */
export function registerBuiltInTrigger(
  name: 'presence' | 'hover' | 'press' | 'scroll',
  bind: Binder,
): void {
  builtIns.set(name, bind);
  retryWaiting();
}

/**
 * Binds an attachment: the trigger of each name it gives, now, or when the definition it waits for lands. A trigger whose name an
 * attachment of the element already holds is not bound, and is reported once in development.
 * @param record - The element, the attachment that owns its claims, what it was given, and its options.
 * @returns The bound attachment, which the facade forwards its calls to.
 */
export function bindAttachment(record: AttachmentRecord): BoundAttachment {
  const { element, owner } = record;
  const development = record.options.development ?? isMotionDevelopment();
  const box = motionBox(element, record.options.boxless);
  const claims = claimsOf(box);
  const slots = new Map<string, Slot>();
  let detached = false;

  /** Binds a slot if its trigger, its motion and its name are all here; otherwise it waits, or is reported and not bound. */
  function attempt(slot: Slot): void {
    if (detached || slot.bound !== undefined) return;
    const definition = definitionOf(slot.name);
    if (definition === undefined) {
      waiting.add(slot);
      return;
    }
    let reading: MotionReading | undefined;
    if (slot.motion !== undefined) {
      const read = readingOf(slot.motion, development);
      if (read === undefined) {
        waiting.add(slot);
        return;
      }
      if (read.frames === null) {
        reportUnread(element, slot.name, read, development);
        return;
      }
      reading = read;
    }
    const holder = holders.get(element)?.get(slot.name);
    if (holder !== undefined && holder !== owner) {
      reportOnce(
        element,
        development,
        `held:${slot.name}`,
        `[@udixio/motion] "${slot.name}" is already attached to this element by another attachment: this one does not attach it, and the first one keeps it.`,
      );
      return;
    }
    waiting.delete(slot);
    holdersOf(element).set(slot.name, owner);
    slot.reading = reading;
    const runtime = runtimeOf(slot, reading);
    const trigger =
      'builtIn' in definition
        ? definition.builtIn(runtime)
        : bindDefined(
            slot.name,
            definition.defined,
            runtime,
            optionsOf(slot),
            owner,
          );
    const binding: Binding = {
      trigger: slot.name,
      get contract() {
        return trigger.binding.contract;
      },
      get handle() {
        return trigger.binding.handle;
      },
      get active() {
        return trigger.binding.active;
      },
      detach() {
        if (slots.get(slot.name) === slot) slots.delete(slot.name);
        detachSlot(slot);
      },
    };
    slot.bound = { trigger, binding };
  }

  /** The runtime a trigger of a slot reads now. */
  function runtimeOf(
    slot: Slot,
    reading: MotionReading | undefined,
  ): TriggerRuntime {
    return {
      name: slot.name,
      element,
      box,
      motion: reading,
      option: <T>(key: string) => slot.options[key] as T | undefined,
      claims,
      reducedCause: () => reducedCauseOf(element),
      onReducedChange,
      development,
    };
  }

  /** Stops a slot's trigger, and frees the name it held on the element. */
  function detachSlot(slot: Slot): void {
    waiting.delete(slot);
    const bound = slot.bound;
    if (bound === undefined) return;
    slot.bound = undefined;
    bound.trigger.detach();
    const held = holders.get(element);
    if (held?.get(slot.name) === owner) held.delete(slot.name);
  }

  /** The new values of the attachment: a trigger that is absent is detached, an equal one is kept, a changed one is attached again. */
  function update(what: Attached): void {
    if (detached) return;
    const named = new Map(entriesOf(what, element, development));
    for (const [name, slot] of slots) {
      if (named.has(name)) continue;
      slots.delete(name);
      detachSlot(slot);
    }
    for (const [name, value] of named) {
      const { motion, options } = parseOf(value);
      const key = keyOf(value, development);
      const slot = slots.get(name);
      if (slot === undefined) {
        const created: Slot = {
          name,
          key,
          motion,
          options,
          reading: undefined,
          bound: undefined,
          attempt: () => attempt(created),
        };
        slots.set(name, created);
        attempt(created);
      } else if (slot.key === key) {
        slot.options = options;
        if (slot.bound !== undefined)
          slot.bound.trigger.update(runtimeOf(slot, slot.reading));
        else attempt(slot);
      } else {
        detachSlot(slot);
        slot.key = key;
        slot.motion = motion;
        slot.options = options;
        attempt(slot);
      }
    }
  }

  /** Shows or hides the element, through the presence trigger; resolves at once when no presence is attached. */
  function setPresent(present: boolean): Promise<'finished' | 'cancelled'> {
    const presence = slots.get('presence')?.bound?.trigger;
    return presence?.setPresent?.(present) ?? Promise.resolve('finished');
  }

  /** Detaches every trigger, and every claim of the attachment with them, and what it kept. */
  function detach(): void {
    if (detached) return;
    detached = true;
    for (const slot of slots.values()) detachSlot(slot);
    slots.clear();
    claims.forget(owner);
  }

  const bound: BoundAttachment = {
    update,
    setPresent,
    binding: (trigger) => slots.get(trigger)?.bound?.binding,
    detach,
  };
  try {
    update(record.description);
  } catch (error) {
    detach();
    throw error;
  }
  return bound;
}

/** The slot's options as a trigger reads them: each read gives the option as it is now, so a function option is the latest one. */
function optionsOf(slot: Slot): object {
  return new Proxy(
    {},
    {
      get: (_target, key) =>
        typeof key === 'string' ? slot.options[key] : undefined,
    },
  );
}

/** The holders of an element's trigger names, made on first use. */
function holdersOf(element: Element): Map<string, object> {
  let held = holders.get(element);
  if (held === undefined) {
    held = new Map();
    holders.set(element, held);
  }
  return held;
}

/** The binders and the defined triggers a name resolves to, once it is defined. */
function definitionOf(name: string): Definition | undefined {
  const builtIn = builtIns.get(name);
  if (builtIn !== undefined) return { builtIn };
  // A built-in trigger that its module has not registered yet is waited for, not looked up as a defined one.
  if (name in BUILT_IN_TRIGGERS) return undefined;
  const defined = resolveTrigger(name);
  return defined === undefined ? undefined : { defined };
}

/** The reading of a motion: one per name, read once; an inline spec is read at each use. */
function readingOf(
  source: MotionSource,
  development: boolean,
): MotionReading | UnreadMotion | undefined {
  const name = nameOf(source);
  if (name === undefined) return readMotion(source, development);
  const known = namedReadings.get(name);
  if (known !== undefined) return known;
  const read = readMotion(source, development);
  if (read !== undefined) namedReadings.set(name, read);
  return read;
}

/** The name a motion source is defined under, or undefined for a spec given inline. */
function nameOf(source: MotionSource): string | undefined {
  if (typeof source === 'string') return source;
  return 'name' in source && 'spec' in source ? source.name : undefined;
}

/** The motion and the options of a trigger's value: a value with a `motion` key is the second form, anything else is a motion. */
function parseOf(value: unknown): {
  motion: MotionSource | undefined;
  options: Record<string, unknown>;
} {
  if (typeof value === 'object' && value !== null && 'motion' in value) {
    const { motion, ...options } = value as { motion: MotionSource } & Record<
      string,
      unknown
    >;
    return { motion, options };
  }
  return { motion: value as MotionSource, options: {} };
}

/** The comparison key of a trigger's value: its motion by name, or by content for an inline spec, and its data options by content. */
function keyOf(value: unknown, development: boolean): string {
  const { motion, options } = parseOf(value);
  // A function option is never compared: it is read through the slot when it is used.
  const compared = Object.keys(options)
    .filter(
      (key) => options[key] !== undefined && typeof options[key] !== 'function',
    )
    .sort()
    .map((key) => [key, optionKeyOf(options[key])]);
  return JSON.stringify([
    motion === undefined ? null : motionKeyOf(motion, development),
    compared,
  ]);
}

/** The comparison key of a motion source. */
function motionKeyOf(motion: MotionSource, development: boolean): string {
  const name = nameOf(motion);
  if (name !== undefined) return `name:${name}`;
  return `spec:${readMotion(motion, development)?.key ?? ''}`;
}

/** The comparison value of an option: an element by identity, anything else by its content. */
function optionKeyOf(option: unknown): unknown {
  if (!(option instanceof Element)) return option;
  let id = ids.get(option);
  if (id === undefined) {
    id = ++nextId;
    ids.set(option, id);
  }
  return { element: id };
}

/** The entries of a description: each built-in trigger by its key, and each defined trigger under `triggers`. */
function entriesOf(
  what: Attached,
  element: Element,
  development: boolean,
): Array<[string, unknown]> {
  const entries: Array<[string, unknown]> = [];
  for (const key of ['presence', 'hover', 'press', 'scroll'] as const)
    if (what[key] !== undefined) entries.push([key, what[key]]);
  for (const [name, value] of Object.entries(what.triggers ?? {})) {
    if (value === undefined) continue;
    if (name in BUILT_IN_TRIGGERS)
      reportOnce(
        element,
        development,
        `misplaced:${name}`,
        `[@udixio/motion] "${name}" is a built-in trigger: give it as a key of the attachment, not under triggers.`,
      );
    else entries.push([name, value]);
  }
  return entries;
}

/** Reports once per element a motion that has nothing to play, with the reason. */
function reportUnread(
  element: Element,
  trigger: string,
  read: UnreadMotion,
  development: boolean,
): void {
  const subject = read.name === undefined ? 'a motion spec' : `"${read.name}"`;
  const reason =
    read.reason === 'no-keyframes'
      ? 'it has no keyframes.'
      : 'a keyframe holds only draw or along, which are not read before step 4/8.';
  reportOnce(
    element,
    development,
    `unread:${trigger}:${read.key}`,
    `[@udixio/motion] ${subject} gives ${trigger} nothing to play: ${reason}`,
  );
}

/** Makes a development report once per element and key. */
function reportOnce(
  element: Element,
  development: boolean,
  key: string,
  message: string,
): void {
  if (!development) return;
  let made = reports.get(element);
  if (made === undefined) {
    made = new Set();
    reports.set(element, made);
  }
  if (made.has(key)) return;
  made.add(key);
  console.warn(message);
}

/** The computed style of an element, in its own window. */
function styleOf(element: Element): CSSStyleDeclaration {
  return (element.ownerDocument.defaultView ?? window).getComputedStyle(
    element,
  );
}

/** Why an element's motion is reduced now: the policy, `--udx-motion: none`, or a scale of 0; null when it is not. */
function reducedCauseOf(element: MotionElement): ReducedCause | null {
  if (getMotionRuntime().policy.reduced) return 'policy';
  const style = styleOf(element);
  if (motionDisabledIn(style)) return 'disabled';
  return motionScaleIn(style) === 0 ? 'zero-scale' : null;
}

/** Calls `listener` after each change of the reduced state, while the subscription holds a lease on the runtime. */
function onReducedChange(listener: () => void): () => void {
  const runtime = getMotionRuntime();
  const release = retainMotionRuntime(runtime);
  const unsubscribe = runtime.policy.subscribe(listener);
  return () => {
    unsubscribe();
    release();
  };
}

/** The timing of a reading for an element now: its timing, its delay, and the time scale of the element. */
function planOf(
  element: MotionElement,
  reading: MotionReading,
  contract: Contract,
): TimingPlan {
  return planTiming(reading.frames, {
    contract,
    ...(reading.timing !== undefined && { timing: reading.timing }),
    delay: reading.delay,
    scale: timeScaleIn(styleOf(element)),
  });
}

/** The claim source of a trigger: its level, its name, its owner, the motion it plays, and its rank when it has one. */
function sourceOf(
  name: string,
  level: number,
  owner: object,
  reading: MotionReading | undefined,
  order?: number,
): ClaimSource {
  return {
    level,
    name,
    owner,
    ...(reading?.name !== undefined && { motion: reading.name }),
    ...(order !== undefined && { order }),
  };
}

/** Starts reporting a play: `motion-start` now, and `motion-end` when the handle settles, or when it is ended here. */
function reportedPlay(
  element: MotionElement,
  trigger: string,
  phase: MotionPhase,
  handle: MotionHandle,
): ReportedPlay {
  let open = true;
  const end = (outcome: 'finished' | 'cancelled') => {
    if (!open) return;
    open = false;
    dispatchMotionEnd(element, { trigger, phase, reduced: false, outcome });
  };
  dispatchMotionStart(element, { trigger, phase, reduced: false });
  void handle.finished.then(end);
  return {
    end,
    get open() {
      return open;
    },
  };
}

/** Binds a trigger defined by the app, on its contract. */
function bindDefined(
  name: string,
  trigger: Trigger,
  runtime: TriggerRuntime,
  options: object,
  owner: object,
): TriggerBinding {
  switch (trigger.contract) {
    case 'event':
      return bindEvent(name, trigger, runtime, options, owner);
    case 'state':
      return bindState(name, trigger, runtime, options, owner);
    case 'driver':
      return bindDriver(name, trigger, runtime, options, owner);
  }
}

/** An event trigger: each occurrence plays the motion once, at level 8, and releases it at its end. */
function bindEvent(
  name: string,
  trigger: EventTrigger,
  first: TriggerRuntime,
  options: object,
  owner: object,
): TriggerBinding {
  let current = first;
  let play: ReportedPlay | undefined;
  let handle: MotionHandle | null = null;
  const stop = trigger.watch(
    first.element,
    () => {
      const reading = current.motion;
      if (reading === undefined) return;
      play?.end('cancelled');
      const played = current.claims.play(
        sourceOf(name, CLAIM_LEVELS.event, owner, reading),
        reading.frames,
        planOf(current.element, reading, 'event'),
        'release',
      );
      handle = played.handle;
      play = reportedPlay(current.element, name, 'enter', played.handle);
    },
    options,
  );
  const dispose = () => {
    stop();
    play?.end('cancelled');
    handle?.cancel();
  };
  return {
    binding: {
      trigger: name,
      contract: 'event',
      get handle() {
        return handle;
      },
      get active() {
        return play?.open ?? false;
      },
      detach: dispose,
    },
    update(next) {
      current = next;
    },
    detach: dispose,
  };
}

/** A state trigger: while it is active the motion holds its last keyframe, at level 4 ordered by the order of attachment. */
function bindState(
  name: string,
  trigger: StateTrigger,
  first: TriggerRuntime,
  options: object,
  owner: object,
): TriggerBinding {
  let current = first;
  const order = stateOrder++;
  let active = false;
  let hold: HeldClaim | undefined;
  let handle: MotionHandle | null = null;
  let play: ReportedPlay | undefined;
  const stop = trigger.watch(
    first.element,
    (next) => {
      if (next === active) return;
      active = next;
      const reading = current.motion;
      play?.end('cancelled');
      play = undefined;
      if (next) {
        if (reading === undefined) return;
        hold = current.claims.hold(
          sourceOf(name, CLAIM_LEVELS.state, owner, reading, order),
          reading.frames,
          planOf(current.element, reading, 'state'),
        );
        handle = hold.handle;
        play = reportedPlay(current.element, name, 'enter', hold.handle);
        return;
      }
      const returned = hold?.release();
      hold = undefined;
      if (returned === undefined) return;
      handle = returned;
      play = reportedPlay(current.element, name, 'exit', returned);
    },
    options,
  );
  const dispose = () => {
    stop();
    active = false;
    play?.end('cancelled');
    play = undefined;
    handle?.cancel();
    hold = undefined;
  };
  return {
    binding: {
      trigger: name,
      contract: 'state',
      get handle() {
        return handle;
      },
      get active() {
        return active;
      },
      detach: dispose,
    },
    update(next) {
      current = next;
    },
    detach: dispose,
  };
}

/** A driver trigger: its progress seeks the motion, on the timeline the trigger gives or on a paused animation. */
function bindDriver(
  name: string,
  trigger: DriverTrigger,
  first: TriggerRuntime,
  options: object,
  owner: object,
): TriggerBinding {
  const reading = first.motion;
  const timeline = trigger.timeline?.(first.element, options) ?? null;
  const driven =
    reading === undefined
      ? undefined
      : first.claims.drive(
          sourceOf(name, CLAIM_LEVELS.driver, owner, reading),
          reading.frames,
          timeline,
        );
  const stop = trigger.watch(
    first.element,
    (progress) => driven?.seek(progress),
    options,
  );
  const dispose = () => {
    stop();
    driven?.stop();
  };
  return {
    binding: {
      trigger: name,
      contract: 'driver',
      handle: null,
      active: true,
      detach: dispose,
    },
    update() {},
    detach: dispose,
  };
}

/** Calls each waiting slot again: a trigger, a motion or a built-in binder was defined. */
function retryWaiting(): void {
  for (const slot of [...waiting]) slot.attempt();
}

onTriggerDefined(retryWaiting);
onMotionDefined(retryWaiting);
