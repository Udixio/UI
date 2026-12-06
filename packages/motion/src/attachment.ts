// The engine's part of the attachments (spec §3.2 to §3.4): the trigger of each name an attachment gives, the comparison that
// `update` makes, the names an element holds, and the runtime a trigger reads. The facade in `attach.ts` is its only caller: it binds
// an attachment in the call that makes it.
import { claimsOf, expectAxes } from './claims.js';
import { timesAxesApart } from './axis-split-request.js';
import type { MotionElement, MotionHandle } from './contract.js';
import {
  onMotionDefined,
  type MotionReading,
  type MotionSource,
} from './define-motion.js';
import { reducedCauseOf } from './manual-play.js';
import { playManualOnTarget, releaseCut } from './target.js';
import { readMotion, type UnreadMotion } from './read-motion.js';
import { isMotionDevelopment } from './development.js';
import { elementLabel, motionBox } from './box.js';
import { cancelledHandle, deferredHandle } from './compose.js';
import { bindings } from './kind-bindings.js';
import { holdAbsent, type InertHold } from './presence-state.js';
import { reportNoBox, reportReserved } from './ignored-report.js';
import { reportTriggerFailure } from './trigger-failure.js';
import { channelsOf } from './keyframes.js';
import {
  isReservedTriggerName,
  onTriggerDefined,
  resolveTrigger,
  type DriverTrigger,
  type StateTrigger,
  type Trigger,
} from './trigger.js';
import { BUILT_IN_TRIGGERS, builtInFactsOf } from './built-in-triggers.js';
import { keyOf, nameOf, parseOf } from './trigger-value.js';
import type {
  Attached,
  Attachment,
  AttachmentRecord,
  Binding,
  BoundAttachment,
  ManualPlayOptions,
  PresenceRuntime,
  Target,
  TriggerBinding,
  TriggerReplay,
  TriggerRuntime,
} from './attach.js';
import { bindDefined } from './binders/defined.js';
import { bindInView } from './binders/in-view.js';
import { bindLayout } from './binders/layout.js';
import { bindChange } from './binders/change.js';
import { syncAppStates, type AppStatesBinding } from './binders/app-states.js';
import {
  reportUnread,
  reportOnce,
  onReducedChange,
  type BuiltInBinder,
} from './binders/shared.js';

/** The built-in states and drivers other than the presence, by name, as the modules that hold them register them. */
const builtIns = new Map<string, StateTrigger | DriverTrigger>();

/** The binders of the built-in triggers that the engine binds itself, by name: the presence, and the engine's own triggers. */
const binders = new Map<string, BuiltInBinder>();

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
 * The attachments bound on an element, in the order they were bound. Nothing is listed for an attachment whose box is marked none.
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
/** The built-in triggers that failed to start on each element, with the attachment whose trigger failed: they take no kind (spec §4.1). */
const failures = new WeakMap<Element, Map<string, object>>();

/** The failures of an element: the built-in triggers that failed to start on it, with their attachments. */
function failuresOf(element: Element): Map<string, object> {
  const failed = failures.get(element) ?? new Map<string, object>();
  failures.set(element, failed);
  return failed;
}

/** The readings of the motions defined by name: one reading, so one frames array, per motion. */
const namedReadings = new Map<string, MotionReading | UnreadMotion>();

/** The slots waiting for a trigger, a motion or a built-in binder to be defined. */
const waiting = new Set<Slot>();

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
  reading: MotionReading | undefined;
  /** A presence's exit as it is read: a reading, or 'none'; undefined for the entry played backwards. */
  exitReading: MotionReading | 'none' | undefined;
  /** Whether the trigger waited for a motion or a definition: an element it binds then is content painted before it was attached. */
  waited: boolean;
  /** Whether an update added the trigger after the attachment was made: a presence it binds then plays no entry. */
  readonly late: boolean;
  /** The options the binding this slot replaces read last, when an update re-attached it: undefined for a first binding (`TriggerRuntime.previous`). */
  readonly seen: Record<string, unknown> | undefined;
  /** The `setPresent` call that waits for the presence to bind: it resolves with the result of the call that applies. */
  arrival: ((result: 'finished' | 'cancelled') => void) | undefined;
  bound:
    { readonly trigger: TriggerBinding; readonly binding: Binding } | undefined;
  /** Whether the engine's binder binds the trigger: it then reads the presence runtime too (see `runtimeFor`). */
  binder: boolean;
  /** Whether the trigger failed to start: it is not bound, it holds no name and no kind, and it is not tried again until its value changes or it is given again after its removal (spec §4.1). */
  failed: boolean;
  /** Binds the trigger when it can, as a definition it waits for lands: a failure is reported, and the other slots still bind. */
  readonly attempt: () => void;
}

/** What a trigger name resolves to: a binder of the engine, a built-in state or driver, or a trigger the app defined. */
type Definition =
  | { readonly builtIn: StateTrigger | DriverTrigger }
  | { readonly binder: BuiltInBinder }
  | { readonly defined: Trigger };

/** The readings of a slot's motion and of its exit, once both are defined and have something to play. */
interface Sources {
  readonly reading: MotionReading | undefined;
  readonly exit: MotionReading | 'none' | undefined;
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
  builtIns.set(name, trigger);
  retryWaiting();
}

/**
 * Registers the binder of a built-in trigger that the engine binds itself, such as the presence. The binder is given the runtime of the
 * presence, which carries what the presence reads (`present`, `enterOnAttach`). An attachment that names the trigger binds once it is
 * registered, and the attachments waiting for it bind now.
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
  binders.set(name, binder);
  retryWaiting();
}

/** The listeners told each time a built-in trigger binds on an attachment: the element, and the attachment that owns the trigger. */
const builtInBoundListeners = new Set<
  (element: MotionElement, owner: Attachment) => void
>();
const builtInReleasedListeners = new Set<
  (element: MotionElement, owner: Attachment) => void
>();

/**
 * Calls `listener` each time a built-in trigger binds on an attachment: a binder that lands after the attachment was made takes its kind
 * then, and a trigger whose binder is not registered takes none (spec §5.1).
 * @param listener - Told the element and the attachment.
 */
export function onBuiltInBound(
  listener: (element: MotionElement, owner: Attachment) => void,
): void {
  builtInBoundListeners.add(listener);
}

/**
 * Calls `listener` each time a built-in trigger of an attachment stops being taken on the element: it was detached, released or failed,
 * bound or still waiting. The kind it took is given back then (spec §5.1).
 * @param listener - Told the element and the attachment.
 */
export function onBuiltInReleased(
  listener: (element: MotionElement, owner: Attachment) => void,
): void {
  builtInReleasedListeners.add(listener);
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
 * Whether a built-in trigger has its binder registered: a binder of the engine, or a state or a driver of its entry. A trigger whose binder
 * is not registered yet takes no legacy kind, and binds nothing (spec §5.1).
 * @param name - The built-in trigger.
 * @returns Whether the trigger can be bound now.
 */
export function hasBuiltInDefinition(name: string): boolean {
  return binders.has(name) || builtIns.has(name);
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
  /** The hold of the element while its absent presence waits for its motion: see `syncHold`. */
  let absent: InertHold | undefined;
  let apps: AppStatesBinding | undefined; // The app states, kept in step with `states` and `state` by each update.
  let appStates = 0; // The number of names of `states`: a defined state ranks above every one of them.
  /** The target of the element as the last `update` gave it: every trigger reads it as it is now. */
  let target: Readonly<Target> = {};

  /** Frees the name the attachment holds on the element, once its trigger is gone. */
  function freeName(name: string): void {
    const held = holders.get(element);
    if (held?.get(name) === owner) held.delete(name);
  }

  /** Forgets the failure of a name, once its slot is replaced or removed: a slot given again is tried again (spec §4.1). */
  function forgetFailed(name: string): void {
    const failed = failures.get(element);
    if (failed?.get(name) === owner) failed.delete(name);
  }

  /** Makes a slot wait for the motion, the definition or the name it needs: it binds once they are all here. */
  function waitFor(slot: Slot): void {
    slot.waited = true;
    waiting.add(slot);
  }

  /**
   * Holds the element while its presence is absent and waits for its motion: its phase is `exit` and it is `inert`, as an exit leaves
   * them, so that `present: false` never shows the element. The hold is made when the presence waits, and released once it does not:
   * the presence binds and takes the element over, the element is shown, the presence is removed, or nothing is left to wait for
   * (spec §3.7).
   */
  function syncHold(): void {
    const presence = slots.get('presence');
    if (
      !presentWanted &&
      presence !== undefined &&
      presence.bound === undefined &&
      waiting.has(presence)
    ) {
      if (absent === undefined)
        absent = holdAbsent(
          element,
          presence.options.restoreFocus as
            Element | (() => Element | null | undefined) | undefined,
          development,
        );
      return;
    }
    absent?.release();
    absent = undefined;
  }

  /** Binds a slot if its trigger, its motions and its name are all here; otherwise it waits, or is reported and not bound. */
  function attempt(slot: Slot): void {
    if (detached || slot.failed) return;
    if (slot.bound !== undefined) return reviseBound(slot);
    // The slot waits only while this attempt finds something to wait for: `waitFor` puts it back, and every other outcome leaves it out.
    waiting.delete(slot);
    const definition = definitionOf(slot.name);
    if (definition === undefined) {
      // A reserved name is reported and not waited for: no trigger can be defined under it.
      if (
        builtInFactsOf(slot.name) === undefined &&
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
    const kind = builtInFactsOf(slot.name)?.kind;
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
    slot.reading = read.reading;
    slot.exitReading = read.exit;
    let trigger: TriggerBinding;
    try {
      if ('binder' in definition) {
        // The trigger that holds an absent element (the presence) takes it over: the hold gives way here, and the trigger holds it as an exit does.
        if (builtInFactsOf(slot.name)?.holdsAbsent) {
          absent?.release();
          absent = undefined;
        }
        slot.binder = true;
        trigger = definition.binder(runtimeFor(slot));
      } else
        trigger = bindDefined(
          slot.name,
          'builtIn' in definition ? definition.builtIn : definition.defined,
          runtimeOf(slot),
          optionsOf(slot),
          owner,
        );
    } catch (error) {
      // A trigger whose binder or watch throws as it starts is not bound: it holds no name and no kind, and it is not tried again until its
      // value changes or it is given again after its removal (spec §4.1).
      failSlot(slot, error);
      return;
    }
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
    // The started trigger is recorded before the engine's listeners are told of it: a listener that throws releases it, below.
    slot.bound = { trigger, binding };
    // A driver that binds nothing (inactive: an unattached loop) holds no name and takes no kind, so that another attachment can bind it.
    if (trigger.binding.contract !== 'driver' || trigger.binding.active) {
      // The name is held once its trigger is bound: a binder that throws leaves it free for the next attachment.
      holdersOf(element).set(slot.name, owner);
      if (builtInFactsOf(slot.name) !== undefined) {
        try {
          for (const listener of builtInBoundListeners)
            listener(element, owner);
        } catch (error) {
          // A listener that throws leaves the trigger unbound, as a binder does: it is stopped, and its name and its kind are given back.
          // Its failure is reported once, and the other slots still bind (spec §4.1).
          failSlot(slot, error);
          return;
        }
      }
    }
    // A `setPresent` call made while the presence waited applies now: its promise resolves with the result of that call.
    const arrival = slot.arrival;
    slot.arrival = undefined;
    if (arrival !== undefined)
      void presentBound(slot, presentWanted)?.then(arrival);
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
      expectAxes(
        element,
        channelsOf(read.frames),
        timesAxesApart(read.timingBy),
      );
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
      expectAxes(
        element,
        channelsOf(read.frames),
        timesAxesApart(read.timingBy),
      );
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

  /**
   * Runs an action of a bound slot's trigger. A failure is reported, once per element and trigger, and does not reach the caller: an
   * attachment throws nothing for what a trigger does (spec §4.1).
   */
  function runContained(slot: Slot, action: () => void): void {
    try {
      action();
    } catch (error) {
      reportTriggerFailure(element, slot.name, error, development);
    }
  }

  /**
   * The `setPresent` call of a bound presence. A failure is reported, and the call resolves as cancelled: the transition did not end.
   */
  function presentBound(
    slot: Slot,
    present: boolean,
  ): Promise<'finished' | 'cancelled'> | undefined {
    const bound = slot.bound;
    if (bound === undefined) return undefined;
    try {
      return bound.trigger.setPresent?.(present);
    } catch (error) {
      reportTriggerFailure(element, slot.name, error, development);
      return Promise.resolve('cancelled');
    }
  }

  /** Gives the trigger of a bound slot its runtime again. */
  function refresh(slot: Slot): void {
    const bound = slot.bound;
    if (bound === undefined) return;
    runContained(slot, () => bound.trigger.update(runtimeFor(slot)));
  }

  /** The runtime a trigger of a slot reads now. */
  function runtimeOf(slot: Slot): TriggerRuntime {
    const { seen } = slot;
    return {
      name: slot.name,
      element,
      box,
      owner,
      motion: slot.reading,
      exit: slot.exitReading,
      option: <T>(key: string) => slot.options[key] as T | undefined,
      previous:
        seen === undefined
          ? undefined
          : { option: <T>(key: string) => seen[key] as T | undefined },
      claims,
      get target() {
        return target;
      },
      get rank() {
        return (ranks.get(slot.name) ?? 0) + appStates;
      },
      reducedCause: () => reducedCauseOf(element),
      onReducedChange,
      development,
    };
  }

  /** The runtime a slot's trigger reads: a binder of the engine reads the presence runtime, which carries what the presence reads; every other trigger the common one. */
  function runtimeFor(slot: Slot): TriggerRuntime {
    return slot.binder ? presenceRuntimeOf(slot) : runtimeOf(slot);
  }

  /** The runtime of the presence: the common one, and the attachment's presence, which is read as it is when it is used. */
  function presenceRuntimeOf(slot: Slot): PresenceRuntime {
    return {
      ...runtimeOf(slot),
      present: () => presentWanted,
      enterOnAttach:
        !slot.waited && !slot.late && slot.options.enterOnAttach !== false,
    };
  }

  /** Ends a `setPresent` call that waits for its presence to bind: it resolves as cancelled, since the presence never binds it. */
  function settleArrival(slot: Slot): void {
    const arrival = slot.arrival;
    slot.arrival = undefined;
    arrival?.('cancelled');
  }

  /** Tells the released listeners that a built-in trigger of the attachment no longer holds its name or takes its kind: the kind is given back. */
  function releasedBuiltIn(slot: Slot): void {
    if (builtInFactsOf(slot.name) === undefined) return;
    for (const listener of builtInReleasedListeners) listener(element, owner);
  }

  /** Stops a slot's trigger at once: its claims end, its name is freed, and the kind it takes is given back, bound or still waiting. */
  function detachSlot(slot: Slot): void {
    settleArrival(slot);
    waiting.delete(slot);
    const bound = slot.bound;
    if (bound !== undefined) {
      slot.bound = undefined;
      runContained(slot, () => bound.trigger.detach());
      freeName(slot.name);
    }
    releasedBuiltIn(slot);
  }

  /**
   * Fails a slot whose trigger did not start, or whose listener or late revision threw: it is stopped, and it keeps no name, no listener
   * and no kind until its value changes or it is given again (spec §4.1). The failure is recorded before the release is told, so that the
   * kind is not taken again, and it is reported once.
   */
  function failSlot(slot: Slot, error: unknown): void {
    slot.failed = true;
    failuresOf(element).set(slot.name, owner);
    reportTriggerFailure(element, slot.name, error, development);
    detachSlot(slot);
  }

  /** Releases a slot's trigger: its claims go back with their return, which `detach` cancels if it is still running. */
  function releaseSlot(slot: Slot): void {
    settleArrival(slot);
    waiting.delete(slot);
    const bound = slot.bound;
    if (bound === undefined) return;
    slot.bound = undefined;
    freeName(slot.name);
    releasedBuiltIn(slot);
    runContained(slot, () => bound.trigger.release());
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
    seen: Record<string, unknown> | undefined,
  ): Slot {
    const slot: Slot = {
      name,
      key,
      motion,
      exit,
      options,
      seen,
      reading: undefined,
      exitReading: undefined,
      waited: false,
      late: !attaching,
      arrival: undefined,
      bound: undefined,
      binder: false,
      failed: false,
      attempt: () => {
        try {
          attempt(slot);
        } catch (error) {
          // A slot whose attempt fails when its definition lands, for a reason that is not a trigger's (its motion cannot be read), is
          // contained here, so that the other waiting slots are still retried: the failure is reported as its trigger's. A trigger bound
          // before it is released, since a failed trigger holds no name, no listener and no kind (spec §4.1).
          failSlot(slot, error);
        }
        syncHold();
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
    target = targetOf(what);
    appStates = Object.keys(what.states ?? {}).length;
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
      forgetFailed(name);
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
      if (
        slot?.bound !== undefined &&
        builtInFactsOf(name)?.keepsBinding === true
      ) {
        // The presence keeps its phase, its hold and its claims: its new motion is read in place.
        slot.key = key;
        slot.motion = motion;
        slot.exit = exit;
        setOptions(slot, options);
        attempt(slot);
        continue;
      }
      let seen: Record<string, unknown> | undefined;
      if (slot !== undefined) {
        // What the replaced binding read last: a slot that never bound passes on what its predecessor read.
        seen = slot.bound === undefined ? slot.seen : { ...slot.options };
        slots.delete(name);
        forgetFailed(name);
        releaseSlot(slot);
      }
      const created = slotOf(name, key, motion, exit, options, seen);
      slots.set(name, created);
      attempt(created);
    }
    // A bound presence is told of a change of presence once its new description is in place; one that waits takes the value when it binds.
    if (presentWanted !== presentBefore) {
      const presence = slots.get('presence');
      if (presence !== undefined) void presentBound(presence, presentWanted);
    }
    apps = syncAppStates(apps, what, {
      element,
      box,
      owner,
      claims,
      development,
      read: readingOf,
      get target() {
        return target;
      },
      returning,
    });
    syncHold();
  }

  /** Shows or hides the element through the presence trigger: resolves when its entry or its exit has ended, and never rejects. */
  function setPresent(present: boolean): Promise<'finished' | 'cancelled'> {
    presentWanted = present;
    syncHold();
    const presence = slots.get('presence');
    if (presence === undefined) return Promise.resolve('finished');
    if (presence.bound !== undefined)
      return presentBound(presence, present) ?? Promise.resolve('finished');
    // A presence whose motion has not landed takes the call when it binds; the call it supersedes is cancelled.
    if (!waiting.has(presence)) return Promise.resolve('finished');
    settleArrival(presence);
    return new Promise<'finished' | 'cancelled'>((resolve) => {
      presence.arrival = resolve;
    });
  }

  /** Detaches every trigger, every claim of the attachment with them, and what it kept: the returns still running are cancelled too. */
  function detach(): void {
    if (detached) return;
    detached = true;
    absent?.release();
    absent = undefined;
    for (const waiting of [...waits]) waiting.handle.cancel();
    for (const slot of slots.values()) {
      forgetFailed(slot.name);
      detachSlot(slot);
    }
    slots.clear();
    apps?.detach();
    for (const handle of returning) handle.cancel();
    returning.clear();
    claims.forget(owner);
    releaseCut(element, owner);
    unlistView(element, view);
  }

  /**
   * The manual play of a reading: an event of level 8 on the element, or on the pieces of its text when the attachment splits it.
   * @param reading - The motion, read.
   * @param atEnd - How the play ends.
   * @returns The handle of the play.
   */
  function playReading(
    reading: MotionReading,
    atEnd: 'release' | 'keep',
  ): MotionHandle {
    return playManualOnTarget(
      {
        name: 'manual',
        element,
        claims,
        owner,
        get target() {
          return target;
        },
        reducedCause: () => reducedCauseOf(element),
        development,
      },
      reading,
      atEnd,
    );
  }

  /**
   * Plays a motion now, as an event of level 8 on the claims of the box: the manual play. A name not defined yet waits for it. A trigger
   * given by its name replays its motion, when it replays.
   */
  function play(
    what: MotionSource | TriggerReplay,
    options: ManualPlayOptions = {},
  ): MotionHandle {
    if (detached) return cancelledHandle();
    if (isTriggerReplay(what)) return replayTrigger(what.trigger);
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
   * Replays the motion of the trigger of this name, when it bound one that replays (`TriggerBinding.replay`). A trigger still waiting for
   * a motion that is not defined yet is reported as such: the play waits for nothing, and is cancelled. Any other name gives a cancelled
   * handle too, and development reports it once on the element.
   */
  function replayTrigger(name: string): MotionHandle {
    const slot = slots.get(name);
    const trigger = slot?.bound?.trigger;
    if (trigger?.replay !== undefined) {
      try {
        return trigger.replay();
      } catch (error) {
        reportTriggerFailure(element, name, error, development);
        return cancelledHandle();
      }
    }
    const awaitsMotion =
      slot !== undefined &&
      waiting.has(slot) &&
      slot.motion !== undefined &&
      readingOf(slot.motion) === undefined;
    reportOnce(
      element,
      development,
      `replay:${name}`,
      awaitsMotion
        ? `[@udixio/motion] play({ trigger: "${name}" }) plays nothing: its motion is not defined yet.`
        : `[@udixio/motion] play({ trigger: "${name}" }) plays nothing: this attachment holds no "${name}" trigger that replays.`,
    );
    return cancelledHandle();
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

  const bound: BoundAttachment = {
    update,
    setPresent,
    binding: (trigger) =>
      slots.get(trigger)?.bound?.binding ?? apps?.binding(trigger),
    play,
    detach,
  };
  const view: AttachedView = {
    get triggers() {
      return [...slots.values()]
        .filter((slot) => !slot.failed)
        .map((slot) => slot.name)
        .sort((a, b) => (ranks.get(a) ?? 0) - (ranks.get(b) ?? 0));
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

/**
 * The motion a report names: the first motion the triggers of an attachment give, by its name, or "a motion spec" for one given inline.
 * @param description - What the attachment was given.
 * @returns The name the report gives the motion.
 */
function motionLabelOf(description: Attached): string {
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
  const binder = binders.get(name);
  if (binder !== undefined) return { binder };
  const builtIn = builtIns.get(name);
  if (builtIn !== undefined) return { builtIn };
  // A built-in trigger that its module has not registered yet is waited for, not looked up as a defined one.
  if (builtInFactsOf(name) !== undefined) return undefined;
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
function targetOf(what: Attached): Readonly<Target> {
  return { stagger: what.stagger, split: what.split, shared: what.shared };
}

/** The entries of a description: each built-in trigger by its key, and each defined trigger under `triggers`. */
function entriesOf(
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
function isTriggerReplay(
  what: MotionSource | TriggerReplay,
): what is TriggerReplay {
  return typeof what === 'object' && what !== null && 'trigger' in what;
}

/** Calls each waiting slot again: a trigger, a motion or a built-in binder was defined. */
function retryWaiting(): void {
  for (const slot of [...waiting]) slot.attempt();
}

// The built-in binder of `change`: a play of the motion each time the value it watches changes. The presence is registered by the facade.
registerBuiltInBinder('change', bindChange);

onTriggerDefined(retryWaiting);
onMotionDefined(retryWaiting);

// The in-view trigger is the engine's own binder (spec §3.6): an attachment that names it binds once it is registered.
registerBuiltInBinder('in-view', bindInView);
// The layout trigger is the engine's own binder too (spec §3.9): the layout engine it follows is loaded on first use.
registerBuiltInBinder('layout', bindLayout);
