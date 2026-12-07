// The app states of an attachment (spec §3.3): each name of `states` that `state` lists holds its motion while it is listed. Each name is a
// state bound by `bindState`, so that it holds, returns and reduces as a defined state does. Its order is its index in `state`; a name
// whose index changes is released and bound again in the same call, so that the new hold starts from the value shown.
import { expectAxes, type ClaimRegistry } from '../claims.js';
import {
  isMotionHandle,
  type MotionElement,
  type MotionHandle,
} from '../contract.js';
import {
  onMotionDefined,
  type MotionReading,
  type MotionSource,
} from '../define-motion.js';
import { channelsOf } from '../keyframes.js';
import { reducedCauseOf } from '../manual-play.js';
import { type UnreadMotion } from '../read-motion.js';
import { timesAxesApart } from '../axis-split-request.js';
import { APP_STATE_PREFIX } from '../built-in-triggers.js';
import { statesKeyOf } from '../trigger-value.js';
import type { StateTrigger } from '../trigger.js';
import type {
  Attached,
  Attachment,
  Binding,
  Live,
  Target,
  TriggerBinding,
  TriggerRuntime,
} from '../attach.js';
import { bindState } from './state.js';
import { onReducedChange, reportOnce, reportUnread } from './shared.js';

/** Reads the motion a name of `states` gives: undefined while it is not defined yet, a reading without frames when it has nothing to play. */
export type ReadMotion = (
  source: MotionSource,
) => MotionReading | UnreadMotion | undefined;

/** What the app states of an attachment bind with: its element, its box, the attachment that owns the claims, and how a motion is read. */
export interface AppStatesRuntime {
  readonly element: MotionElement;
  readonly box: MotionElement;
  readonly owner: Attachment;
  readonly claims: ClaimRegistry;
  readonly development: boolean;
  readonly read: ReadMotion;
  /** The target of the element, read as it is now: a state never cascades, but its runtime is the common one. */
  readonly target: Readonly<Target>;
  /** The returns of the names released, kept until each has finished: the owner cancels them on detach. */
  readonly returning: Set<MotionHandle>;
}

/** The app states of an attachment, bound for one `states`. */
export interface AppStatesBinding {
  /** The comparison key of the `states` it was bound for: a change of it binds the app states again. */
  readonly key: string;
  /** Sets the names that `state` lists: each listed name holds, and each name no longer listed returns. */
  set(state: Live['state']): void;
  /** The binding of the trigger `state-<name>`: undefined until the name is first listed, and while a motion of `states` is not defined yet. */
  binding(trigger: string): Binding | undefined;
  /** Gives the claims of every name back: each one returns, and its return is kept in `returning` until it has finished. */
  release(): void;
  /** Cancels the holds of the names that are listed. The returns still running are cancelled by the owner, from `returning`. */
  detach(): void;
}

/** A name of `states` as it is bound: its reading, its binding as it was last bound, and the index it holds at while it is listed. */
interface NameRecord {
  readonly reading: MotionReading;
  trigger: TriggerBinding | undefined;
  index: number | undefined;
}

/** A state that is active from its start: its binding holds until it is released. */
const ACTIVE: StateTrigger = {
  contract: 'state',
  watch: (_element, set) => {
    set(true);
    return () => undefined;
  },
};

/**
 * The names `state` lists, in order: `false`, `null` and `undefined` items are skipped.
 * @param state - The names that are active.
 * @returns The listed names.
 */
function listedOf(state: Live['state']): string[] {
  const items: readonly (string | false | null | undefined)[] =
    state === null || state === undefined
      ? []
      : typeof state === 'string'
        ? [state]
        : state;
  return items.filter((item): item is string => typeof item === 'string');
}

/**
 * The index each name `state` lists holds at: its place among the listed names that `states` gives a motion. A name listed twice keeps its
 * first place, and a name that `states` does not give takes none, so every index is below the number of names of `states`: a defined state
 * ranks above them.
 * @param state - The names that are active.
 * @param states - The motions of the names, by name.
 * @returns Each name with its index.
 */
function indexesOf(
  state: Live['state'],
  states: Readonly<Record<string, MotionSource | undefined>>,
): Map<string, number> {
  const indexes = new Map<string, number>();
  for (const name of listedOf(state)) {
    if (!Object.hasOwn(states, name) || states[name] === undefined) continue;
    if (!indexes.has(name)) indexes.set(name, indexes.size);
  }
  return indexes;
}

/**
 * Binds the app states of an attachment for one `states`. A motion that is not defined yet is waited for: the binding has no name until
 * every motion is there, and `set` keeps the names it is given meanwhile. A name whose motion has nothing to play is reported once and
 * holds nothing.
 * @param first - What the states bind with.
 * @param states - The motions of the names, by name.
 * @returns The binding of the states.
 */
export function bindAppStates(
  first: AppStatesRuntime,
  states: Readonly<Record<string, MotionSource | undefined>>,
): AppStatesBinding {
  const { element, box, owner, claims, development, read, returning } = first;
  const key = statesKeyOf(states);
  let names: Map<string, NameRecord> | undefined;
  let listed: Live['state'];
  let released = false;
  let stopWaiting: () => void = () => undefined;

  /** Reads every motion of `states`: undefined while one of them is not defined yet. */
  function readAll(): Map<string, NameRecord> | undefined {
    const records = new Map<string, NameRecord>();
    for (const [name, source] of Object.entries(states)) {
      if (source === undefined) continue;
      const reading = read(source);
      if (reading === undefined) return undefined;
      if (reading.frames === null) {
        reportUnread(element, APP_STATE_PREFIX + name, reading, development);
        continue;
      }
      expectAxes(
        element,
        channelsOf(reading.frames),
        timesAxesApart(reading.timingBy),
      );
      records.set(name, { reading, trigger: undefined, index: undefined });
    }
    return records;
  }

  /** Binds one name at an index: a state of its own, named `state-<name>`, ordered by the index. */
  function bindName(
    name: string,
    reading: MotionReading,
    index: number,
  ): TriggerBinding {
    const trigger = APP_STATE_PREFIX + name;
    const runtime: TriggerRuntime = {
      name: trigger,
      element,
      box,
      motion: reading,
      owner,
      rank: index,
      get target() {
        return first.target;
      },
      option: () => undefined,
      claims,
      reducedCause: () => reducedCauseOf(element),
      onReducedChange,
      development,
    };
    return bindState(trigger, ACTIVE, runtime, {}, owner);
  }

  /** Gives the claims of a binding back, and keeps its return in `returning` until it has finished, so that the owner's detach cancels it. */
  function retire(trigger: TriggerBinding): void {
    trigger.release();
    const handle = trigger.binding.handle;
    if (handle === null || !isMotionHandle(handle)) return;
    returning.add(handle);
    void handle.finished.then(() => returning.delete(handle));
  }

  /** Makes the listed names hold at their indexes: a name whose index changed returns first, and is bound again at the new one. */
  function apply(state: Live['state']): void {
    for (const name of listedOf(state))
      if (!Object.hasOwn(states, name))
        reportOnce(
          element,
          development,
          `absent:${name}`,
          `[@udixio/motion] state "${name}" is not in states: it holds nothing.`,
        );
    const wanted = indexesOf(state, states);
    for (const [name, record] of names ?? []) {
      const index = wanted.get(name);
      if (index === record.index) continue;
      if (record.index !== undefined && record.trigger !== undefined)
        retire(record.trigger);
      if (index !== undefined)
        record.trigger = bindName(name, record.reading, index);
      record.index = index;
    }
  }

  names = readAll();
  if (names === undefined)
    stopWaiting = onMotionDefined(() => {
      const ready = readAll();
      if (ready === undefined) return;
      stopWaiting();
      names = ready;
      apply(listed);
    });

  return {
    key,
    set(state) {
      listed = state;
      if (names !== undefined && !released) apply(state);
    },
    binding(trigger) {
      if (names === undefined || !trigger.startsWith(APP_STATE_PREFIX))
        return undefined;
      return names.get(trigger.slice(APP_STATE_PREFIX.length))?.trigger
        ?.binding;
    },
    release() {
      if (released) return;
      released = true;
      stopWaiting();
      for (const record of names?.values() ?? []) {
        if (record.index === undefined || record.trigger === undefined)
          continue;
        retire(record.trigger);
        record.index = undefined;
      }
    },
    detach() {
      released = true;
      stopWaiting();
      for (const record of names?.values() ?? [])
        if (record.index !== undefined) record.trigger?.detach();
      names = undefined;
    },
  };
}

/**
 * Brings the app states of an attachment to what it is given now. The binding is kept while `states` keeps its key, and `state` is set on
 * each call. A changed `states` releases the binding, so that its holds return, and binds the new one; a `states` that is removed releases
 * it.
 * @param current - The binding the attachment holds, if any.
 * @param what - What the attachment is given now.
 * @param runtime - What the states bind with.
 * @returns The binding the attachment holds now.
 */
export function syncAppStates(
  current: AppStatesBinding | undefined,
  what: Attached,
  runtime: AppStatesRuntime,
): AppStatesBinding | undefined {
  const { states, state } = what;
  if (states === undefined) {
    current?.release();
    return undefined;
  }
  if (current !== undefined && current.key === statesKeyOf(states)) {
    current.set(state);
    return current;
  }
  current?.release();
  const next = bindAppStates(runtime, states);
  next.set(state);
  return next;
}
