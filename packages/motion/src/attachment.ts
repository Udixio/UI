// The engine's part of the attachments (spec §3.2 to §3.4): the trigger of each name an attachment gives, the comparison that
// `update` makes, the names an element holds, and the runtime a trigger reads. The facade in `attach.ts` is its only caller, and
// it loads this module with the engine entry.
import {
  claimsOf,
  CLAIM_LEVELS,
  type ClaimListeners,
  type ClaimOutcome,
  type ClaimRegistry,
  type ClaimSource,
  type DrivenClaim,
  type HeldClaim,
  type SettleListener,
} from './claims.js';
import type { MotionElement, MotionHandle } from './contract.js';
import {
  onMotionDefined,
  type MotionKind,
  type MotionReading,
  type MotionSource,
} from './define-motion.js';
import { readMotion, type UnreadMotion } from './read-motion.js';
import { isMotionDevelopment } from './development.js';
import type { MotionPhase } from './events.js';
import { dispatchMotionEnd, dispatchMotionStart } from './events.js';
import { elementLabel, motionBox } from './box.js';
import { composeHandles, deferredHandle } from './compose.js';
import { bindings } from './kind-bindings.js';
import { presencePhaseOf, type InertHold } from './presence-state.js';
import { reportNoBox, reportReserved } from './ignored-report.js';
import {
  channelsOf,
  readKeyframes,
  type Channel,
  type StyleKeyframe,
} from './keyframes.js';
import type { SpringRef } from './motion-spec.js';
import {
  motionDisabledIn,
  motionScaleIn,
  timeScaleIn,
} from './motion-style.js';
import { getMotionRuntime, retainMotionRuntime } from './runtime.js';
import {
  namesOpacity,
  reducedPlan,
  type ReducedCause,
  type ReducedForm,
} from './reduced-form.js';
import {
  NO_REPEAT,
  planTiming,
  type Contract,
  type TimingPlan,
} from './timing-plan.js';
import {
  BUILT_IN_FACTS,
  DEFINED_TRIGGER_FACTS,
  isReservedTriggerName,
  onTriggerDefined,
  resolveTrigger,
  type DriverTrigger,
  type EventTrigger,
  type StateTrigger,
  type Trigger,
} from './trigger.js';
import type {
  Attached,
  Attachment,
  AttachmentRecord,
  Binding,
  BoundAttachment,
  ManualPlayOptions,
  PresenceRuntime,
  TriggerBinding,
  TriggerRuntime,
} from './attach.js';
import { cancelledHandle } from './attach.js';

/** The binder of the presence trigger: the one built-in trigger that reads the presence runtime. */
type PresenceBinder = (first: PresenceRuntime) => TriggerBinding;

/** The built-in states and drivers other than the presence, by name, as the modules that hold them register them. */
const builtIns = new Map<string, StateTrigger | DriverTrigger>();

/** The binder of the presence trigger, once its module has registered it. */
let presenceBinder: PresenceBinder | undefined;

/** An attachment the engine has bound, as `attachedViewsOf` reports it: the attachment, its triggers, and the element that holds its claims. */
export interface AttachedView {
  /** The attachment this is the view of, as `attachmentsOf` gives it. */
  readonly attachment: Attachment;
  /** The triggers the attachment names, built in or defined, in the order of its description. */
  readonly triggers: readonly string[];
  /** The element that holds its claims: the element, or its box when it is boxless. */
  readonly box: MotionElement;
  /** The identity its claims carry (`ClaimView.owner`). */
  readonly owner: object;
}

/** The views of the attachments the engine has bound, by element, in the order they were bound. */
const boundViews = new WeakMap<Element, AttachedView[]>();

/**
 * The attachments the engine has bound on an element, in the order they were bound. Nothing is listed while the engine is not loaded,
 * and nothing for an attachment whose box is marked none.
 * @param element - The element the attachments were made on.
 * @returns The views: a copy, which the caller may keep.
 */
export function attachedViewsOf(element: Element): readonly AttachedView[] {
  return [...(boundViews.get(element) ?? [])];
}

/** Lists a bound attachment on its element. */
function listView(element: Element, view: AttachedView): void {
  boundViews.set(element, [...(boundViews.get(element) ?? []), view]);
}

/** Removes a detached attachment from the list of its element. */
function unlistView(element: Element, view: AttachedView): void {
  const rest = (boundViews.get(element) ?? []).filter(
    (other) => other !== view,
  );
  if (rest.length === 0) boundViews.delete(element);
  else boundViews.set(element, rest);
}

/** The owner of each trigger name an element holds: a name is held once per element. */
const holders = new WeakMap<Element, Map<string, object>>();

/** The reports already made, by element, so that each is made once per element. */
const reports = new WeakMap<Element, Set<string>>();

/** The readings of the motions defined by name: one reading, so one frames array, per motion. */
const namedReadings = new Map<string, MotionReading | UnreadMotion>();

/** The slots waiting for a trigger, a motion or a built-in binder to be defined. */
const waiting = new Set<Slot>();

/** The identity of each element an option holds, for the comparison of `update`. */
const ids = new WeakMap<Element, number>();
let nextId = 0;

/** The record of one trigger of an attachment: the value it was given, and its binding once it is bound. */
interface Slot {
  readonly name: string;
  /** The comparison key of the value the trigger was given. */
  key: string;
  motion: MotionSource | undefined;
  /** A presence's exit as it was given: a motion, or 'none'. Undefined: the entry played backwards. */
  exit: MotionSource | 'none' | undefined;
  /** The options of the value as they were given last: a function option is read through them. */
  options: Record<string, unknown>;
  /** The rank of a defined state: its place in the key order of the triggers, which `update` keeps. */
  readonly rank: number;
  reading: MotionReading | undefined;
  /** A presence's exit as it is read: a reading, or 'none'; undefined for the entry played backwards. */
  exitReading: MotionReading | 'none' | undefined;
  /** Whether the trigger waited for a motion or a definition: an element it binds then is content painted before it was attached. */
  waited: boolean;
  /** Whether an update added the trigger after the attachment was made: a presence it binds then plays no entry. */
  readonly late: boolean;
  /** The `setPresent` call that waits for the presence to bind: it resolves with the result of the call that applies. */
  arrival: ((result: 'finished' | 'cancelled') => void) | undefined;
  bound:
    { readonly trigger: TriggerBinding; readonly binding: Binding } | undefined;
  /** Binds the trigger when it can, as a definition it waits for lands: a failure is reported, and the other slots still bind. */
  readonly attempt: () => void;
}

/** What a trigger name resolves to: a built-in binder, the presence binder, or a trigger the app defined. */
type Definition =
  | { readonly builtIn: StateTrigger | DriverTrigger }
  | { readonly presence: PresenceBinder }
  | { readonly defined: Trigger };

/** One part of a play: its frames, the plan that times them, and how it ends. */
export interface PlayPart {
  readonly frames: readonly StyleKeyframe[];
  readonly plan: TimingPlan;
  readonly atEnd: 'release' | 'keep' | 'hold';
}

/** A trigger's value, parsed: its motion (a presence's entry), its exit (a presence's, else undefined), and its options. */
interface Parsed {
  readonly motion: MotionSource | undefined;
  readonly exit: MotionSource | 'none' | undefined;
  readonly options: Record<string, unknown>;
}

/** The readings of a slot's motion and of its exit, once both are defined and have something to play. */
interface Sources {
  readonly reading: MotionReading | undefined;
  readonly exit: MotionReading | 'none' | undefined;
}

/** The kinds a component may reserve on an element, and the trigger each one refuses (spec §3.3). */
const RESERVED_KINDS = new Map<string, MotionKind>([
  ['presence', 'presence'],
  ['scroll', 'view'],
]);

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
  builtIns.set(name, trigger);
  retryWaiting();
}

/**
 * Registers the binder of the presence trigger, which reads the presence runtime: `present` and `enterOnAttach`. An attachment that
 * names the presence binds once it is registered, and the attachments waiting for it bind now.
 * @param bind - The binder of the presence trigger.
 */
export function registerPresenceTrigger(bind: PresenceBinder): void {
  presenceBinder = bind;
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
  // A box marked none has no box to give (its surface is elsewhere): nothing attaches to it, and development says so once.
  if (box.getAttribute('data-motion-box') === 'none') {
    if (development)
      reportNoBox(box, motionLabelOf(record.description), elementLabel(box));
    record.absent?.release();
    return inertAttachment();
  }
  const claims = claimsOf(box);
  const slots = new Map<string, Slot>();
  /** The rank of each name, given at its first sight: the key order of the triggers, which `update` keeps. */
  const ranks = new Map<string, number>();
  /** The handles of the returns of the triggers that `update` released: `detach` cancels the ones still running. */
  const returning = new Set<MotionHandle>();
  /** The plays waiting for a name to be defined. */
  const waits = new Set<ReturnType<typeof deferredHandle>>();
  /** Whether the attachment is present, as its presence trigger is told: a trigger bound later reads it too. */
  let presentWanted = record.description.present ?? true;
  let detached = false;
  /** Whether the first description is being applied: a trigger that an update adds after it is late (`late`). */
  let attaching = true;
  /** The hold of an element attached absent before the engine landed: released once its presence takes it over, or no longer needs it. */
  let absent: InertHold | undefined = record.absent;

  /** Frees the name the attachment holds on the element, once its trigger is gone. */
  function freeName(name: string): void {
    const held = holders.get(element);
    if (held?.get(name) === owner) held.delete(name);
  }

  /** Makes a slot wait for the motion, the definition or the name it needs: it binds once they are all here. */
  function waitFor(slot: Slot): void {
    slot.waited = true;
    waiting.add(slot);
  }

  /** Binds a slot if its trigger, its motions and its name are all here; otherwise it waits, or is reported and not bound. */
  function attempt(slot: Slot): void {
    if (detached) return;
    if (slot.bound !== undefined) return reviseBound(slot);
    const definition = definitionOf(slot.name);
    if (definition === undefined) {
      // A reserved name is reported and not waited for: no trigger can be defined under it.
      if (
        !Object.hasOwn(BUILT_IN_FACTS, slot.name) &&
        isReservedTriggerName(slot.name)
      )
        reportOnce(
          element,
          development,
          `reserved:${slot.name}`,
          `[@udixio/motion] "${slot.name}" is a reserved word: no trigger can be defined under it, so nothing is attached.`,
        );
      else waitFor(slot);
      return;
    }
    const read = readSources(slot);
    if (read === 'waiting') return waitFor(slot);
    if (read === 'unread') return;
    // A kind a component reserves on the element refuses the trigger that animates it, with today's report (spec §3.3).
    const kind = RESERVED_KINDS.get(slot.name);
    const reservedBy =
      kind === undefined ? undefined : bindings.get(element)?.get(kind)?.owner;
    if (kind !== undefined && reservedBy !== undefined) {
      if (development) reportReserved(element, slot.name, reservedBy, kind);
      return;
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
    slot.reading = read.reading;
    slot.exitReading = read.exit;
    let trigger: TriggerBinding;
    if ('presence' in definition) {
      // The presence takes the element over: the hold of an element attached absent gives way to the hold it sets itself.
      absent?.release();
      absent = undefined;
      trigger = definition.presence(presenceRuntimeOf(slot));
    } else
      trigger = bindDefined(
        slot.name,
        'builtIn' in definition ? definition.builtIn : definition.defined,
        runtimeOf(slot),
        optionsOf(slot),
        owner,
        slot.rank,
      );
    // The name is held once its trigger is bound: a binder that throws leaves it free for the next attachment.
    holdersOf(element).set(slot.name, owner);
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
        // A binding its trigger has left, released or attached again, touches nothing of the trigger that replaced it.
        if (slot.bound?.binding !== binding) return;
        if (slots.get(slot.name) === slot) slots.delete(slot.name);
        detachSlot(slot);
      },
    };
    slot.bound = { trigger, binding };
    // A `setPresent` call made while the presence waited applies now: its promise resolves with the result of that call.
    const arrival = slot.arrival;
    slot.arrival = undefined;
    if (arrival !== undefined)
      void trigger.setPresent?.(presentWanted)?.then(arrival);
  }

  /**
   * The readings of a slot's motion and of its exit: `waiting` when one is not defined yet, `unread` when one has nothing to play (it is
   * reported here), else both readings, the exit `'none'` or undefined when it is not given.
   */
  function readSources(slot: Slot): Sources | 'waiting' | 'unread' {
    let reading: MotionReading | undefined;
    if (slot.motion !== undefined) {
      const read = readingOf(slot.motion);
      if (read === undefined) return 'waiting';
      if (read.frames === null) {
        reportUnread(element, slot.name, read, development);
        return 'unread';
      }
      reading = read;
    }
    let exit: MotionReading | 'none' | undefined =
      slot.exit === 'none' ? 'none' : undefined;
    if (slot.exit !== undefined && slot.exit !== 'none') {
      const read = readingOf(slot.exit);
      if (read === undefined) return 'waiting';
      if (read.frames === null) {
        reportUnread(element, slot.name, read, development);
        return 'unread';
      }
      exit = read;
    }
    return { reading, exit };
  }

  /**
   * A bound presence takes its new motions in place: its phase, its hold and its claims stay, and the motions are used from the next
   * entry or exit (spec §3.5). A motion not defined yet is waited for, and the one it replaces is used until it lands; a motion with
   * nothing to play releases the presence, as an attach of it would attach nothing.
   */
  function reviseBound(slot: Slot): void {
    const read = readSources(slot);
    if (read === 'waiting') {
      waiting.add(slot);
      return;
    }
    if (read === 'unread') {
      if (slots.get(slot.name) === slot) slots.delete(slot.name);
      releaseSlot(slot);
      return;
    }
    waiting.delete(slot);
    slot.reading = read.reading;
    slot.exitReading = read.exit;
    refresh(slot);
  }

  /** Gives the trigger of a bound slot its runtime again: the presence reads its own, every other trigger the common one. */
  function refresh(slot: Slot): void {
    slot.bound?.trigger.update(
      slot.name === 'presence' ? presenceRuntimeOf(slot) : runtimeOf(slot),
    );
  }

  /** The runtime a trigger of a slot reads now. */
  function runtimeOf(slot: Slot): TriggerRuntime {
    return {
      name: slot.name,
      element,
      box,
      owner,
      motion: slot.reading,
      exit: slot.exitReading,
      option: <T>(key: string) => slot.options[key] as T | undefined,
      claims,
      reducedCause: () => reducedCauseOf(element),
      onReducedChange,
      development,
    };
  }

  /** The runtime of the presence: the common one, and the attachment's presence, which is read as it is when it is used. */
  function presenceRuntimeOf(slot: Slot): PresenceRuntime {
    return {
      ...runtimeOf(slot),
      present: () => presentWanted,
      enterOnAttach:
        !record.arrivedLate &&
        !slot.waited &&
        !slot.late &&
        slot.options.enterOnAttach !== false,
    };
  }

  /** Ends a `setPresent` call that waits for its presence to bind: it resolves as cancelled, since the presence never binds it. */
  function settleArrival(slot: Slot): void {
    const arrival = slot.arrival;
    slot.arrival = undefined;
    arrival?.('cancelled');
  }

  /** Stops a slot's trigger at once: its claims end, and its name is freed. */
  function detachSlot(slot: Slot): void {
    settleArrival(slot);
    waiting.delete(slot);
    const bound = slot.bound;
    if (bound === undefined) return;
    slot.bound = undefined;
    bound.trigger.detach();
    freeName(slot.name);
  }

  /** Releases a slot's trigger: its claims go back with their return, which `detach` cancels if it is still running. */
  function releaseSlot(slot: Slot): void {
    settleArrival(slot);
    waiting.delete(slot);
    const bound = slot.bound;
    if (bound === undefined) return;
    slot.bound = undefined;
    freeName(slot.name);
    bound.trigger.release();
    const handle = bound.trigger.binding.handle;
    if (handle === null) return;
    returning.add(handle);
    void handle.finished.then(() => returning.delete(handle));
  }

  /** The slot of a trigger given a value: it binds, or waits, when `attempt` runs. */
  function slotOf(
    name: string,
    key: string,
    motion: MotionSource | undefined,
    exit: MotionSource | 'none' | undefined,
    options: Record<string, unknown>,
  ): Slot {
    const slot: Slot = {
      name,
      key,
      motion,
      exit,
      options,
      rank: ranks.get(name) ?? 0,
      reading: undefined,
      exitReading: undefined,
      waited: false,
      late: !attaching,
      arrival: undefined,
      bound: undefined,
      attempt: () => {
        try {
          attempt(slot);
        } catch (error) {
          console.error(
            `[@udixio/motion] "${name}" could not be attached when its definition landed:`,
            error,
          );
        }
      },
    };
    return slot;
  }

  /**
   * The new values of the attachment: an absent trigger is released, an equal one is kept, and a changed one is attached again, the
   * old one released first so that the new one starts from the value shown. A bound presence takes a new motion in place (spec §3.5).
   * Every value is read before anything changes.
   */
  function update(what: Attached): void {
    if (detached) return;
    const next = entriesOf(what, element, development).map(([name, value]) => ({
      name,
      key: keyOf(name, value),
      ...parseOf(name, value),
    }));
    for (const { name } of next)
      if (!ranks.has(name)) ranks.set(name, ranks.size);
    const names = new Set(next.map((entry) => entry.name));
    const presentBefore = presentWanted;
    presentWanted = what.present ?? presentWanted;
    for (const [name, slot] of slots) {
      if (names.has(name)) continue;
      slots.delete(name);
      releaseSlot(slot);
    }
    for (const { name, key, motion, exit, options } of next) {
      const slot = slots.get(name);
      if (slot?.key === key) {
        setOptions(slot, options);
        if (slot.bound !== undefined) refresh(slot);
        else attempt(slot);
        continue;
      }
      if (slot?.bound !== undefined && name === 'presence') {
        // The presence keeps its phase, its hold and its claims: its new motion is read in place.
        slot.key = key;
        slot.motion = motion;
        slot.exit = exit;
        setOptions(slot, options);
        attempt(slot);
        continue;
      }
      if (slot !== undefined) {
        slots.delete(name);
        releaseSlot(slot);
      }
      const created = slotOf(name, key, motion, exit, options);
      slots.set(name, created);
      attempt(created);
    }
    // A bound presence is told of a change of presence once its new description is in place; one that waits takes the value when it binds.
    if (presentWanted !== presentBefore)
      void slots.get('presence')?.bound?.trigger.setPresent?.(presentWanted);
    settleAbsent();
  }

  /** Shows or hides the element through the presence trigger: resolves when its entry or its exit has ended, and never rejects. */
  function setPresent(present: boolean): Promise<'finished' | 'cancelled'> {
    presentWanted = present;
    settleAbsent();
    const presence = slots.get('presence');
    if (presence === undefined) return Promise.resolve('finished');
    if (presence.bound !== undefined)
      return (
        presence.bound.trigger.setPresent?.(present) ??
        Promise.resolve('finished')
      );
    // A presence whose motion has not landed takes the call when it binds; the call it supersedes is cancelled.
    if (!waiting.has(presence)) return Promise.resolve('finished');
    settleArrival(presence);
    return new Promise<'finished' | 'cancelled'>((resolve) => {
      presence.arrival = resolve;
    });
  }

  /**
   * Releases the hold of an element attached absent before the engine landed, once nothing needs it: the element is shown, or it has no
   * presence to wait for. A presence that waits for its motion keeps the hold until it binds (spec §3.7).
   */
  function settleAbsent(): void {
    if (absent === undefined) return;
    const presence = slots.get('presence');
    if (!presentWanted && presence !== undefined && waiting.has(presence))
      return;
    absent.release();
    absent = undefined;
  }

  /** Detaches every trigger, every claim of the attachment with them, and what it kept: the returns still running are cancelled too. */
  function detach(): void {
    if (detached) return;
    detached = true;
    absent?.release();
    absent = undefined;
    for (const waiting of [...waits]) waiting.handle.cancel();
    for (const slot of slots.values()) detachSlot(slot);
    slots.clear();
    for (const handle of returning) handle.cancel();
    returning.clear();
    claims.forget(owner);
    unlistView(element, view);
  }

  /** Plays a motion now, as an event of level 8 on the claims of the box: the manual play. A name not defined yet waits for it. */
  function play(
    what: MotionSource,
    options: ManualPlayOptions = {},
  ): MotionHandle {
    if (detached) return cancelledHandle();
    const atEnd = options.atEnd ?? 'keep';
    const reading = readingOf(what);
    if (reading === undefined) return playWhenDefined(what, atEnd);
    if (reading.frames === null) {
      reportUnread(element, 'manual', reading, development);
      return cancelledHandle();
    }
    return playReading(reading, atEnd);
  }

  /**
   * A name not defined yet: nothing is written, and the play starts when the name is defined. Cancelled first, it ends at once, and it
   * stops waiting for the name.
   */
  function playWhenDefined(
    what: MotionSource,
    atEnd: 'release' | 'keep',
  ): MotionHandle {
    let stop = (): void => undefined;
    const waiting = deferredHandle(() => {
      stop();
      waits.delete(waiting);
    });
    stop = onMotionDefined(() => {
      const reading = readingOf(what);
      if (reading === undefined) return;
      stop();
      waits.delete(waiting);
      if (reading.frames === null) {
        reportUnread(element, 'manual', reading, development);
        waiting.handle.cancel();
      } else waiting.resolve(playReading(reading, atEnd));
    });
    waits.add(waiting);
    return waiting.handle;
  }

  /**
   * Plays a reading now: the registry takes its parts, in order, and the handle is the registry's own, or the composition of theirs. The
   * events of the play are sent from the registry's notifications.
   */
  function playReading(
    reading: MotionReading,
    atEnd: 'release' | 'keep',
  ): MotionHandle {
    const cause = reducedCauseOf(element);
    const source = sourceOf('manual', CLAIM_LEVELS.event, owner, reading);
    const parts: PlayPart[] =
      cause === null
        ? [
            {
              frames: reading.frames,
              plan: planOf(element, reading, 'event'),
              atEnd,
            },
          ]
        : reducedPartsOf(element, reading, cause, atEnd);
    return playParts(
      claims,
      source,
      parts,
      partsEventsOf(element, 'manual', 'enter', cause !== null, parts.length),
    );
  }

  const bound: BoundAttachment = {
    update,
    setPresent,
    binding: (trigger) => slots.get(trigger)?.bound?.binding,
    play,
    detach,
  };
  const view: AttachedView = {
    get triggers() {
      return [...slots.keys()].sort(
        (a, b) => (ranks.get(a) ?? 0) - (ranks.get(b) ?? 0),
      );
    },
    attachment: record.owner,
    box,
    owner,
  };
  try {
    update(record.description);
  } catch (error) {
    detach();
    throw error;
  }
  attaching = false;
  listView(element, view);
  return bound;
}

/** The spring of a reduced fade: the effects spring, as the presence's fade plays it (spec `3.8). */
const FADE_TIMING: SpringRef = 'spring.default.effects';

/** A plan with no timing group: its play has nothing to animate, so it ends inside the call that makes it. */
export const AT_ONCE_PLAN: TimingPlan = {
  groups: [],
  delay: 0,
  scale: 1,
  repeat: NO_REPEAT,
};

/**
 * The motion a report names: the first motion the triggers of an attachment give, by its name, or "a motion spec" for one given inline.
 * @param description - What the attachment was given.
 * @returns The name the report gives the motion.
 */
function motionLabelOf(description: Attached): string {
  const values: Array<[string, unknown]> = [
    ['presence', description.presence],
    ['hover', description.hover],
    ['press', description.press],
    ['scroll', description.scroll],
    ...Object.entries(description.triggers ?? {}),
  ];
  for (const [name, value] of values) {
    if (value === undefined) continue;
    const { motion } = parseOf(name, value);
    if (motion !== undefined) return nameOf(motion) ?? 'a motion spec';
  }
  return 'a motion spec';
}

/** What an attachment that binds nothing gives: its calls do nothing, and its play is cancelled at once. */
function inertAttachment(): BoundAttachment {
  return {
    update() {},
    setPresent: () => Promise.resolve<'finished'>('finished'),
    binding: () => undefined,
    play: () => cancelledHandle(),
    detach() {},
  };
}

/**
 * The parts of a reduced play, in order (spec §3.8): the fade of the opacity on the effects spring, then the frame that is set at once.
 * A fade the motion does not name is one the form adds: it is released, except on the exit of a presence, which holds it. Only an opacity
 * the motion names is kept as written. A form that sets nothing is one part with no frames, which starts and ends in the call that makes it.
 * @param element - The element the play is on.
 * @param reading - The motion that is played; its reduced form is `fallback` when it has none.
 * @param cause - Why the motion is reduced.
 * @param atEnd - How the play ends, for the parts that keep what they show.
 * @param phase - `exit` for the exit of a presence.
 * @param fallback - The form of a motion that names none: `end` for a manual play, the default of its trigger otherwise.
 * @returns The parts, each with its frames, its plan and how it ends.
 */
export function reducedPartsOf(
  element: MotionElement,
  reading: MotionReading,
  cause: ReducedCause,
  atEnd: PlayPart['atEnd'],
  phase: MotionPhase = 'enter',
  fallback: ReducedForm = 'end',
): PlayPart[] {
  const { fade, set } = reducedPlan(
    reading.frames,
    reading.reduced ?? fallback,
    {
      contract: 'event',
      phase,
      cause,
      repeat: { iterations: reading.iterations, alternate: reading.alternate },
    },
  );
  const parts: PlayPart[] = [];
  if (fade !== null)
    parts.push({
      frames: readKeyframes(fade),
      plan: planTiming(fade, {
        contract: 'event',
        timing: FADE_TIMING,
        scale: timeScaleIn(styleOf(element)),
      }),
      atEnd:
        namesOpacity(reading.frames) || phase === 'exit' ? atEnd : 'release',
    });
  if (set !== null)
    parts.push({ frames: readKeyframes(set), plan: AT_ONCE_PLAN, atEnd });
  return parts.length > 0 ? parts : [{ frames: [], plan: AT_ONCE_PLAN, atEnd }];
}

/**
 * Plays the parts of one motion in the registry, in order. The first part is given `onStart`, and every part `onSettle`. The handle is
 * the registry's own for one part, else the composition of the parts' handles.
 * @param claims - The registry of the element the play is on.
 * @param source - The claim source of the play.
 * @param parts - The parts, in order.
 * @param events - The listeners of the play, when it has any.
 * @returns The handle of the play.
 */
export function playParts(
  claims: ClaimRegistry,
  source: ClaimSource,
  parts: readonly PlayPart[],
  events?: ClaimListeners,
): MotionHandle {
  const plays = parts.map((part, index) =>
    claims.play(source, part.frames, part.plan, part.atEnd, {
      onStart: index === 0 ? events?.onStart : undefined,
      onSettle: events?.onSettle,
    }),
  );
  return plays.length === 1
    ? plays[0].handle
    : composeHandles(plays.map((played) => played.handle));
}

/**
 * The events of a play made of parts: `motion-start` when the first part starts, and `motion-end` once every part has settled, with
 * `cancelled` when one of them was. The registry calls the listeners; no other code dispatches the events of a play.
 * @param element - The element the play is on.
 * @param trigger - The trigger the events name: `manual` for a manual play, `presence` for an entry or an exit.
 * @param phase - `enter` for a play that comes in, `exit` for a return.
 * @param reduced - Whether the play is reduced.
 * @param parts - How many parts the play is made of.
 * @returns The listeners of the play.
 */
export function partsEventsOf(
  element: MotionElement,
  trigger: string,
  phase: MotionPhase,
  reduced: boolean,
  parts: number,
): ClaimListeners {
  let open = parts;
  let outcome: ClaimOutcome = 'finished';
  return {
    onStart: () => dispatchMotionStart(element, { trigger, phase, reduced }),
    onSettle(result) {
      if (result === 'cancelled') outcome = 'cancelled';
      open -= 1;
      if (open === 0)
        dispatchMotionEnd(element, { trigger, phase, reduced, outcome });
    },
  };
}

/** The options of a slot: the object a trigger reads, updated in place, so that a function option is read as it is now. */
function optionsOf(slot: Slot): object {
  return slot.options;
}

/** Gives a slot the options of its value as they are now: the object its trigger reads is updated in place. */
function setOptions(slot: Slot, options: Record<string, unknown>): void {
  for (const key of Object.keys(slot.options)) delete slot.options[key];
  Object.assign(slot.options, options);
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
  if (name === 'presence')
    return presenceBinder === undefined
      ? undefined
      : { presence: presenceBinder };
  const builtIn = builtIns.get(name);
  if (builtIn !== undefined) return { builtIn };
  // A built-in trigger that its module has not registered yet is waited for, not looked up as a defined one.
  if (Object.hasOwn(BUILT_IN_FACTS, name)) return undefined;
  const defined = resolveTrigger(name);
  return defined === undefined ? undefined : { defined };
}

/** The reading of a motion: one per name, read once; an inline spec is read at each use. */
function readingOf(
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

/** The name a motion source is defined under, or undefined for a spec given inline. */
function nameOf(source: MotionSource): string | undefined {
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
function parseOf(name: string, value: unknown): Parsed {
  if (name === 'presence') return parsePresenceOf(value);
  if (typeof value === 'object' && value !== null && 'motion' in value) {
    const { motion, ...options } = value as { motion: MotionSource } & Record<
      string,
      unknown
    >;
    return { motion, exit: undefined, options };
  }
  return { motion: value as MotionSource, exit: undefined, options: {} };
}

/**
 * A presence's value: `{ enter, exit }` with its options, unless it is a motion itself. A motion has a `verb` (a legacy spec), `keyframes`
 * (a spec without a verb) or `spec` (a definition).
 * @param value - The value of the presence.
 * @returns The parsed value.
 */
function parsePresenceOf(value: unknown): Parsed {
  if (
    typeof value === 'object' &&
    value !== null &&
    !('verb' in value || 'keyframes' in value || 'spec' in value)
  ) {
    const { enter, exit, ...options } = value as {
      enter?: MotionSource;
      exit?: MotionSource | 'none';
    } & Record<string, unknown>;
    return { motion: enter, exit, options };
  }
  return { motion: value as MotionSource, exit: undefined, options: {} };
}

/**
 * The comparison key of a trigger's value: its motions by name, or by content for an inline spec, its exit likewise, and its data
 * options by content. A function option is never compared.
 * @param name - The name of the trigger.
 * @param value - Its value.
 * @returns The key.
 */
function keyOf(name: string, value: unknown): string {
  const { motion, exit, options } = parseOf(name, value);
  // A function option is never compared: it is read through the slot when it is used.
  const compared = Object.keys(options)
    .filter(
      (key) => options[key] !== undefined && typeof options[key] !== 'function',
    )
    .sort()
    .map((key) => [key, optionKeyOf(options[key])]);
  return JSON.stringify([
    motion === undefined ? null : motionKeyOf(motion),
    exit === undefined ? null : exit === 'none' ? 'none' : motionKeyOf(exit),
    compared,
  ]);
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
    if (Object.hasOwn(BUILT_IN_FACTS, name))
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
    read.reason === 'invalid'
      ? `it is invalid (${(read.issues ?? []).join('; ')}).`
      : read.reason === 'no-keyframes'
        ? 'it has no keyframes.'
        : read.reason === 'disappear'
          ? 'the verb disappear is not played by the new model.'
          : 'a keyframe holds no property, only an offset or an easing.';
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

/**
 * The timing of a reading for an element now: its timing, its delay, and the time scale of the element. An exit takes the exit spring
 * unless the motion has a timing of its own.
 * @param element - The element.
 * @param reading - The motion.
 * @param contract - The contract the motion plays on.
 * @param exit - Whether the play is an exit.
 * @returns The plan.
 */
export function planOf(
  element: MotionElement,
  reading: MotionReading,
  contract: Contract,
  exit = false,
): TimingPlan {
  return planTiming(reading.frames, {
    contract,
    exit,
    ...(reading.timing !== undefined && { timing: reading.timing }),
    timingBy: reading.timingBy,
    iterations: reading.iterations,
    alternate: reading.alternate,
    delay: reading.delay,
    scale: timeScaleIn(styleOf(element)),
  });
}

/**
 * The claim source of a trigger: its level, its name, its owner, the motion it plays, and its rank when it has one.
 * @param name - The name of the trigger.
 * @param level - Its level in the claims.
 * @param owner - The attachment that owns the claim.
 * @param reading - The motion it plays, when it plays one.
 * @param order - The rank at its level, when the caller owns one.
 * @returns The source.
 */
export function sourceOf(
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

/**
 * The notifications of a trigger's play: the registry calls them, in order, and they dispatch `motion-start` and `motion-end` on the
 * element. No other code dispatches them.
 * @param element - The element the play is on.
 * @param trigger - The name of the trigger.
 * @param phase - `enter` for a play that comes in, `exit` for a return.
 * @param reduced - Whether the play is reduced.
 * @returns The start and the settlement of the play.
 */
function eventsOf(
  element: MotionElement,
  trigger: string,
  phase: MotionPhase,
  reduced: boolean,
): { readonly onStart: () => void; readonly onSettle: SettleListener } {
  return {
    onStart: () => dispatchMotionStart(element, { trigger, phase, reduced }),
    onSettle: (outcome) =>
      dispatchMotionEnd(element, { trigger, phase, reduced, outcome }),
  };
}

/** Binds a trigger defined by the app, on its contract. */
function bindDefined(
  name: string,
  trigger: Trigger,
  runtime: TriggerRuntime,
  options: object,
  owner: object,
  rank: number,
): TriggerBinding {
  switch (trigger.contract) {
    case 'event':
      return bindEvent(name, trigger, runtime, options, owner);
    case 'state':
      return bindState(name, trigger, runtime, options, owner, rank);
    case 'driver':
      return bindDriver(name, trigger, runtime, options, owner);
  }
}

/**
 * An event trigger: each occurrence plays the motion once, at level 8, and releases it at its end. Under a reduced cause it plays the
 * reduced form of the motion, which is `none` by default (the model, §3.3): nothing animates, and its events are sent in the call.
 */
function bindEvent(
  name: string,
  trigger: EventTrigger,
  first: TriggerRuntime,
  options: object,
  owner: object,
): TriggerBinding {
  let current = first;
  let running = false;
  let handle: MotionHandle | null = null;
  const stop = trigger.watch(
    first.element,
    () => {
      const reading = current.motion;
      if (reading === undefined) return;
      const cause = current.reducedCause();
      const parts: PlayPart[] =
        cause === null
          ? [
              {
                frames: reading.frames,
                plan: planOf(current.element, reading, 'event'),
                atEnd: 'release',
              },
            ]
          : reducedPartsOf(
              current.element,
              reading,
              cause,
              'release',
              'enter',
              DEFINED_TRIGGER_FACTS.event.reduced,
            );
      const events = partsEventsOf(
        current.element,
        name,
        'enter',
        cause !== null,
        parts.length,
      );
      let open = parts.length;
      handle = playParts(
        current.claims,
        sourceOf(name, CLAIM_LEVELS.event, owner, reading),
        parts,
        {
          onStart: () => {
            running = true;
            events.onStart?.();
          },
          onSettle: (outcome) => {
            open -= 1;
            if (open === 0) running = false;
            events.onSettle?.(outcome);
          },
        },
      );
    },
    options,
  );
  const dispose = () => {
    stop();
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
        return running;
      },
      detach: dispose,
    },
    update(next) {
      current = next;
    },
    // Released, no play starts again: the one that runs ends as its atEnd says.
    release: stop,
    detach: dispose,
  };
}

/** The level of a state trigger by its name: `hover` and `press` keep their own levels; every other state has the level of the states. */
function stateLevelOf(name: string): number {
  return name === 'hover' || name === 'press'
    ? CLAIM_LEVELS[name]
    : CLAIM_LEVELS.state;
}

/** What a state or a driver shows from its reading: the frames of its claim, the plan of its transition, and the channels that change at once. */
interface Shown {
  readonly frames: readonly StyleKeyframe[];
  readonly plan: TimingPlan;
  readonly atOnce: ReadonlySet<Channel>;
}

/**
 * What a state or a driver shows from its reading under a cause (spec §3.8). Without a cause, its motion as it is. Under one, its reduced
 * form: `fade` animates the opacity on the effects spring and sets the rest at once; `end` and a keyframe set the frame at once; `none`
 * and `start` show nothing under a state, and nothing under a driver.
 * @param element - The element the motion is on.
 * @param reading - The motion the trigger plays.
 * @param cause - Why the motion is reduced now, or null.
 * @param contract - The contract of the trigger: `state` or `driver`.
 * @returns What it shows, or undefined when its reduced form shows nothing.
 */
function showOf(
  element: MotionElement,
  reading: MotionReading,
  cause: ReducedCause | null,
  contract: 'state' | 'driver',
): Shown | undefined {
  if (cause === null)
    return {
      frames: reading.frames,
      plan: planOf(element, reading, contract),
      atOnce: new Set(),
    };
  const form = reading.reduced ?? DEFINED_TRIGGER_FACTS[contract].reduced;
  const { fade, set } = reducedPlan(reading.frames, form, {
    contract,
    phase: 'enter',
    cause,
  });
  if (fade === null && set === null) return undefined;
  return {
    frames: typeof form === 'string' ? reading.frames : [form],
    plan:
      fade === null
        ? planOf(element, reading, contract)
        : planTiming(reading.frames, {
            contract,
            timing: FADE_TIMING,
            delay: reading.delay,
            scale: timeScaleIn(styleOf(element)),
          }),
    atOnce: new Set(set === null ? [] : channelsOf([set])),
  };
}

/** Makes a stop function run once: a subscription to the reduced policy gives its lease back on each call, so a second call does nothing. */
function once(stop: () => void): () => void {
  let done = false;
  return () => {
    if (done) return;
    done = true;
    stop();
  };
}

/**
 * Starts the watch of a trigger. A `set` the trigger makes while it starts runs as it is; when it throws, the error is kept, and it is
 * thrown once the trigger has returned its stop function and the watch is stopped: a binding that does not start leaves no listener.
 * @param watch - The `watch` of the trigger, given the setter that the binder passes it.
 * @param set - The setter of the binder.
 * @returns The function that stops watching.
 */
function startWatch<A extends unknown[]>(
  watch: (set: (...args: A) => void) => () => void,
  set: (...args: A) => void,
): () => void {
  let starting = true;
  let failure: { readonly error: unknown } | undefined;
  const stop = watch((...args) => {
    if (!starting) return set(...args);
    try {
      set(...args);
    } catch (error) {
      failure ??= { error };
    }
  });
  starting = false;
  if (failure === undefined) return stop;
  stop();
  throw failure.error;
}

/**
 * A state trigger: while it is active the motion holds its last keyframe, at its level (spec §3.2). Under a reduced cause it shows its
 * reduced form at once (spec §3.8), and its events are sent in the call all the same. Released while active, it returns to what is under
 * it. While the element is leaving (spec §3.5) it is remembered and claims nothing: the mark of the element is watched, and the state
 * claims once the mark no longer says `exit`. A return it runs is finished at once by the reduced policy until it ends (spec §3.8).
 */
function bindState(
  name: string,
  trigger: StateTrigger,
  first: TriggerRuntime,
  options: object,
  owner: object,
  rank: number,
): TriggerBinding {
  const level = stateLevelOf(name);
  let current = first;
  let active = false;
  let released = false;
  /** What the state shows while it is active: its reading, and its hold, which is none when its reduced form shows nothing. */
  let shown:
    | { readonly reading: MotionReading; readonly hold: HeldClaim | undefined }
    | undefined;
  /** The return the state runs, from the stop of the state to the end of the return. */
  let returning:
    | { readonly reading: MotionReading; readonly handle: MotionHandle }
    | undefined;
  let handle: MotionHandle | null = null;
  /** The watch of the element's phase mark, while a state remembered during an exit waits for the exit to end. */
  let phase: MutationObserver | undefined;
  let stop: () => void = () => undefined;
  const claimOf = (reading: MotionReading): ClaimSource =>
    sourceOf(
      name,
      level,
      owner,
      reading,
      level === CLAIM_LEVELS.state ? rank : undefined,
    );

  /** The lease on the reduced policy: kept while the state is attached and while its return runs. */
  const stopWatchingPolicy = once(
    first.onReducedChange(() => {
      if (current.reducedCause() === null) return;
      // The policy turning reduced finishes at once the transitions of the state's hold, or of its return (spec §3.8).
      const reading = shown?.reading ?? returning?.reading;
      if (reading !== undefined)
        current.claims.settle(channelsOf(reading.frames));
    }),
  );
  /** Whether the element is leaving: a state set now is remembered and claims nothing, until the mark no longer says `exit` (spec §3.5). */
  const leaving = (): boolean => presencePhaseOf(first.element) === 'exit';
  const unwatchPhase = (): void => {
    phase?.disconnect();
    phase = undefined;
  };
  /** Remembers a state set while the element leaves: the mark is watched, and the state claims once it no longer says `exit`, whoever wrote it. */
  const watchPhase = (): void => {
    if (phase !== undefined) return;
    phase = new MutationObserver(() => {
      if (leaving()) return;
      unwatchPhase();
      const reading = current.motion;
      if (reading !== undefined) start(reading);
    });
    phase.observe(first.element, {
      attributes: true,
      attributeFilter: ['data-motion-phase', 'data-motion-presence'],
    });
  };

  /** The state starts: it holds its frame, or, when its reduced form shows nothing, it sends its events in an empty play. */
  const start = (reading: MotionReading): void => {
    unwatchPhase();
    const cause = current.reducedCause();
    const events = eventsOf(current.element, name, 'enter', cause !== null);
    const show = showOf(current.element, reading, cause, 'state');
    if (show === undefined) {
      shown = { reading, hold: undefined };
      handle = current.claims.play(
        claimOf(reading),
        [],
        AT_ONCE_PLAN,
        'release',
        events,
      ).handle;
      return;
    }
    const hold = current.claims.hold(claimOf(reading), show.frames, show.plan, {
      ...events,
      atOnce: show.atOnce,
    });
    shown = { reading, hold };
    handle = hold.handle;
  };
  /** Follows a return from its start to its end: while it runs, the reduced policy finishes it at once (spec §3.8). */
  const followReturn = (reading: MotionReading, ret: MotionHandle): void => {
    const running = { reading, handle: ret };
    returning = running;
    void ret.finished.then(() => {
      if (returning === running) returning = undefined;
      if (released && returning === undefined) stopWatchingPolicy();
    });
  };
  /** The state stops: its hold gives back under the cause now; after an empty start, its events are sent in an empty play. */
  const leave = (): void => {
    if (shown === undefined) return;
    const { reading, hold } = shown;
    shown = undefined;
    const cause = current.reducedCause();
    const events = eventsOf(current.element, name, 'exit', cause !== null);
    if (hold === undefined) {
      handle = current.claims.play(
        claimOf(reading),
        [],
        AT_ONCE_PLAN,
        'release',
        events,
      ).handle;
      return;
    }
    const atOnce =
      cause === null
        ? []
        : (showOf(current.element, reading, cause, 'state')?.atOnce ?? []);
    handle = hold.release({ ...events, atOnce });
    followReturn(reading, handle);
  };
  /** The trigger's setter: the state starts or stops, or, set while the element leaves, it is remembered (spec §3.5). */
  const set = (next: boolean): void => {
    if (released || next === active) return;
    active = next;
    if (!next) {
      unwatchPhase();
      leave();
      return;
    }
    if (leaving()) {
      watchPhase();
      return;
    }
    const reading = current.motion;
    if (reading !== undefined) start(reading);
  };
  /** Stops the state for good: its trigger, its phase watch and its lease are released, and its hold or return is cancelled. */
  const dispose = (): void => {
    released = true;
    stop();
    unwatchPhase();
    stopWatchingPolicy();
    active = false;
    handle?.cancel();
    shown = undefined;
    returning = undefined;
  };

  try {
    stop = once(
      startWatch(
        (guarded) => trigger.watch(first.element, guarded, options),
        set,
      ),
    );
  } catch (error) {
    dispose();
    throw error;
  }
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
    release() {
      released = true;
      stop();
      unwatchPhase();
      if (active) {
        active = false;
        leave();
      }
      if (returning === undefined) stopWatchingPolicy();
    },
    detach: dispose,
  };
}

/** The binding of a driver with no motion to drive: it makes no timeline, starts no watch and holds no lease. */
function inertDriver(name: string): TriggerBinding {
  const nothing = (): void => undefined;
  return {
    binding: {
      trigger: name,
      contract: 'driver',
      handle: null,
      active: true,
      detach: nothing,
    },
    update: nothing,
    release: nothing,
    detach: nothing,
  };
}

/**
 * A driver trigger: its progress seeks the motion, on the timeline the trigger gives or on a paused animation. Under a reduced cause it
 * animates nothing: its reduced form shows at once, and the driver starts again at the progress it has when the policy turns back (spec
 * §3.8). A driver with no motion drives nothing, so it makes no timeline and starts no watch.
 */
function bindDriver(
  name: string,
  trigger: DriverTrigger,
  first: TriggerRuntime,
  options: object,
  owner: object,
): TriggerBinding {
  const reading = first.motion;
  if (reading === undefined) return inertDriver(name);
  const timeline = trigger.timeline?.(first.element, options) ?? null;
  const range =
    timeline === null ? undefined : trigger.range?.(first.element, options);
  let progress = 0;
  let driven: DrivenClaim | undefined;
  let reduced: HeldClaim | undefined;
  let stop: () => void = () => undefined;
  /** Shows the motion as the cause now says: driven at the progress it has, or its reduced form, held at once. */
  const sync = (): void => {
    const cause = first.reducedCause();
    if (cause === null) {
      reduced?.handle.cancel();
      reduced = undefined;
      if (driven === undefined) {
        driven = first.claims.drive(
          sourceOf(name, CLAIM_LEVELS.driver, owner, reading),
          reading.frames,
          timeline,
          range,
        );
        driven.seek(progress);
      }
      return;
    }
    driven?.stop();
    driven = undefined;
    const shown =
      reduced === undefined
        ? showOf(first.element, reading, cause, 'driver')
        : undefined;
    if (shown !== undefined)
      reduced = first.claims.hold(
        sourceOf(name, CLAIM_LEVELS.driver, owner, reading),
        shown.frames,
        shown.plan,
        { atOnce: shown.atOnce },
      );
  };
  const stopWatchingPolicy = once(first.onReducedChange(sync));
  const dispose = (): void => {
    stop();
    stopWatchingPolicy();
    driven?.stop();
    driven = undefined;
    reduced?.handle.cancel();
    reduced = undefined;
  };
  try {
    stop = once(
      startWatch(
        (guarded) => trigger.watch(first.element, guarded, options),
        (next: number) => {
          progress = next;
          driven?.seek(next);
        },
      ),
    );
    sync();
  } catch (error) {
    dispose();
    throw error;
  }
  return {
    binding: {
      trigger: name,
      contract: 'driver',
      handle: null,
      active: true,
      detach: dispose,
    },
    update() {},
    release: dispose,
    detach: dispose,
  };
}

/** Calls each waiting slot again: a trigger, a motion or a built-in binder was defined. */
function retryWaiting(): void {
  for (const slot of [...waiting]) slot.attempt();
}

onTriggerDefined(retryWaiting);
onMotionDefined(retryWaiting);
