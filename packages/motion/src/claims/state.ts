import type { AxisBase } from '../axis-base.js';
import { composeHandles } from '../compose.js';
import {
  AXIS_PROPERTIES,
  type AxisChannel,
  type SplitProperty,
} from '../axis-names.js';
import type { MotionElement, MotionHandle } from '../contract.js';
import {
  channelsOf,
  propertyOf,
  type Channel,
  type MotionFrames,
} from '../keyframes.js';
import type { PlayedAnimations } from '../player.js';
import type { RunningStyle } from '../slots.js';
import type { TimingPlan } from '../timing-plan.js';
import type {
  ClaimSource,
  ClaimOutcome,
  SettleListener,
  ClaimListeners,
} from './types.js';
import type { ClaimEntry } from './order.js';

/** The notifications a registry has queued: each is called once, in order, by the outermost call that queued it. */
type Notifications = Array<() => void>;

/**
 * The outcome of a claim: settled once, by the first result given. Its listener, when the claim has one, is queued for the call that
 * gives the result: the registry calls it when that call ends, never while it works.
 */
interface Outcome {
  readonly promise: Promise<ClaimOutcome>;
  /** The result, once it is given. */
  readonly result: ClaimOutcome | undefined;
  settle(result: ClaimOutcome): void;
}

/**
 * An outcome not settled yet.
 * @param queue - The notifications of the registry, where the listener is queued.
 * @param listener - Told the result, when the claim has a listener.
 * @returns The outcome.
 */
export function pendingOutcome(
  queue: Notifications,
  listener?: SettleListener,
): Outcome {
  let resolve!: (result: ClaimOutcome) => void;
  const promise = new Promise<ClaimOutcome>((done) => {
    resolve = done;
  });
  let given: ClaimOutcome | undefined;
  return {
    promise,
    get result() {
      return given;
    },
    settle(result) {
      if (given !== undefined) return;
      given = result;
      resolve(result);
      if (listener !== undefined) queue.push(() => listener(result));
    },
  };
}

/** How an event ends: released, kept as a kept frame, or held as the exit of a presence. */
export type AtEnd = 'release' | 'keep' | 'hold';

/**
 * How a claim stops, which decides what shows under it (spec §3.4, "Hand-back"). `release` is a state's `release()`: it hands each
 * channel back to what is under it with a transition, unless the channels it names change at once. `end` is an event that ends with
 * `release`, a driver that stops, or an external claim that is released: a covered state shown before is held again at once, and one
 * never shown arrives with its own transition. `cancel` is `handle.cancel()`, `forget`, and an animation cancelled from outside: what is
 * under is held at once. Over what runs or over rest, `end` and `cancel` create nothing.
 */
export type Stop = 'release' | 'end' | 'cancel';

/** A driver's animations, the listings of its properties, and its length when it is sought by its progress. */
export interface DriverRun {
  readonly animations: readonly Animation[];
  readonly listed: readonly RunningStyle[];
  /** The length a paused driver is sought on, in ms; none on a timeline, which drives it. */
  readonly seekMs?: number;
  /** The timeline the animations play on, or null for a driver that is sought. */
  readonly timeline: AnimationTimeline | null;
  /** The range of the timeline the animations play over, when one was given. */
  readonly range: readonly [start: string, end: string] | undefined;
}

/**
 * A claim the registry holds: the frames it shows, its plan, the axis base it started with, and the channels it writes, by property.
 * A state holds its last frame. An event plays every frame, and gives up a property when a higher claim takes it.
 */
export interface ClaimRecord extends ClaimEntry {
  readonly source: ClaimSource;
  readonly frames: MotionFrames;
  readonly plan: TimingPlan;
  /**
   * The axis base the claim writes its unnamed axes from, as `baseAt` reads it: undefined until the claim animates an axis.
   */
  base?: AxisBase;
  /** The properties whose first animation the claim has created: the base of any other is read when the claim arrives. */
  readonly based: Set<string>;
  /**
   * The length its `draw` is measured against, as `shapeOf` reads it: undefined until the claim's first animation is created, for an
   * element that is no path or basic shape, and while the shape has no length (a zero length is not kept).
   */
  shape?: { readonly length: number };
  /** The channels it writes, by the property they write. */
  readonly properties: Map<string, Set<Channel>>;
  /** The transitions it started that are not over: its end waits for them. */
  pending: number;
  /** Whether a transition of its own played to its end: its outcome is `finished` when nothing of it runs and one did. */
  played: boolean;
  /** The transitions it started: their timing is the span of its handle. */
  readonly starts: MotionHandle[];
  readonly outcome: Outcome;
  released: boolean;
  /**
   * The properties whose frame the claim has reached: its hold, or the end of its transition. A covered state that was shown is held
   * again at once when its cover ends with an event, a driver or an external claim; one never shown arrives with its transition.
   */
  readonly shown: Set<string>;
  /** How an event ends; none for a state and for a kept frame. */
  readonly atEnd?: AtEnd;
  /** Whether an event plays backwards now, set by `reverse`: its end frame is then its first keyframe (`lastFrameOf`). */
  backwards?: boolean;
  /** Whether it animates by itself, below what the registry shows: a driver, or a legacy claim. No claim above stops it. */
  runs?: boolean;
  /** A driver's animations, which the registry creates and stops. */
  run?: DriverRun;
  /** The plan of the period a driver runs over, when it runs over one: its animation then runs on, and is not sought. */
  period?: TimingPlan;
  /** Whether something else animates the claim: a legacy binding, or `ClaimRegistry.external`. It keeps no frame of its own. */
  readonly external?: boolean;
}

/** The animation a registry shows on a property: the top claim's transition or hold, or a return to rest. */
export interface Visible {
  /** The claim whose frame it shows; none for a return to rest. */
  readonly owner: ClaimRecord | undefined;
  /** Whether it is the owner's own transition, not over yet: the owner's outcome and its end wait for it. */
  start: boolean;
  /** The transition, while it plays; none for a hold. */
  readonly transition: PlayedAnimations | undefined;
  /** Its development listing, if any. */
  readonly listed: RunningStyle | undefined;
  /** Removes what shows the value. */
  readonly cancel: () => void;
}

/** What one element's registry holds: its claims, and the animation it shows on each property. */
export interface RegistryState {
  readonly element: MotionElement;
  /** The claims not released, in the order they started. */
  claims: ClaimRecord[];
  /** The one animation shown on each property. */
  readonly visible: Map<string, Visible>;
  /** The sequence the next claim starts with. */
  nextSequence: number;
  /**
   * The axes whose kept frame went while a transition of the registry ran on their property. The element then shows that
   * transition, not what is under it, so the axes are read again once nothing of the registry shows the property.
   */
  readonly stale: Set<Channel>;
  /** The notifications the calls of the registry queue, which the outermost call drains (see `working`). */
  readonly queue: Notifications;
  /** Whether a call of the registry is under way: a call made meanwhile only does its work and queues its notifications. */
  working: boolean;
  /** The properties split into their axes now: each axis is then a property of its own in this registry (spec §4.1, §4.2). */
  readonly split: Set<SplitProperty>;
  /**
   * Settles the splits at the end of each outermost call, and after each drain that ran a notification (see `working`): enters,
   * merges and refreshes the bridges (`claims/split.ts`).
   */
  readonly reconcile: () => void;
}

/** Whether a CSS property is split into its axes on this registry. */
function isSplit(state: RegistryState, property: string): boolean {
  return state.split.has(property as SplitProperty);
}

/**
 * The property of the registry that a channel is kept under: its own axis property while its CSS property is split, else that CSS
 * property (spec §4.2: while split, each axis is an ordinary one-channel property).
 * @param state - The registry of the element.
 * @param channel - The channel.
 * @returns The property the channel is kept under.
 */
export function keyOf(state: RegistryState, channel: Channel): string {
  const property = propertyOf(channel);
  if (!isSplit(state, property)) return property;
  return AXIS_PROPERTIES[channel as AxisChannel].name;
}

/**
 * Runs a call of the registry. The outermost call settles the registry (`reconcile`), then drains the notifications it queued, first in,
 * first out, before it returns. A call made while the registry works (from a notification that the drain calls, for example) does its
 * work at once, on the registry as it is, and only queues its own notifications behind those waiting: so the registry is settled again
 * after each drain that ran a notification, until none is left. A notification that throws does not stop the others: the first error is
 * thrown once the queue is empty, and any other is reported in the console.
 * @param state - The registry of the element.
 * @param call - The work of the call.
 * @returns What the call returns.
 */
export function working<T>(state: RegistryState, call: () => T): T {
  if (state.working) return call();
  state.working = true;
  const errors: unknown[] = [];
  let result: T | undefined;
  try {
    result = call();
  } catch (error) {
    errors.push(error);
  }
  let ran = true;
  while (ran) {
    try {
      state.reconcile();
    } catch (error) {
      errors.push(error);
    }
    ran = state.queue.length > 0;
    errors.push(...drain(state.queue));
  }
  state.working = false;
  if (errors.length > 0) {
    for (const extra of errors.slice(1)) console.error(extra);
    throw errors[0];
  }
  return result as T;
}

/**
 * Calls the queued notifications in order, until none is left.
 * @param queue - The queue to empty.
 * @returns The errors the notifications threw, in order.
 */
function drain(queue: Notifications): unknown[] {
  const errors: unknown[] = [];
  for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
    try {
      next();
    } catch (error) {
      errors.push(error);
    }
  }
  return errors;
}

/**
 * The place a claim takes among the claims of a channel, when it starts with the given sequence (see `compareClaims`).
 * @param source - The source of the claim.
 * @param sequence - The sequence the claim starts with.
 * @returns Its level, its rank and its sequence.
 */
export function entryOf(source: ClaimSource, sequence: number): ClaimEntry {
  return { level: source.level, order: source.order ?? sequence, sequence };
}

/**
 * A claim as the registry keeps it: its channels grouped by property, and its outcome pending. An event (a claim with an `atEnd`)
 * keeps every frame it plays; a state keeps its last one.
 */
export function recordOf(
  state: RegistryState,
  source: ClaimSource,
  frames: MotionFrames,
  plan: TimingPlan,
  atEnd?: AtEnd,
  onSettle?: SettleListener,
): ClaimRecord {
  const channels = channelsOf(frames);
  const properties = new Map<string, Set<Channel>>();
  for (const channel of channels) {
    const property = keyOf(state, channel);
    properties.set(
      property,
      (properties.get(property) ?? new Set<Channel>()).add(channel),
    );
  }
  const sequence = state.nextSequence++;
  return {
    ...entryOf(source, sequence),
    source,
    frames,
    plan,
    based: new Set(),
    properties,
    pending: 0,
    played: false,
    starts: [],
    outcome: pendingOutcome(state.queue, onSettle),
    released: false,
    atEnd,
    shown: new Set(),
  };
}

/** Takes a claim out of the registry: nothing of it is shown again. */
export function leave(state: RegistryState, claim: ClaimRecord): void {
  claim.released = true;
  state.claims = state.claims.filter((other) => other !== claim);
}

/**
 * Tells how the return of an exit ends: at once when there is no return (`returns` is empty), else when its transitions have all ended.
 * The outcome reaches the listener through the queue, from a promise callback that is a call of its own when the return ends.
 * @param state - The registry of the element.
 * @param returns - The handles of the return's transitions.
 * @param exit - The listeners of the exit.
 */
export function settleExit(
  state: RegistryState,
  returns: readonly MotionHandle[],
  exit: ClaimListeners,
): void {
  const { onSettle } = exit;
  if (onSettle === undefined) return;
  if (returns.length === 0) {
    state.queue.push(() => onSettle('finished'));
    return;
  }
  void composeHandles([...returns]).finished.then((outcome) =>
    working(state, () => {
      state.queue.push(() => onSettle(outcome));
    }),
  );
}
