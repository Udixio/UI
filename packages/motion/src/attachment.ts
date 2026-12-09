// The engine's part of the attachments (spec §3.2 to §3.4): the trigger of each name an attachment gives, the comparison that
// `update` makes, the names an element holds, and the runtime a trigger reads. The facade in `attach.ts` is its only caller: it binds
// an attachment in the call that makes it.
import { claimsOf, expectAxes } from './claims.js';
import { timesAxesApart } from './axis-split-request.js';
import {
  isMotionHandle,
  type MotionElement,
  type MotionHandle,
} from './contract.js';
import type { MotionReading, MotionSource } from './define-motion.js';
import { onMotionDefined, onMotionDefinedFirst } from './definition-store.js';
import { reducedCauseOf } from './manual-play.js';
import { playManualOnTarget, releaseCut } from './target.js';
import { isMotionDevelopment } from './development.js';
import { boxFor, elementLabel, hasNoBox } from './box.js';
import { cancelledHandle, deferredHandle } from './compose.js';
import { bindings } from './kind-bindings.js';
import { holdAbsent, type InertHold } from './presence-state.js';
import { reportNoBox, reportReserved } from './ignored-report.js';
import { reportTriggerFailure } from './trigger-failure.js';
import {
  containCall,
  failTrigger,
  forgetFailure,
} from './attachment-failures.js';
import {
  entriesOf,
  isTriggerReplay,
  motionLabelOf,
  readingOf,
  targetOf,
} from './attachment-description.js';
import { addBinder, addBuiltIn, definitionOf } from './trigger-definitions.js';
import { channelsOf } from './keyframes.js';
import {
  isReservedTriggerName,
  onTriggerDefinedFirst,
  resolveTrigger,
  type DriverTrigger,
  type StateTrigger,
} from './trigger.js';
import { builtInFactsOf } from './built-in-triggers.js';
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
import { syncAppStates, type AppStatesBinding } from './binders/app-states.js';
import {
  reportUnread,
  reportOnce,
  onReducedChange,
  type BuiltInBinder,
} from './binders/shared.js';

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
/** The slots waiting for a trigger, a motion or a built-in binder to be defined. */
const waiting = new Set<Slot>();
/** Whether `retryWaiting` is subscribed to the definitions: `addWaiting` subscribes it at the first wait. */
let subscribed = false;

/**
 * Makes a slot wait: the only place that adds to `waiting`. The first wait subscribes `retryWaiting` to the definitions of triggers and of
 * motions, first among their listeners, so that a listener of the public lists finds the waiting attachments bound. A definition made
 * before this call is read by the slot itself, in the same synchronous call, so no definition falls between the two.
 * @param slot - The slot that waits.
 */
function addWaiting(slot: Slot): void {
  if (!subscribed) {
    subscribed = true;
    onTriggerDefinedFirst(retryWaiting);
    onMotionDefinedFirst(retryWaiting);
  }
  waiting.add(slot);
}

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
  /** Whether the trigger was added after the attachment was made, or moved to another box (`moveBox`): a presence it binds then plays no entry. */
  late: boolean;
  /** The options the binding this slot replaces read last, when an update re-attached it: undefined for a first binding (`TriggerRuntime.previous`). */
  readonly seen: Record<string, unknown> | undefined;
  /** The `setPresent` call that waits for the presence to bind: it resolves with the result of the call that applies. */
  arrival: ((result: 'finished' | 'cancelled') => void) | undefined;
  /** The trigger the slot was last bound with: its binding reads it, and still does once the trigger is detached. */
  last: TriggerBinding | undefined;
  /** The binding of the slot: one object for the slot, which a move to another box keeps (`bindingOf`). */
  binding: Binding | undefined;
  bound:
    { readonly trigger: TriggerBinding; readonly binding: Binding } | undefined;
  /** Whether the engine's binder binds the trigger: it then reads the presence runtime too (see `runtimeFor`). */
  binder: boolean;
  /** Whether the trigger failed to start: it is not bound, it holds no name and no kind, and it is not tried again until its value changes or it is given again after its removal (spec §4.1). */
  failed: boolean;
  /** Binds the trigger when it can, as a definition it waits for lands: a failure is reported, and the other slots still bind. */
  readonly attempt: () => void;
}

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
 * Binds an attachment: the trigger of each name it gives, now, or when the definition it waits for lands. A trigger whose name an
 * attachment of the element already holds is not bound, and is reported once in development.
 * @param record - The element, the attachment that owns its claims, what it was given, and its options.
 * @returns The bound attachment, which the facade forwards its calls to.
 */
export function bindAttachment(record: AttachmentRecord): BoundAttachment {
  const { element, owner } = record;
  const development = record.options.development ?? isMotionDevelopment();
  let box = boxFor(element, record.options.boxless, development);
  // A box marked none has no box to give (its surface is elsewhere): nothing attaches to it, and development says so once.
  if (box.getAttribute('data-motion-box') === 'none') {
    if (development)
      reportNoBox(box, motionLabelOf(record.description), elementLabel(box));
    return inertAttachment();
  }
  // The box the triggers are bound on. A host declared with no box has it followed (`followBox`), so it can change.
  let claims = claimsOf(box);
  /** Whether the attachment has a box to act on: false while the box it follows is marked none. */
  let live = true;
  /** The description last given: a move to another box binds it again. */
  let description: Attached = record.description;
  let boxWatcher: MutationObserver | undefined;
  const slots = new Map<string, Slot>();
  /** The rank of each name, given at its first sight: the key order of the triggers, which `update` keeps. */
  const ranks = new Map<string, number>();
  /** The handles of the returns of the triggers that `update` released: `detach` cancels the ones still running. */
  const returning = new Set<MotionHandle>();
  /** The plays waiting for a name to be defined, by name: a play asked again for the name replaces the one waiting (F-5). */
  const waits = new Map<unknown, ReturnType<typeof deferredHandle>>();
  /** Whether the attachment is present, as its presence trigger is told: a trigger bound later reads it too. */
  let presentWanted = record.description.present ?? true;
  /** Whether the presence owes its exit: it was set absent after it was shown, and no bind has paid that exit yet (`exitOnBind`). */
  let leftShown = false;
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

  /**
   * Changes the presence of the attachment. Set absent after it was shown, a presence that waits for its motion leaves with its exit once
   * the motion lands (`exitOnBind`); set present, it is shown again and the next absence is a new one.
   * @param next - Whether the attachment is present from now on.
   */
  function changePresent(next: boolean): void {
    if (next === presentWanted) return;
    leftShown = !next;
    presentWanted = next;
  }

  /** Makes a slot wait for the motion, the definition or the name it needs: it binds once they are all here. */
  function waitFor(slot: Slot): void {
    slot.waited = true;
    addWaiting(slot);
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

  /**
   * The binding of a slot: made at its first bind, and the same object once its trigger moves to another box. It reads the trigger the slot
   * is bound with, or the one it was bound with last, so that a binding held past a detach reads what it read.
   */
  function bindingOf(slot: Slot): Binding {
    if (slot.binding !== undefined) return slot.binding;
    function read<T>(pick: (inner: Binding) => T, unbound: T): T {
      const trigger = slot.bound?.trigger ?? slot.last;
      return trigger === undefined ? unbound : pick(trigger.binding);
    }
    const binding: Binding = {
      trigger: slot.name,
      get contract() {
        return read((inner) => inner.contract, 'event');
      },
      get handle() {
        return read((inner) => inner.handle, null);
      },
      get active() {
        return read((inner) => inner.active, false);
      },
      detach() {
        // A binding its trigger has left, released or attached again, touches nothing of the trigger that replaced it.
        if (slot.bound?.binding !== binding) return;
        if (slots.get(slot.name) === slot) slots.delete(slot.name);
        detachSlot(slot);
      },
    };
    slot.binding = binding;
    return binding;
  }

  /** Binds a slot if its trigger, its motions and its name are all here; otherwise it waits, or is reported and not bound. */
  function attempt(slot: Slot): void {
    if (detached || slot.failed || !live) return;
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
    // A kind a component reserves on the box the triggers act on refuses the trigger that animates it, with today's report (spec §3.3).
    const kind = builtInFactsOf(slot.name)?.kind;
    const reservedBy =
      kind === undefined ? undefined : bindings.get(box)?.get(kind)?.owner;
    if (kind !== undefined && reservedBy !== undefined) {
      if (development) reportReserved(box, slot.name, reservedBy, kind);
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
    // The started trigger is recorded before its kind is refreshed: a refresh that throws releases it, below.
    slot.last = trigger;
    slot.bound = { trigger, binding: bindingOf(slot) };
    // The bind pays the exit a presence owed while it waited (`exitOnBind`): a later bind of the same slot owes none.
    if (slot.name === 'presence') leftShown = false;
    // A driver that binds nothing (inactive: an unattached loop) holds no name and takes no kind, so that another attachment can bind it.
    if (trigger.binding.contract !== 'driver' || trigger.binding.active) {
      // The name is held once its trigger is bound: a binder that throws leaves it free for the next attachment.
      holdersOf(element).set(slot.name, owner);
      if (builtInFactsOf(slot.name) !== undefined) {
        try {
          record.refreshKinds();
        } catch (error) {
          // A refresh that throws leaves the trigger unbound, as a binder does: it is stopped, and its name and its kind are given back.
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
      addWaiting(slot);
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
    containCall(element, slot.name, development, action, () => undefined);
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
    return containCall<Promise<'finished' | 'cancelled'> | undefined>(
      element,
      slot.name,
      development,
      () => bound.trigger.setPresent?.(present),
      () => Promise.resolve('cancelled'),
    );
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
      shownByHand: () => {
        changePresent(true);
        syncHold();
      },
      enterOnAttach:
        !slot.waited && !slot.late && slot.options.enterOnAttach !== false,
      exitOnBind: slot.waited && !slot.late && leftShown,
    };
  }

  /** Ends a `setPresent` call that waits for its presence to bind: it resolves as cancelled, since the presence never binds it. */
  function settleArrival(slot: Slot): void {
    const arrival = slot.arrival;
    slot.arrival = undefined;
    arrival?.('cancelled');
  }

  /** Refreshes the kinds of the attachment once a built-in trigger of it no longer holds its name or takes its kind: the kind is given back. */
  function releasedBuiltIn(slot: Slot): void {
    if (builtInFactsOf(slot.name) === undefined) return;
    record.refreshKinds();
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
   * Fails a slot whose binder threw as it started, whose record's kind refresh threw once it was bound, or whose attempt threw when its
   * definition landed: it is stopped, and it keeps no name and no kind until its value changes or it is given again (spec §4.1). The
   * failure is recorded before the release is told, so that the kind is not taken again, and it is reported once.
   */
  function failSlot(slot: Slot, error: unknown): void {
    slot.failed = true;
    failTrigger(element, slot.name, owner, error, development);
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
    if (handle === null || !isMotionHandle(handle)) return;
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
      last: undefined,
      binding: undefined,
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
    description = what;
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
    changePresent(what.present ?? presentWanted);
    for (const [name, slot] of slots) {
      if (names.has(name)) continue;
      slots.delete(name);
      forgetFailure(element, name, owner);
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
        forgetFailure(element, name, owner);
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
    if (live) syncApps(what);
    syncHold();
  }

  /** Brings the app states of the attachment to `what`, on the box it acts on now. */
  function syncApps(what: Attached): void {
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
  }

  /**
   * The box the element is followed to may have changed: a host declared with no box whose root was swapped, or a root rendered in it. A box
   * marked none has no box to give, so the attachment lets go of its triggers until a box is there again.
   */
  function followBox(): void {
    if (detached) return;
    const next = boxFor(element, record.options.boxless, development);
    if (next.getAttribute('data-motion-box') === 'none') {
      leaveBox();
      live = false;
      return;
    }
    if (live && next === box) return;
    moveBox(next);
  }

  /**
   * Moves the attachment to `next`, the box that replaced the one it was on, as the gesture's `switchBox` moves a gesture: every trigger
   * leaves the old box, its claims with it, and is bound on the new one, its binding object kept. A trigger bound again takes the root in
   * its state: it plays no entry (`late`), and an absent presence holds its exit at once.
   */
  function moveBox(next: MotionElement): void {
    leaveBox();
    box = next;
    claims = claimsOf(next);
    live = true;
    for (const slot of slots.values()) slot.late = true;
    for (const slot of [...slots.values()]) slot.attempt();
    syncApps(description);
    syncHold();
  }

  /** Lets go of the box the attachment is on: its triggers stay in their slots, unbound, and its app states, returns and claims end. */
  function leaveBox(): void {
    apps?.detach();
    apps = undefined;
    for (const handle of returning) handle.cancel();
    returning.clear();
    for (const slot of slots.values()) detachSlot(slot);
    claims.forget(owner);
    releaseCut(element, owner);
  }

  /** Shows or hides the element through the presence trigger: resolves when its entry or its exit has ended, and never rejects. */
  function setPresent(present: boolean): Promise<'finished' | 'cancelled'> {
    changePresent(present);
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
    boxWatcher?.disconnect();
    boxWatcher = undefined;
    absent?.release();
    absent = undefined;
    for (const waiting of [...waits.values()]) waiting.handle.cancel();
    for (const slot of slots.values()) {
      forgetFailure(element, slot.name, owner);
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
    if (detached || !live) return cancelledHandle();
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
   * A name not defined yet: nothing is written, and the play starts when the name is defined. A play asked again for the same name before
   * it lands replaces the one waiting, which is cancelled, so that the motion plays once. Cancelled first, a play ends at once, and it
   * stops waiting for the name.
   */
  function playWhenDefined(
    what: MotionSource,
    atEnd: 'release' | 'keep',
  ): MotionHandle {
    const key: unknown = nameOf(what) ?? what;
    waits.get(key)?.handle.cancel();
    let stop = (): void => undefined;
    const waiting = deferredHandle(() => {
      stop();
      if (waits.get(key) === waiting) waits.delete(key);
    });
    stop = onMotionDefined(() => {
      const reading = readingOf(what);
      if (reading === undefined) return;
      stop();
      if (waits.get(key) === waiting) waits.delete(key);
      if (reading.frames === null) {
        reportUnread(element, 'manual', reading, development);
        waiting.handle.cancel();
      } else waiting.resolve(playReading(reading, atEnd));
    });
    waits.set(key, waiting);
    return waiting.handle;
  }

  const bound: BoundAttachment = {
    update,
    setPresent,
    binding: <K extends string>(trigger: K) =>
      (slots.get(trigger)?.bound?.binding ?? apps?.binding(trigger)) as
        Binding<K> | undefined,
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
    get box() {
      return box;
    },
    owner,
  };
  try {
    update(record.description);
  } catch (error) {
    detach();
    throw error;
  }
  attaching = false;
  // A host declared with no box is followed: a box rendered in its place, or a root swapped under it, takes the triggers (`followBox`).
  if (hasNoBox(element, record.options.boxless)) {
    boxWatcher = new MutationObserver(followBox);
    boxWatcher.observe(element, { childList: true, subtree: true });
  }
  listView(element, view);
  return bound;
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

/**
 * Calls each waiting slot again: a trigger, a motion or a built-in binder was defined. `addWaiting` subscribes it, before the public
 * listeners of the definitions.
 */
function retryWaiting(): void {
  for (const slot of [...waiting]) slot.attempt();
}
