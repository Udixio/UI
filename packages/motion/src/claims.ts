import { NEUTRAL_AXIS_BASE, readAxisBase, type AxisBase } from './axis-base.js';
import { CLAIM_LEVELS } from './built-in-triggers.js';
import { composeHandles, settledHandle } from './compose.js';
import { AXIS_CHANNELS } from './axes.js';
import { layoutEngine } from './layout-loader.js';
import type { MotionElement, MotionHandle } from './contract.js';
import {
  channelFrame,
  channelsOf,
  clearedChannelsOf,
  keysOfChannel,
  propertyOf,
  readKeyframes,
  toWaapiKeyframes,
  type Channel,
  type MotionFrames,
  type StyleKeyframe,
} from './keyframes.js';
import {
  canAnimate,
  holdKeyframe,
  playPlan,
  stateTween,
  valuesNow,
  type CarriedValues,
  type PlayedAnimations,
  type StateTweenUse,
} from './player.js';
import {
  checkSources,
  listRunning,
  unlistRunning,
  type RunningStyle,
} from './slots.js';
import {
  planTiming,
  type TimingGroup,
  type TimingPlan,
} from './timing-plan.js';

export { CLAIM_LEVELS };

/**
 * Who makes a claim: its level, its name (the trigger's, or `legacy:<kind>`), and its rank at that level when the caller owns it.
 */
export interface ClaimSource {
  readonly level: number;
  readonly name: string;
  /**
   * The rank at this level, when the caller owns it (an app state: its index in `state`); otherwise the claim ranks by the order
   * it started in.
   */
  readonly order?: number;
  /**
   * Whose claim it is, compared by identity. `ClaimRegistry.forget` cancels the claims of an owner and removes the kept frames it
   * left.
   */
  readonly owner?: object;
  /** The name of the motion the claim plays, when it is defined by name: the development report names it. */
  readonly motion?: string;
}

/** A claim as the registry lists it: once for each channel it writes. */
export interface ClaimView {
  readonly channel: Channel;
  readonly level: number;
  readonly source: string;
  /** Whether it is the one seen on its channel. */
  readonly top: boolean;
  /** Whose claim it is (`ClaimSource.owner`): an attachment or a legacy binding; absent for a claim with no owner. */
  readonly owner?: object;
}

/** How a claim settled: \`finished\` when it played to its end, \`cancelled\` when something stopped it first. */
export type ClaimOutcome = 'finished' | 'cancelled';

/** Told how a claim settled, in the call that settles it; never in the call that made the claim. */
export type SettleListener = (outcome: ClaimOutcome) => void;

/**
 * What the caller of a claim is told about it: `onStart` when the claim starts, and `onSettle` with how it settled. The registry never
 * calls them while it works: it queues them, and calls them, in order, before the call that queued them returns.
 */
export interface ClaimListeners {
  /** Called when the claim starts: after what it replaces has settled, and before its own outcome is told. */
  readonly onStart?: () => void;
  /** Called with how the claim settled. */
  readonly onSettle?: SettleListener;
}

/** A state held on an element. */
export interface HeldClaim {
  /**
   * Settles `'finished'` when the hold is reached, and `'cancelled'` when a higher claim stops the transition, or when the claim is
   * released or cancelled first. `pause`, `play` and `seek` reach the transition while it runs, and `reverse` does nothing.
   * `cancel` stops the claim now and leaves nothing of it: no return is made, and a covered state under it is held at once.
   */
  readonly handle: MotionHandle;
  /**
   * Stops holding: hands the channels back, and returns the handle of the return. `atOnce` names the channels that change with no
   * transition; until step 4/8 it is all or nothing per property. The return's `onStart` is queued now, and its `onSettle` tells how it
   * ended: `'cancelled'` when something replaces it first.
   */
  release(
    options?: ClaimListeners & { readonly atOnce?: Iterable<Channel> },
  ): MotionHandle;
}

/** An event's play, as the registry plays it. */
export interface PlayedClaim {
  /**
   * Settles `finished` when the play ends as its `atEnd` says, and `cancelled` when a higher claim stops it, or when it is
   * cancelled first. `cancel` stops it now and leaves nothing of it: its `atEnd` is not applied.
   */
  readonly handle: MotionHandle;
}

/** A driver's animation, sought by its progress. */
export interface DrivenClaim {
  seek(progress: number): void;
  stop(): void;
}

/** The velocity of each channel of the transitions a settle finished, per second of real time (spec §9.2, point 5). */
export type SettledVelocities = Partial<Record<Channel, number>>;

/** The claims of one element, channel by channel. */
export interface ClaimRegistry {
  /**
   * State contract: go to the last keyframe on every channel the claim is the top of, and hold it. Only the last keyframe is
   * claimed: an earlier one animates nothing. `atOnce` names the channels that change at once, with no transition. Until step
   * 4/8 it is all or nothing per property: a property changes at once only when every one of its channels is named.
   */
  hold(
    source: ClaimSource,
    frames: readonly StyleKeyframe[],
    plan: TimingPlan,
    options?: ClaimListeners & { readonly atOnce?: Iterable<Channel> },
  ): HeldClaim;
  /**
   * Event contract: play the frames, then end as `atEnd` says (`'hold'` is the exit of a presence). No frame plays nothing: the play
   * starts and finishes in the call that makes it.
   */
  play(
    source: ClaimSource,
    frames: readonly StyleKeyframe[],
    plan: TimingPlan,
    atEnd: 'release' | 'keep' | 'hold',
    options?: ClaimListeners,
  ): PlayedClaim;
  /**
   * Driver contract: an animation on a timeline, or paused and sought. On a timeline, `range` is the start and the end of the animation
   * range it plays over (`rangeStart` and `rangeEnd`); without one it is not read.
   */
  drive(
    source: ClaimSource,
    frames: readonly StyleKeyframe[],
    timeline: AnimationTimeline | null,
    range?: readonly [start: string, end: string],
  ): DrivenClaim;
  /**
   * A claim that something else animates, such as a legacy binding: it holds the whole properties of `channels`, and is listed until
   * the returned release is called. `animations`, when given, returns the animations it runs now: a hold above them is created again,
   * since they are new. The claim keeps nothing once it is released (spec §5.2).
   */
  external(
    source: ClaimSource,
    channels: Iterable<Channel>,
    animations?: () => readonly Animation[],
  ): () => void;
  /**
   * Finishes at once the transitions of the states, and their returns, that write one of the given channels. An event keeps playing;
   * holds and drivers stay as they are. Returns the velocity that each channel of the finished transitions had, read before they ended.
   */
  settle(channels: Iterable<Channel>): SettledVelocities;
  /** The claims, channel by channel. */
  claims(): readonly ClaimView[];
  /** Cancels every claim of an owner, and removes the kept frames it left: what `detach` and `revert` call. */
  forget(owner: object): void;
}

/**
 * What orders two claims on a channel: their level, their rank at that level (`ClaimSource.order`, or else the order they started
 * in), and the sequence in which they started.
 */
export interface ClaimEntry {
  readonly level: number;
  readonly order: number;
  readonly sequence: number;
}

/**
 * Compares two claims: positive when `a` is above `b`. The level decides, then the rank, then the later start.
 * @param a - A claim.
 * @param b - Another claim.
 * @returns The difference of their places, positive when `a` is above.
 */
export function compareClaims(a: ClaimEntry, b: ClaimEntry): number {
  return a.level - b.level || a.order - b.order || a.sequence - b.sequence;
}

/** Where a channel goes when its top claim stops: to a state's frame, to a kept frame, to something that runs, or to rest. */
export type HandBackAim = 'state' | 'kept' | 'running' | 'rest';

/**
 * The aim of a hand-back: what the highest claim under the stopping one is. `runs` marks an animation the registry does not own
 * (a driver, a legacy loop), which keeps running under the return. At one level, what runs is the higher: the aim does not depend
 * on the order of the claims.
 * @param under - The claims under the stopping one, in any order.
 * @returns What the return aims at.
 */
export function handBackAim(
  under: readonly { level: number; runs: boolean }[],
): HandBackAim {
  let top: { level: number; runs: boolean } | undefined;
  for (const claim of under) {
    if (
      top === undefined ||
      claim.level > top.level ||
      (claim.level === top.level && claim.runs && !top.runs)
    )
      top = claim;
  }
  if (top === undefined) return 'rest';
  if (top.runs) return 'running';
  return top.level === CLAIM_LEVELS.kept ? 'kept' : 'state';
}

/** The registries, by element. */
const registries = new WeakMap<MotionElement, ClaimRegistry>();

/**
 * The claims of an element, made on first use. Every claim on its channels goes through this registry, so that a channel shows
 * one animation at a time.
 * @param element - The element.
 * @returns Its registry.
 */
export function claimsOf(element: MotionElement): ClaimRegistry {
  let registry = registries.get(element);
  if (registry === undefined) {
    registry = registryOf(element);
    registries.set(element, registry);
  }
  return registry;
}

/**
 * Finishes at once the transitions of the states, and their returns, that the registry of an element holds on the given channels, so
 * that the rest a layout measures next is where the state is going (spec §3.9). Does nothing for an element that has no registry.
 * @param element - The element.
 * @param channels - The channels to settle.
 * @returns The velocity, per second of real time, that each channel of the finished transitions had (spec §9.2, point 5), or undefined
 * for an element with no registry.
 */
export function settleClaims(
  element: MotionElement,
  channels: Iterable<Channel>,
): SettledVelocities | undefined {
  return registries.get(element)?.settle(channels);
}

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
function pendingOutcome(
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
type AtEnd = 'release' | 'keep' | 'hold';

/**
 * How a claim stops, which decides what shows under it (spec §3.4, "Hand-back"). `release` is a state's `release()`: it hands each
 * channel back to what is under it with a transition, unless the channels it names change at once. `end` is an event that ends with
 * `release`, a driver that stops, or an external claim that is released: a covered state shown before is held again at once, and one
 * never shown arrives with its own transition. `cancel` is `handle.cancel()`, `forget`, and an animation cancelled from outside: what is
 * under is held at once. Over what runs or over rest, `end` and `cancel` create nothing.
 */
type Stop = 'release' | 'end' | 'cancel';

/** A driver's animations, the listings of its properties, and its length when it is sought by its progress. */
interface DriverRun {
  readonly animations: readonly Animation[];
  readonly listed: readonly RunningStyle[];
  /** The length a paused driver is sought on, in ms; none on a timeline, which drives it. */
  readonly seekMs?: number;
}

/**
 * A claim the registry holds: the frames it shows, its plan, the axis base it started with, and the channels it writes, by property.
 * A state holds its last frame. An event plays every frame, and gives up a property when a higher claim takes it.
 */
interface ClaimRecord extends ClaimEntry {
  readonly source: ClaimSource;
  readonly frames: MotionFrames;
  readonly plan: TimingPlan;
  /**
   * The axis base the claim writes its unnamed axes from, as `baseAt` reads it: undefined until the claim animates an axis.
   */
  base?: AxisBase;
  /** The properties whose first animation the claim has created: the base of any other is read when the claim arrives. */
  readonly based: Set<string>;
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
  /** Whether it animates by itself, below what the registry shows: a driver, or a legacy claim. No claim above stops it. */
  runs?: boolean;
  /** A driver's animations, which the registry creates and stops. */
  run?: DriverRun;
  /** Whether something else animates the claim: a legacy binding, or `ClaimRegistry.external`. It keeps no frame of its own. */
  readonly external?: boolean;
}

/** The animation a registry shows on a property: the top claim's transition or hold, or a return to rest. */
interface Visible {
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
interface RegistryState {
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
}

/** The registry of an element: the state its claims share, and the functions of `ClaimRegistry` over it. */
function registryOf(element: MotionElement): ClaimRegistry {
  const state: RegistryState = {
    element,
    claims: [],
    visible: new Map(),
    nextSequence: 0,
    stale: new Set(),
    queue: [],
    working: false,
  };
  const settle = (channels: Iterable<Channel>) =>
    working(state, () => settleOn(state, channels));
  return {
    hold: (source, frames, plan, options = {}) =>
      working(state, () =>
        holdOn(state, source, frames, plan, new Set(options.atOnce), options),
      ),
    play: (source, frames, plan, atEnd, options = {}) =>
      working(state, () => playOn(state, source, frames, plan, atEnd, options)),
    drive: (source, frames, timeline, range) =>
      working(state, () => driveOn(state, source, frames, timeline, range)),
    external: (source, channels, animations) =>
      working(state, () => externalOn(state, source, channels, animations)),
    settle,
    claims: () => viewsOf(state),
    forget: (owner) => working(state, () => forgetOn(state, owner)),
  };
}

/**
 * Runs a call of the registry. The outermost call drains the notifications it queued, first in, first out, before it returns. A call made
 * while the registry works (from a notification that the drain calls, for example) does its work at once, on the registry as it is, and
 * only queues its own notifications behind those waiting. A notification that throws does not stop the others: the first error is thrown
 * once the queue is empty, and any other is reported in the console.
 * @param state - The registry of the element.
 * @param call - The work of the call.
 * @returns What the call returns.
 */
function working<T>(state: RegistryState, call: () => T): T {
  if (state.working) return call();
  state.working = true;
  const errors: unknown[] = [];
  let result: T | undefined;
  try {
    result = call();
  } catch (error) {
    errors.push(error);
  }
  errors.push(...drain(state.queue));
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

/** The channels a claim writes on one property. */
function channelsOn(
  claim: ClaimRecord,
  property: string,
): ReadonlySet<Channel> {
  return claim.properties.get(property) ?? new Set();
}

/** Every channel a claim writes, on all of its properties. */
function channelSetOf(claim: ClaimRecord): Set<Channel> {
  return new Set(
    [...claim.properties.values()].flatMap((channels) => [...channels]),
  );
}

/** The claims on a property, the top first. */
function stackOn(state: RegistryState, property: string): ClaimRecord[] {
  return state.claims
    .filter((claim) => claim.properties.has(property))
    .sort((a, b) => compareClaims(b, a));
}

/** The top claim on a property, if a claim is on it. */
function topOn(
  state: RegistryState,
  property: string,
): ClaimRecord | undefined {
  return stackOn(state, property)[0];
}

/** Whether every channel of a set is one that changes at once. */
function allAtOnce(
  channels: ReadonlySet<Channel>,
  atOnce: ReadonlySet<Channel>,
): boolean {
  return [...channels].every((channel) => atOnce.has(channel));
}

/** The name a listing gives to the animation of a claim, or to a return to rest. */
const sourceName = (owner: ClaimRecord | undefined): string =>
  owner?.source.name ?? 'return to rest';

/**
 * In development, lists the registry's animation on a property as running, so that a component which animates the same property
 * is reported.
 */
function listOn(
  element: MotionElement,
  property: string,
  source: string,
): RunningStyle | undefined {
  if (!__MOTION_CHECKS__) return undefined;
  const entry: RunningStyle = { properties: [property], source };
  listRunning(element, entry);
  checkSources(element, entry);
  return entry;
}

/** Forgets a listing made by `listOn`. */
function unlistOn(
  element: MotionElement,
  listed: RunningStyle | undefined,
): void {
  if (listed !== undefined) unlistRunning(element, listed);
}

/** The last keyframe of a claim: the value it ends on. */
function lastFrameOf(claim: ClaimRecord): StyleKeyframe {
  return claim.frames[claim.frames.length - 1];
}

/** The channels of one property that the last keyframe of a claim writes: a `null` writes none. */
function endChannelsOn(claim: ClaimRecord, property: string): Set<Channel> {
  if (claim.runs === true) return new Set();
  const written = channelsOf([lastFrameOf(claim)]);
  return new Set(
    [...channelsOn(claim, property)].filter((channel) => written.has(channel)),
  );
}

/** The channels that move an axis of a layout flight: their keyframes are written from the axis base of the element. */
const AXIS: ReadonlySet<Channel> = new Set<Channel>(AXIS_CHANNELS);

/**
 * A claim as the registry keeps it: its channels grouped by property, and its outcome pending. An event (a claim with an `atEnd`)
 * keeps every frame it plays; a state keeps its last one.
 */
function recordOf(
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
    const property = propertyOf(channel);
    properties.set(
      property,
      (properties.get(property) ?? new Set<Channel>()).add(channel),
    );
  }
  const sequence = state.nextSequence++;
  return {
    source,
    level: source.level,
    order: source.order ?? sequence,
    sequence,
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

/**
 * The plan of a return: each property moves on the timing of the first plan that plays one of its channels, so the stopping claim's
 * own timing comes before the one it returns to, and a property has one animation (spec §3.4). The scale is the stopping claim's, and
 * a return has no delay.
 */
function returnPlan(
  channels: ReadonlySet<Channel>,
  plans: readonly TimingPlan[],
): TimingPlan {
  const groups = new Map<
    string,
    { channels: Set<Channel>; timing: TimingGroup['timing'] }
  >();
  for (const channel of channels) {
    const property = propertyOf(channel);
    const timing = plans
      .flatMap((plan) => plan.groups)
      .find((group) =>
        [...group.channels].some((other) => propertyOf(other) === property),
      )?.timing;
    if (timing === undefined) continue;
    const key = typeof timing === 'string' ? timing : JSON.stringify(timing);
    const group = groups.get(key) ?? { channels: new Set<Channel>(), timing };
    group.channels.add(channel);
    groups.set(key, group);
  }
  return { groups: [...groups.values()], delay: 0, scale: plans[0].scale };
}

/**
 * A hold of a keyframe on a property, created now, with its listing. Its cancel from outside is told to the registry, which cancels
 * the claim on the property.
 */
function holdVisible(
  state: RegistryState,
  owner: ClaimRecord | undefined,
  property: string,
  keyframe: Keyframe,
  listed: RunningStyle | undefined,
): Visible {
  owner?.shown.add(property);
  let visible: Visible | undefined;
  const hold = holdKeyframe(state.element, keyframe, () => {
    const lost = visible;
    if (lost !== undefined) working(state, () => lostOn(state, property, lost));
  });
  visible = {
    owner,
    start: false,
    transition: undefined,
    listed,
    cancel: hold.cancel,
  };
  return visible;
}

/** A hold of a keyframe on a property, created now: the value it shows is the one it holds. */
function heldVisible(
  state: RegistryState,
  owner: ClaimRecord | undefined,
  property: string,
  keyframe: Keyframe,
): Visible {
  return holdVisible(
    state,
    owner,
    property,
    keyframe,
    listOn(state.element, property, sourceName(owner)),
  );
}

/**
 * The visible of a transition that has been created. When it is a claim's own start (`start`), the claim's outcome waits for it.
 * Without WAAPI the play has ended at once and is a hold, which `played.handle.cancel` removes.
 */
function transitionVisible(
  state: RegistryState,
  owner: ClaimRecord | undefined,
  property: string,
  played: PlayedAnimations,
  start: boolean,
): Visible {
  const animated = runsOf(played);
  let cancelled = false;
  const visible: Visible = {
    owner,
    start: start && animated,
    transition: animated ? played : undefined,
    listed: listOn(state.element, property, sourceName(owner)),
    // Once: a state tween's `replace` cancels the transition it replaces before the registry does.
    cancel: () => {
      if (cancelled) return;
      cancelled = true;
      played.handle.cancel();
    },
  };
  if (animated) {
    void played.handle.finished.then((result) =>
      working(state, () => onTransitionEnd(state, property, visible, result)),
    );
  }
  return visible;
}

/** The visible of a return, which the release's handle waits for when it is a transition. */
function returnedVisible(
  state: RegistryState,
  owner: ClaimRecord | undefined,
  property: string,
  played: PlayedAnimations,
  returns: MotionHandle[],
): Visible {
  const visible = transitionVisible(state, owner, property, played, false);
  if (visible.transition !== undefined) returns.push(played.handle);
  return visible;
}

/** The channels of a property: the two axes of `translate` and of `scale`, and the property itself for the others. */
export function channelsOfProperty(property: string): readonly Channel[] {
  if (property === 'translate') return ['x', 'y'];
  if (property === 'scale') return ['scaleX', 'scaleY'];
  return [property];
}

/** The part of a base that gives one axis: nothing for a channel that is not an axis. */
function baseFrame(channel: Channel, base: AxisBase): StyleKeyframe {
  switch (channel) {
    case 'x':
      return { x: base.x };
    case 'y':
      return { y: base.y };
    case 'scaleX':
      return { scaleX: base.scaleX };
    case 'scaleY':
      return { scaleY: base.scaleY };
    default:
      return {};
  }
}

/** The part of the kept frame of a channel, when a kept claim holds the channel. */
function keptFrameOf(
  state: RegistryState,
  channel: Channel,
): StyleKeyframe | undefined {
  const kept = state.claims.find(
    (claim) =>
      claim.level === CLAIM_LEVELS.kept &&
      claim.properties.get(propertyOf(channel))?.has(channel) === true,
  );
  return kept === undefined
    ? undefined
    : channelFrame(lastFrameOf(kept), channel);
}

/**
 * The frame under an event, for one of its channels: the highest claim below it whose last keyframe writes the channel. Undefined
 * over rest, or over nothing that writes the channel: the end of the event then stays live.
 */
function frameUnder(
  state: RegistryState,
  claim: ClaimRecord,
  channel: Channel,
): StyleKeyframe | undefined {
  const property = propertyOf(channel);
  const under = stackOn(state, property).find(
    (other) =>
      other !== claim &&
      compareClaims(claim, other) > 0 &&
      endChannelsOn(other, property).has(channel),
  );
  return under === undefined
    ? undefined
    : channelFrame(lastFrameOf(under), channel);
}

/**
 * The frame a claim shows over the channels of a property. A channel its last keyframe writes is its own value. Another one is the
 * frame under an event, or the kept frame of the channel for a state, and else the base it read at its start (`base`).
 */
function shownFrameOn(
  state: RegistryState,
  claim: ClaimRecord,
  property: string,
  base: AxisBase,
): StyleKeyframe {
  const named = endChannelsOn(claim, property);
  const frame: StyleKeyframe = {};
  for (const channel of channelsOfProperty(property)) {
    const other =
      claim.atEnd === undefined
        ? keptFrameOf(state, channel)
        : frameUnder(state, claim, channel);
    Object.assign(
      frame,
      named.has(channel)
        ? channelFrame(lastFrameOf(claim), channel)
        : (other ?? baseFrame(channel, base)),
    );
  }
  return frame;
}

/** The WAAPI keyframe a claim holds on a property: its shown frame over the channels of the property. */
function holdKeyframeOn(
  state: RegistryState,
  claim: ClaimRecord,
  property: string,
  base: AxisBase,
): Keyframe {
  return toWaapiKeyframes(
    [shownFrameOn(state, claim, property, base)],
    new Set(channelsOfProperty(property)),
    base,
  )[0];
}

/**
 * The frames an event plays on a property, completed against what is under it when its animation is created. A non-axis channel its
 * first keyframe leaves out starts from the value shown now (read before anything under is cancelled); a channel its last keyframe
 * leaves out ends on the frame under it, and over rest stays a live end. An axis is completed by the base of the event already. The
 * record keeps its own frames: only what plays is completed, so that a keep keeps only what the last keyframe names.
 */
function completedFrames(
  state: RegistryState,
  claim: ClaimRecord,
  property: string,
): MotionFrames {
  const channels = channelsOn(claim, property);
  const first = claim.frames[0];
  const last = claim.frames[claim.frames.length - 1];
  const lateKeys: string[] = [];
  for (const channel of channels) {
    if (AXIS.has(channel) || channelsOf([first]).has(channel)) continue;
    const frame = claim.frames.find((other) =>
      channelsOf([other]).has(channel),
    );
    if (frame !== undefined) lateKeys.push(...keysOfChannel(frame, channel));
  }
  const now = lateKeys.length > 0 ? valuesNow(state.element, lateKeys) : {};
  const start: StyleKeyframe = {
    ...Object.fromEntries(lateKeys.map((key) => [key, now[key]])),
    ...first,
  };
  const named = endChannelsOn(claim, property);
  const cleared = clearedChannelsOf(last);
  const end: StyleKeyframe = { ...last };
  for (const channel of channels) {
    if (named.has(channel) || cleared.has(channel)) continue;
    const under = frameUnder(state, claim, channel);
    if (under !== undefined) Object.assign(end, under);
  }
  const frames: StyleKeyframe[] = [...claim.frames];
  if (frames.length > 1) frames[0] = start;
  frames[frames.length - 1] = end;
  return readKeyframes(frames);
}

/** Whether an axis of a property is stale: see `RegistryState.stale`. */
function staleOn(state: RegistryState, property: string): boolean {
  return [...state.stale].some((channel) => propertyOf(channel) === property);
}

/** Marks the axes among some channels stale, when their kept frames went while a transition of the registry ran on them. */
function markStale(state: RegistryState, channels: readonly Channel[]): void {
  for (const channel of channels)
    if (AXIS.has(channel)) state.stale.add(channel);
}

/** The base with the axis of one channel taken from the element as it shows it: `x`, `y`, `scaleX` or `scaleY`. */
function withAxis(base: AxisBase, shown: AxisBase, channel: Channel): AxisBase {
  switch (channel) {
    case 'x':
      return { ...base, x: shown.x };
    case 'y':
      return { ...base, y: shown.y };
    case 'scaleX':
      return { ...base, scaleX: shown.scaleX };
    case 'scaleY':
      return { ...base, scaleY: shown.scaleY };
    default:
      return base;
  }
}

/**
 * The axis base a claim writes the unnamed axes of a property from. It is read when the claim's first animation on the property is
 * created (spec §3.1), so a claim that started covered reads it when it arrives: the axes of a property it has not animated yet are
 * read again, and the others keep what they were given. A property with no axis reads nothing.
 * @param state - The registry of the element.
 * @param claim - The claim.
 * @param property - The property.
 * @returns The base of the claim, with the axes of the property as the element shows them.
 */
function baseAt(
  state: RegistryState,
  claim: ClaimRecord,
  property: string,
): AxisBase {
  const axes = [...channelsOfProperty(property)].filter((channel) =>
    AXIS.has(channel),
  );
  if (axes.length === 0) return claim.base ?? NEUTRAL_AXIS_BASE;
  if (claim.base === undefined || !claim.based.has(property)) {
    const shown = readAxisBase(state.element);
    let base = claim.base ?? shown;
    for (const channel of axes) base = withAxis(base, shown, channel);
    claim.base = base;
    claim.based.add(property);
  }
  return claim.base;
}

/**
 * The axis base of a driver's frames: read for each of its properties when the driver's animation is created (spec §3.1).
 * @param state - The registry of the element.
 * @param claim - The driver's claim.
 * @returns The base the driver's axes are written from.
 */
function driverBase(state: RegistryState, claim: ClaimRecord): AxisBase {
  for (const property of claim.properties.keys())
    baseAt(state, claim, property);
  return claim.base ?? NEUTRAL_AXIS_BASE;
}

/**
 * Gives the axes among some channels, as the element shows them now, to every claim on their properties, shown or covered. Only
 * right where nothing of the registry animates those properties: what is shown is then what is under them.
 */
function rebaseOn(state: RegistryState, channels: readonly Channel[]): void {
  const axes = channels.filter((channel) => AXIS.has(channel));
  if (axes.length === 0) return;
  const shown = readAxisBase(state.element);
  for (const claim of state.claims)
    for (const channel of axes)
      if (claim.properties.has(propertyOf(channel)))
        if (claim.base !== undefined)
          claim.base = withAxis(claim.base, shown, channel);
}

/** Reads again the stale axes of a property, once nothing of the registry shows it. */
function settleStale(state: RegistryState, property: string): void {
  const channels = [...state.stale].filter(
    (channel) => propertyOf(channel) === property,
  );
  rebaseOn(state, channels);
  for (const channel of channels) state.stale.delete(channel);
}

/** Whether a transition of a claim's own start is over: it counts out, and `reached` records that it played to its end. */
function startDone(
  owner: ClaimRecord,
  visible: Visible,
  reached: boolean,
): boolean {
  if (!visible.start) return false;
  visible.start = false;
  owner.pending -= 1;
  if (reached) owner.played = true;
  return owner.pending === 0;
}

/**
 * Settles the outcome of a claim once nothing of it runs: `finished` when at least one of its properties played to its end, else
 * `cancelled`.
 */
function settleClaim(claim: ClaimRecord): void {
  claim.outcome.settle(claim.played ? 'finished' : 'cancelled');
}

/**
 * What a transition does when it ends. Cancelled by something other than the registry, it cancels its claim on the property. Finished,
 * a return to rest leaves nothing. A state's transition reaches its hold: the hold is created first, then the transition is cancelled, in
 * this task, so no frame shows anything else. A state's transition that ends under a higher external animation is not swapped: it stays,
 * persisted, as the hold until that claim releases (`swapFinishedOn`). When an axis of the property is stale, the transition is cancelled
 * first, so that the axis is read with nothing shown. An event's transitions stay, filling, until the last of them is over: then its end applies.
 */
function onTransitionEnd(
  state: RegistryState,
  property: string,
  visible: Visible,
  result: 'finished' | 'cancelled',
): void {
  if (state.visible.get(property) !== visible) return;
  if (result === 'cancelled') {
    lostOn(state, property, visible);
    return;
  }
  const { owner } = visible;
  if (owner === undefined) {
    state.visible.delete(property);
    stopVisible(state, visible);
    settleStale(state, property);
    return;
  }
  if (owner.atEnd !== undefined) {
    if (startDone(owner, visible, true)) endEvent(state, owner);
    return;
  }
  if (topOn(state, property) !== owner) {
    owner.shown.add(property);
    if (startDone(owner, visible, true)) settleClaim(owner);
    return;
  }
  if (staleOn(state, property)) {
    visible.cancel();
    settleStale(state, property);
  }
  const hold = holdVisible(
    state,
    owner,
    property,
    holdKeyframeOn(state, owner, property, baseAt(state, owner, property)),
    visible.listed,
  );
  visible.cancel();
  state.visible.set(property, hold);
  if (startDone(owner, visible, true)) settleClaim(owner);
}

/**
 * Removes a visible: what it shows is cancelled and no longer listed. A transition of a claim's own start counts out: when nothing of
 * the claim runs any more, the claim settles, and an event with a property left ends as its `atEnd` says.
 */
function stopVisible(state: RegistryState, visible: Visible): void {
  const { owner } = visible;
  const reached = endedOn(visible);
  visible.cancel();
  unlistOn(state.element, visible.listed);
  if (owner === undefined || !startDone(owner, visible, reached)) return;
  if (owner.atEnd !== undefined) endEvent(state, owner);
  settleClaim(owner);
}

/** Channels whose values are unit-less, with 1 as their neutral value; the other channels are lengths and angles, neutral at 0. */
const UNITLESS_CHANNELS: ReadonlySet<Channel> = new Set([
  'opacity',
  'scale',
  'scaleX',
  'scaleY',
]);

/** The elements reported in development for an event that ends away from rest: once per element. */
const reportedAway = new WeakSet<MotionElement>();

/**
 * Settles the claim of a visible that a new animation replaces, before that animation is created: its transition counts as it stands,
 * and an event whose last transition this was ends as its `atEnd` says. The visible itself is cancelled afterwards, by `cancelVisible`.
 * @param state - The registry of the element.
 * @param visible - The visible that the new animation replaces.
 */
function settleReplaced(state: RegistryState, visible: Visible): void {
  const { owner } = visible;
  if (owner === undefined || !startDone(owner, visible, endedOn(visible)))
    return;
  if (owner.atEnd !== undefined) endEvent(state, owner);
  settleClaim(owner);
}

/** Cancels a visible and stops listing it: the visible that replaces it shows the property from now on. */
function cancelVisible(state: RegistryState, visible: Visible): void {
  visible.cancel();
  unlistOn(state.element, visible.listed);
}

/** Whether the transition of a visible has played to its end, as its animations say. */
function endedOn(visible: Visible): boolean {
  return visible.transition !== undefined && endedPlay(visible.transition);
}

/** Whether a play runs a transition: it created animations, or a state tween played its timing groups. */
function runsOf(played: PlayedAnimations): boolean {
  return played.animations.length > 0 || played.tweened !== undefined;
}

/**
 * Whether a transition has played to its end. A state tween's is seen through its handle, which says how far its animations have
 * gone; the registry's own are seen through theirs.
 */
function endedPlay(played: PlayedAnimations): boolean {
  if (played.tweened === undefined)
    return played.animations.every(
      (animation) => animation.playState === 'finished',
    );
  return (
    played.handle.currentTime >= played.handle.delay + played.handle.duration
  );
}

/** Whether a transition runs or is paused: the commands of a claim reach it while it does. */
function runningPlay(played: PlayedAnimations): boolean {
  if (played.tweened === undefined) return played.animations.every(isRunning);
  return !endedPlay(played);
}

/** Finishes a transition at once: its animations are finished, or, for a state tween, its handle is sought to its end. */
function finishPlay(played: PlayedAnimations): void {
  if (played.tweened === undefined) {
    for (const animation of played.animations) animation.finish();
    return;
  }
  played.handle.seek(played.handle.delay + played.handle.duration);
}

/**
 * Whether a claim is a state's: a state, a hover, a focus or a press. Its transitions go through the state tween, when one is
 * installed; an event's, a driver's and a legacy claim's do not.
 */
function isStateClaim(claim: ClaimRecord): boolean {
  return (
    !claim.external &&
    claim.atEnd === undefined &&
    claim.level >= CLAIM_LEVELS.state &&
    claim.level < CLAIM_LEVELS.event
  );
}

/**
 * The state tween a transition of a property goes through, when `plays` says it is a state's and a tween is installed, with the
 * transition it replaces when that one came from a tween (`interrupted`), and the cancel of the transition it replaces (`replace`).
 * @param state - The registry of the element.
 * @param property - The property the transition animates.
 * @param plays - Whether the transition is a state's.
 * @returns The tween to play it with, or undefined for the registry's own path.
 */
function tweenUse(
  state: RegistryState,
  property: string,
  plays: boolean,
): StateTweenUse | undefined {
  const tween = plays ? stateTween() : undefined;
  if (tween === undefined) return undefined;
  const replaced = state.visible.get(property);
  const interrupted = replaced?.transition?.tweened;
  return {
    tween,
    replace: () => {
      if (replaced !== undefined) cancelVisible(state, replaced);
    },
    ...(interrupted !== undefined && { interrupted }),
  };
}

/** Whether the transition a claim shows on a property has played to its end, and its end is not counted yet. */
function reachedOn(
  state: RegistryState,
  claim: ClaimRecord,
  property: string,
): boolean {
  const visible = state.visible.get(property);
  return (
    visible !== undefined &&
    visible.owner === claim &&
    visible.start &&
    endedOn(visible)
  );
}

/** The properties a claim is the top of: the ones it shows now. */
function shownPropertiesOn(state: RegistryState, claim: ClaimRecord): string[] {
  return [...claim.properties.keys()].filter(
    (property) => topOn(state, property) === claim,
  );
}

function underValueOf(
  element: MotionElement,
  channel: Channel,
): number | undefined {
  if (AXIS.has(channel)) {
    const base = readAxisBase(element);
    if (channel === 'scaleX') return base.scaleX;
    if (channel === 'scaleY') return base.scaleY;
    const length = channel === 'x' ? base.x : base.y;
    return length.endsWith('px') ? Number.parseFloat(length) : undefined;
  }
  const computed = valuesNow(element, [channel])[channel].trim();
  if (computed === 'none') return UNITLESS_CHANNELS.has(channel) ? 1 : 0;
  const value = Number.parseFloat(computed);
  return Number.isNaN(value) ? undefined : value;
}

/**
 * Whether an event that releases ends one of its numeric channels away from what is under it. After the release, each numeric value of
 * its last keyframe is read against the value under it: a string is never away, and a last keyframe at `offset: 0` ends on nothing (its
 * channels stay live). The tolerance is the spike's: 0.5 px (or degrees), 0.005 for a unit-less value.
 * @param element - The element the event played on.
 * @param claim - The event, which has released.
 * @param shown - The properties it showed at its end.
 * @returns Whether a numeric channel ends away from what is under it.
 */
function endsAwayFromRest(
  element: MotionElement,
  claim: ClaimRecord,
  shown: readonly string[],
): boolean {
  const last = lastFrameOf(claim);
  if (last.offset === 0) return false;
  return [...channelsOf([last])].some((channel) => {
    if (!shown.includes(propertyOf(channel))) return false;
    const wanted = channelFrame(last, channel)[channel];
    if (typeof wanted !== 'number') return false;
    const under = underValueOf(element, channel);
    const tolerance = UNITLESS_CHANNELS.has(channel) ? 0.005 : 0.5;
    return under !== undefined && Math.abs(wanted - under) > tolerance;
  });
}

/**
 * Reports in development, once per element, an event that releases away from what is under it.
 * @param element - The element.
 * @param source - The source of the event: its trigger, and its motion when it has a name.
 */
function reportAway(element: MotionElement, source: ClaimSource): void {
  if (reportedAway.has(element)) return;
  reportedAway.add(element);
  const subject =
    source.motion === undefined
      ? source.name
      : '"' + source.motion + '" under ' + source.name;
  console.warn(
    '[@udixio/motion] ' +
      subject +
      " ends away from rest: end at rest, hold it with a state, or set atEnd: 'keep'.",
  );
}

/**
 * Makes the visible of a property the one that `create` builds, and removes the one it had. A covered event leaves its data first, so
 * that the claim taking the property is built with it. With WAAPI the replaced claim settles first, so that its outcome counts its
 * transition as it stands; its listener is queued, and called once the call ends, when the new animation is in place. The new one is
 * built from the values the old one shows, and the old one is cancelled once they are read: a state tween is called after that cancel,
 * so that it is given the cancelled transition (`StateTweenUse.replace`). Without WAAPI, and for a change at once on a stale
 * property, the old one goes first: the new one writes inline, or reads the axes with nothing shown on the property. A return (the
 * 'returning' flag) takes the values the old one shows, cancels it, and only then is built: the base of a claim that arrives is what
 * is under once the old one is gone.
 */
function replaceVisible(
  state: RegistryState,
  property: string,
  create: (carried?: CarriedValues) => Visible | undefined,
  covering: boolean,
  atOnce = false,
  returning = false,
): void {
  const previous = state.visible.get(property);
  if (covering && previous?.owner?.atEnd !== undefined)
    coverEvent(state, previous.owner, property);
  let next: Visible | undefined;
  if (canAnimate(state.element) && !(atOnce && staleOn(state, property))) {
    if (previous !== undefined) settleReplaced(state, previous);
    if (returning && previous !== undefined) {
      // The return takes what the replaced animation shows, cancels it, and is only then built: its base is read from what is under.
      const carried = valuesNow(state.element, [property]);
      cancelVisible(state, previous);
      next = create(carried);
    } else {
      next = create();
      if (previous !== undefined) cancelVisible(state, previous);
    }
  } else {
    if (previous !== undefined) stopVisible(state, previous);
    settleStale(state, property);
    next = create();
  }
  state.visible.delete(property);
  if (next !== undefined) state.visible.set(property, next);
}

/**
 * Persists the transitions a state creates: one that a higher external animation covers still fills, and is the hold, until that claim
 * releases (spec §3.4). An event's transitions are not persisted, since their end applies once they are over.
 */
function persistTransition(claim: ClaimRecord, played: PlayedAnimations): void {
  if (claim.atEnd !== undefined) return;
  for (const animation of played.animations) animation.persist();
}

/**
 * The animation a claim shows on a property when it becomes the top there: a transition from the values shown now to its frame,
 * or a hold at once when every channel of the claim changes at once. An event that starts on an idle property (`first`) plays
 * from its first keyframe; one that interrupts what shows the property (`current`) plays from the values shown.
 */
function startOn(
  state: RegistryState,
  claim: ClaimRecord,
  property: string,
  atOnce: ReadonlySet<Channel>,
  from: 'first' | 'current',
): Visible {
  const channels = channelsOn(claim, property);
  const base = baseAt(state, claim, property);
  if (allAtOnce(channels, atOnce)) {
    return heldVisible(
      state,
      claim,
      property,
      holdKeyframeOn(state, claim, property, base),
    );
  }
  const frames =
    claim.atEnd === undefined
      ? claim.frames
      : completedFrames(state, claim, property);
  const played = playPlan(state.element, frames, channels, claim.plan, {
    base,
    from,
    use: tweenUse(state, property, isStateClaim(claim)),
  });
  persistTransition(claim, played);
  const visible = transitionVisible(state, claim, property, played, true);
  if (visible.start) {
    claim.pending += 1;
    claim.starts.push(played.handle);
  }
  return visible;
}

/**
 * Removes the kept claim of a channel, without showing what is under it: the caller does that. Whether there was one.
 */
function dropKept(state: RegistryState, channel: Channel): boolean {
  const before = state.claims.length;
  state.claims = state.claims.filter(
    (other) =>
      !(
        other.level === CLAIM_LEVELS.kept &&
        other.properties.get(propertyOf(channel))?.has(channel) === true
      ),
  );
  return state.claims.length < before;
}

/** Removes the kept claim of a channel and shows what is under it, at once. */
function releaseKept(state: RegistryState, channel: Channel): void {
  const kept = state.claims.find(
    (claim) =>
      claim.level === CLAIM_LEVELS.kept &&
      claim.properties.get(propertyOf(channel))?.has(channel) === true,
  );
  if (kept !== undefined) releaseOn(state, kept, 'cancel');
}

/**
 * Keeps the last keyframe of an event on one of its properties: one kept claim (level 2) per channel the last keyframe writes, each
 * holding only that channel, as data. A kept claim replaces the one its channel had, whoever kept it.
 */
function keepOn(
  state: RegistryState,
  claim: ClaimRecord,
  property: string,
): void {
  const last = lastFrameOf(claim);
  for (const channel of endChannelsOn(claim, property)) {
    dropKept(state, channel);
    const sequence = state.nextSequence++;
    const outcome = pendingOutcome(state.queue);
    outcome.settle('finished');
    state.claims.push({
      source: {
        level: CLAIM_LEVELS.kept,
        name: claim.source.name,
        owner: claim.source.owner,
      },
      level: CLAIM_LEVELS.kept,
      order: sequence,
      sequence,
      frames: readKeyframes([channelFrame(last, channel)]),
      plan: claim.plan,
      base: baseAt(state, claim, property),
      based: new Set([property]),
      properties: new Map([[property, new Set([channel])]]),
      pending: 0,
      played: true,
      starts: [],
      outcome,
      released: false,
      shown: new Set(),
    });
  }
}

/**
 * A higher claim takes a property of an event. An event that keeps leaves the property's last keyframe as data (its kept claims, and
 * the kept frames its `null`s clear are dropped) before the claim taking the property is built. An event with no property left
 * leaves the registry.
 */
function coverEvent(
  state: RegistryState,
  claim: ClaimRecord,
  property: string,
): void {
  if (claim.released) return;
  if (claim.atEnd === 'keep') {
    keepOn(state, claim, property);
    for (const channel of clearedChannelsOf(lastFrameOf(claim)))
      if (propertyOf(channel) === property && dropKept(state, channel))
        markStale(state, [channel]);
  }
  claim.properties.delete(property);
  if (claim.properties.size === 0) leave(state, claim);
}

/** Takes a claim out of the registry: nothing of it is shown again. */
function leave(state: RegistryState, claim: ClaimRecord): void {
  claim.released = true;
  state.claims = state.claims.filter((other) => other !== claim);
}

/**
 * Gives one property of a claim back to what is under it: the claim no longer claims that property. Something changes on screen only
 * where the claim was the top: a covered claim has nothing of its own shown there.
 */
function giveBack(
  state: RegistryState,
  claim: ClaimRecord,
  property: string,
  stop: Stop,
): void {
  const seen = topOn(state, property) === claim;
  claim.properties.delete(property);
  if (!seen) return;
  replaceVisible(
    state,
    property,
    (carried) => returnOn(state, claim, property, stop, new Set(), [], carried),
    false,
    false,
    true,
  );
}

/**
 * Ends an event once its transitions are over, as its `atEnd` says. `release` hands each property back to what is under it (`end`).
 * `keep` keeps its last keyframe first, and removes the kept frames its `null`s clear. `hold`, the exit of a presence, holds it, and the
 * claim stays until it is cancelled. A stale axis of its properties is read again first, with nothing of the event shown.
 */
function endEvent(state: RegistryState, claim: ClaimRecord): void {
  changeAtOnce(state, propertyChannelsOf(claim), () =>
    endEventOn(state, claim),
  );
}

/** The end of an event, made by `endEvent` through `changeAtOnce`. */
function endEventOn(state: RegistryState, claim: ClaimRecord): void {
  if (claim.released) return;
  for (const property of claim.properties.keys()) {
    if (topOn(state, property) !== claim || !staleOn(state, property)) continue;
    const visible = state.visible.get(property);
    if (visible !== undefined) {
      visible.cancel();
      unlistOn(state.element, visible.listed);
      state.visible.delete(property);
    }
    settleStale(state, property);
  }
  if (claim.atEnd === 'hold') {
    for (const property of [...claim.properties.keys()]) {
      if (topOn(state, property) !== claim) continue;
      if (endChannelsOn(claim, property).size > 0) {
        replaceVisible(
          state,
          property,
          () =>
            heldVisible(
              state,
              claim,
              property,
              holdKeyframeOn(
                state,
                claim,
                property,
                baseAt(state, claim, property),
              ),
            ),
          false,
          true,
        );
      } else {
        giveBack(state, claim, property, 'end');
      }
    }
    if (claim.properties.size === 0) leave(state, claim);
    settleClaim(claim);
    return;
  }
  if (claim.atEnd === 'keep') {
    for (const property of claim.properties.keys())
      keepOn(state, claim, property);
    for (const channel of clearedChannelsOf(lastFrameOf(claim)))
      releaseKept(state, channel);
  }
  const shown =
    claim.atEnd === 'release' ? shownPropertiesOn(state, claim) : [];
  releaseOn(state, claim, 'end');
  if (
    __MOTION_CHECKS__ &&
    claim.atEnd === 'release' &&
    endsAwayFromRest(state.element, claim, shown)
  )
    reportAway(state.element, claim.source);
}

/**
 * Removes the transition or the hold that a claim owns on a property it is no longer the top of: the claim loses the property with no
 * return, since a higher external animation shows over what is under it. Nothing is cancelled that the claim does not own.
 */
function dropOwnOn(
  state: RegistryState,
  claim: ClaimRecord,
  property: string,
): void {
  const visible = state.visible.get(property);
  if (visible === undefined || visible.owner !== claim) return;
  state.visible.delete(property);
  stopVisible(state, visible);
}

/**
 * Removes the kept frames of a property, both channels and whoever kept them, once their hold was cancelled from outside: nothing is
 * built again, and the channels show what is under them.
 */
function dropKeptOn(state: RegistryState, property: string): void {
  const kept = state.claims.filter(
    (claim) =>
      claim.level === CLAIM_LEVELS.kept && claim.properties.has(property),
  );
  const channels = kept.flatMap((claim) => [...channelsOn(claim, property)]);
  for (const claim of kept) leave(state, claim);
  rebaseOn(state, channels);
  for (const channel of channels) state.stale.delete(channel);
}

/** Whether a claim under an ended one was shown before it was covered: a kept frame always was (spec §3.4). */
function heldBefore(claim: ClaimRecord, property: string): boolean {
  return claim.level === CLAIM_LEVELS.kept || claim.shown.has(property);
}

/**
 * Whether the channels a claim writes on a property change at once when it stops: all of them on a cancel, and else those `atOnce` names.
 */
function changesAtOnce(
  stop: Stop,
  claim: ClaimRecord,
  property: string,
  atOnce: ReadonlySet<Channel>,
): boolean {
  return stop === 'cancel' || allAtOnce(channelsOn(claim, property), atOnce);
}

/**
 * What a property shows when its top claim stops: the frame of the claim now on top, or, with nothing under the stopping claim, the
 * underlying value. A covered state or a kept frame is held at once or reached with a transition, as `stop` says. Over what runs or over
 * rest, a release goes to the underlying value live, and the other stops create nothing. Nothing is written when the channels change at once.
 */
function returnOn(
  state: RegistryState,
  stopping: ClaimRecord,
  property: string,
  stop: Stop,
  atOnce: ReadonlySet<Channel>,
  returns: MotionHandle[],
  carried?: CarriedValues,
): Visible | undefined {
  const under = stackOn(state, property);
  const aim = handBackAim(
    under.map((claim) => ({ level: claim.level, runs: claim.runs === true })),
  );
  const instant = changesAtOnce(stop, stopping, property, atOnce);
  if ((aim === 'state' || aim === 'kept') && under.length > 0) {
    const target = under[0];
    const atOnceTarget =
      stop === 'release'
        ? instant
        : stop === 'cancel' || heldBefore(target, property);
    if (atOnceTarget)
      return heldVisible(
        state,
        target,
        property,
        holdKeyframeOn(
          state,
          target,
          property,
          baseAt(state, target, property),
        ),
      );
    const targetBase = baseAt(state, target, property);
    const channels = new Set(channelsOfProperty(property));
    // A covered state that arrives takes its own timing first; a claim that stops hands back with its own.
    const plans =
      stop === 'end'
        ? [target.plan, stopping.plan, ...under.map((claim) => claim.plan)]
        : [stopping.plan, ...under.map((claim) => claim.plan)];
    const played = playPlan(
      state.element,
      readKeyframes([shownFrameOn(state, target, property, targetBase)]),
      channels,
      returnPlan(channels, plans),
      {
        base: targetBase,
        from: 'current',
        carried,
        use: tweenUse(
          state,
          property,
          stop === 'release' ? isStateClaim(stopping) : isStateClaim(target),
        ),
      },
    );
    persistTransition(target, played);
    return returnedVisible(state, target, property, played, returns);
  }
  // Over what runs or over rest: a release goes to the underlying value, live; the other stops hand back nothing.
  if (stop !== 'release' || instant || stopping.runs === true) return undefined;
  const channels = channelsOn(stopping, property);
  const played = playPlan(
    state.element,
    stopping.frames,
    channels,
    returnPlan(channels, [stopping.plan]),
    {
      base: baseAt(state, stopping, property),
      from: 'current',
      carried,
      liveEnd: true,
      use: tweenUse(state, property, isStateClaim(stopping)),
    },
  );
  return returnedVisible(state, undefined, property, played, returns);
}

/**
 * Tells how the return of an exit ends: at once when there is no return (`returns` is empty), else when its transitions have all ended.
 * The outcome reaches the listener through the queue, from a promise callback that is a call of its own when the return ends.
 * @param state - The registry of the element.
 * @param returns - The handles of the return's transitions.
 * @param exit - The listeners of the exit.
 */
function settleExit(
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

/**
 * Releases a claim: each property it is the top of shows what is under it, and each property it is not the top of loses its transition or
 * hold, with no return. The claim leaves the registry, and its outcome settles `cancelled` unless it had reached its end. A kept claim goes
 * through `releaseKeptOn`, which builds the hold above it again. `exit` gives the listeners of the return: its start is queued before the
 * return is made, and its end when the return ends.
 */
function releaseOn(
  state: RegistryState,
  claim: ClaimRecord,
  stop: Stop,
  atOnce: ReadonlySet<Channel> = new Set(),
  exit?: ClaimListeners,
): MotionHandle {
  return changeAtOnce(state, propertyChannelsOf(claim), () =>
    releaseClaimOn(state, claim, stop, atOnce, exit),
  );
}

/** The release of a claim, made by `releaseOn` through `changeAtOnce`: the claim leaves, and what is under it shows, at once or with a return. */
function releaseClaimOn(
  state: RegistryState,
  claim: ClaimRecord,
  stop: Stop,
  atOnce: ReadonlySet<Channel> = new Set(),
  exit?: ClaimListeners,
): MotionHandle {
  if (claim.released) {
    // Nothing is left to return: the exit starts and ends in this call.
    if (exit !== undefined) {
      if (exit.onStart !== undefined) state.queue.push(exit.onStart);
      settleExit(state, [], exit);
    }
    return settledHandle();
  }
  if (claim.level === CLAIM_LEVELS.kept) {
    leave(state, claim);
    releaseKeptOn(state, claim);
    claim.outcome.settle('cancelled');
    return settledHandle();
  }
  stopRunOn(state, claim);
  const properties = [...claim.properties.keys()];
  const seen = properties.filter(
    (property) => topOn(state, property) === claim,
  );
  leave(state, claim);
  for (const property of properties)
    if (!seen.includes(property)) dropOwnOn(state, claim, property);
  // The claim settles before what replaces its transitions is created. A cancel settles 'cancelled'; any other stop settles by what the
  // transitions played to their end, the ones that reached it counting before their own stop.
  if (stop === 'cancel') claim.outcome.settle('cancelled');
  else {
    if (seen.some((property) => reachedOn(state, claim, property)))
      claim.played = true;
    settleClaim(claim);
  }
  if (exit?.onStart !== undefined) state.queue.push(exit.onStart);
  const returns: MotionHandle[] = [];
  for (const property of seen)
    replaceVisible(
      state,
      property,
      (carried) =>
        returnOn(state, claim, property, stop, atOnce, returns, carried),
      false,
      changesAtOnce(stop, claim, property, atOnce),
      true,
    );
  if (exit !== undefined) settleExit(state, returns, exit);
  return returns.length > 0 ? composeHandles(returns) : settledHandle();
}

/**
 * Removes a kept claim, which holds one channel of one property: what is under the channel shows at once, with no transition, and the
 * hold of the property is built again from the axes read now. A transition of another claim that plays on the property is left to
 * finish: the axis of the channel is read again at its end.
 */
function releaseKeptOn(state: RegistryState, kept: ClaimRecord): void {
  for (const property of kept.properties.keys()) {
    const channels = [...channelsOn(kept, property)];
    const visible = state.visible.get(property);
    if (visible?.transition !== undefined && visible.owner !== kept) {
      markStale(state, channels);
      continue;
    }
    if (visible !== undefined) {
      stopVisible(state, visible);
      state.visible.delete(property);
    }
    rebaseOn(state, channels);
    for (const channel of channels) state.stale.delete(channel);
    const top = topOn(state, property);
    if (top !== undefined && top.runs !== true)
      state.visible.set(
        property,
        heldVisible(
          state,
          top,
          property,
          holdKeyframeOn(state, top, property, baseAt(state, top, property)),
        ),
      );
  }
}

/** Cancels every claim of an owner, and with them the kept frames it left: each one ends as its `handle.cancel()` ends it. */
function forgetOn(state: RegistryState, owner: object): void {
  const claims = state.claims.filter(
    (other) => other.source.owner === owner && !other.external,
  );
  changeAtOnce(state, claims.flatMap(propertyChannelsOf), () => {
    for (const claim of claims) releaseOn(state, claim, 'cancel');
  });
}

/** The motions a development report has named, by their keyframes, with the triggers they were reported under. */
const reportedMotions = new WeakMap<readonly StyleKeyframe[], Set<string>>();

/**
 * Development: reports once per motion and trigger the channels that an earlier keyframe animates and the last one does not. A state
 * animates its last keyframe only, so these never show.
 */
function reportUnshown(
  source: ClaimSource,
  keyframes: readonly StyleKeyframe[],
  last: StyleKeyframe,
): void {
  const lastChannels = channelsOf([last]);
  const unshown = [...channelsOf(keyframes.slice(0, -1))].filter(
    (channel) => !lastChannels.has(channel),
  );
  if (unshown.length === 0) return;
  const reported = reportedMotions.get(keyframes) ?? new Set<string>();
  if (reported.has(source.name)) return;
  reported.add(source.name);
  reportedMotions.set(keyframes, reported);
  const one = unshown.length === 1;
  const subject = source.motion === undefined ? '' : `"${source.motion}" `;
  console.warn(
    `[@udixio/motion] ${subject}under ${source.name}: ${unshown.join(', ')} ${one ? 'is' : 'are'} not in the last keyframe, so the state never shows ${one ? 'it' : 'them'}.`,
  );
}

/**
 * Starts a state: it is the top on each property it writes, or it is covered there. A covered property gets no animation, and its
 * frame is only recorded. Only the last keyframe is claimed.
 */
function holdOn(
  state: RegistryState,
  source: ClaimSource,
  keyframes: readonly StyleKeyframe[],
  plan: TimingPlan,
  atOnce: ReadonlySet<Channel>,
  listeners: ClaimListeners,
): HeldClaim {
  const read = readKeyframes(keyframes);
  const last = read[read.length - 1];
  if (__MOTION_CHECKS__) reportUnshown(source, keyframes, last);
  const claim = recordOf(
    state,
    source,
    readKeyframes([last]),
    plan,
    undefined,
    listeners.onSettle,
  );
  state.claims.push(claim);
  // In flight, the axes of the hold change at once: the change is then the change of a retarget (spec §3.9).
  const at = flyingOn(state.element)
    ? new Set([...atOnce, ...AXIS_CHANNELS])
    : atOnce;
  let top = false;
  const show = (): void => {
    for (const [property] of claim.properties) {
      if (topOn(state, property) !== claim) continue;
      top = true;
      replaceVisible(
        state,
        property,
        () => startOn(state, claim, property, at, 'current'),
        true,
        allAtOnce(channelsOn(claim, property), at),
      );
    }
  };
  changeAtOnce(state, propertyChannelsOf(claim), show);
  // What it replaced is queued by now, so the start of this claim follows it, and its own outcome follows the start.
  if (listeners.onStart !== undefined) state.queue.push(listeners.onStart);
  // A hold covered on every property from its start settles 'cancelled'; one shown at once, or with nothing to show, has reached its frame.
  if (claim.pending === 0) {
    if (top || claim.properties.size === 0) claim.played = true;
    settleClaim(claim);
  }
  return {
    handle: handleOf(state, claim),
    release: (options = {}) =>
      working(state, () => releaseHeldOn(state, claim, options)),
  };
}

/**
 * Whether an element is in flight, as the layout says: an axis that changes at once on it is then the change of a retarget (spec §3.9).
 * @param element - The element of a registry.
 * @returns Whether the layout has it in flight.
 */
function flyingOn(element: MotionElement): boolean {
  return isHtmlElement(element) && layoutEngine()?.isFlying(element) === true;
}

/**
 * Whether an element is an HTML element, by its shape: `instanceof HTMLElement` is false for an element of another realm, such as one of a
 * frame. Only an HTML element can be followed by the layout.
 * @param element - The element.
 * @returns Whether it is an HTML element.
 */
function isHtmlElement(element: MotionElement): element is HTMLElement {
  return 'offsetParent' in element;
}

/**
 * Makes a change that the registry shows at once on some channels of its element (spec §3.9). When one of the channels is an axis of a
 * layout move, the change is the change of a retarget: the layout stops the flight of the element, the change runs, and the flight is
 * planned again from where the element is. Otherwise the change runs alone, and so does one on an element that is not in flight. Every
 * change of a claim that shows at once goes through this function, so that no way to change a claim can forget the flight.
 * @param state - The registry of the element.
 * @param channels - The channels the change writes.
 * @param change - The change.
 * @returns What the change returns.
 */
function changeAtOnce<T>(
  state: RegistryState,
  channels: Iterable<Channel>,
  change: () => T,
): T {
  const engine = layoutEngine();
  if (
    engine === undefined ||
    !isHtmlElement(state.element) ||
    ![...channels].some((channel) => AXIS.has(channel))
  )
    return change();
  let result: T | undefined;
  engine.retarget(state.element, () => {
    result = change();
  });
  return result as T;
}

/**
 * Every channel a claim may move: the channels of each property it is on, since a return of a property moves all of its channels.
 * @param claim - The claim.
 * @returns The channels of its properties.
 */
function propertyChannelsOf(claim: ClaimRecord): Channel[] {
  return [...claim.properties.keys()].flatMap((property) => [
    ...channelsOfProperty(property),
  ]);
}

/**
 * Releases a hold. In flight, the axes of the release change at once, so the release is the change of a retarget (spec §3.9).
 * @param state - The registry of the element.
 * @param claim - The hold.
 * @param options - The release's listeners, and the channels that change at once.
 * @returns The handle of the return.
 */
function releaseHeldOn(
  state: RegistryState,
  claim: ClaimRecord,
  options: ClaimListeners & { readonly atOnce?: Iterable<Channel> },
): MotionHandle {
  const atOnce = new Set(options.atOnce);
  if (flyingOn(state.element))
    for (const channel of AXIS_CHANNELS) atOnce.add(channel);
  return releaseOn(state, claim, 'release', atOnce, options);
}

/**
 * Starts an event: it plays every keyframe on each property it is the top of. An event that interrupts what shows a property starts
 * from the values shown; on an idle property it starts from its first keyframe. An event with nothing to animate ends at once.
 */
function playOn(
  state: RegistryState,
  source: ClaimSource,
  keyframes: readonly StyleKeyframe[],
  plan: TimingPlan,
  atEnd: AtEnd,
  listeners: ClaimListeners,
): PlayedClaim {
  // A play of no keyframe plays nothing: it starts and finishes in this call, and writes nothing.
  if (keyframes.length === 0) {
    if (listeners.onStart !== undefined) state.queue.push(listeners.onStart);
    if (listeners.onSettle !== undefined) {
      const { onSettle } = listeners;
      state.queue.push(() => onSettle('finished'));
    }
    return { handle: settledHandle() };
  }
  const claim = recordOf(
    state,
    source,
    readKeyframes(keyframes),
    plan,
    atEnd,
    listeners.onSettle,
  );
  state.claims.push(claim);
  let top = false;
  for (const property of [...claim.properties.keys()]) {
    if (topOn(state, property) !== claim) continue;
    top = true;
    const shown =
      state.visible.has(property) ||
      stackOn(state, property).some((other) => other.runs === true);
    const from = shown ? 'current' : 'first';
    replaceVisible(
      state,
      property,
      () => startOn(state, claim, property, new Set<Channel>(), from),
      true,
    );
  }
  if (listeners.onStart !== undefined) state.queue.push(listeners.onStart);
  if (claim.pending === 0) {
    if (top || claim.properties.size === 0) claim.played = true;
    endEvent(state, claim);
  }
  return { handle: handleOf(state, claim) };
}

/** The handle of the transitions of a claim that run now: the only ones its commands reach. */
function runningOf(state: RegistryState, claim: ClaimRecord): MotionHandle {
  const handles = [...state.visible.values()].flatMap((visible) =>
    visible.owner === claim &&
    visible.start &&
    visible.transition !== undefined &&
    runningPlay(visible.transition)
      ? [visible.transition.handle]
      : [],
  );
  return composeHandles(handles);
}

/** Whether an animation runs or is paused: one that has ended or was cancelled is never restarted by a command. */
function isRunning(animation: Animation): boolean {
  return animation.playState === 'running' || animation.playState === 'paused';
}

/**
 * The handle of a claim: its span is the timing of its transitions. Its commands reach the transitions that run now, and no other: a
 * transition that has reached its hold, or was stopped, is not restarted. `reverse` does nothing. `cancel` releases the claim with
 * every channel at once, so that it leaves nothing.
 */
function handleOf(state: RegistryState, claim: ClaimRecord): MotionHandle {
  const span = composeHandles(claim.starts);
  return {
    backend: span.backend,
    get delay() {
      return span.delay;
    },
    get duration() {
      return span.duration;
    },
    get currentTime() {
      return span.currentTime;
    },
    finished: claim.outcome.promise,
    get velocity() {
      return span.velocity;
    },
    play: () => runningOf(state, claim).play(),
    pause: () => runningOf(state, claim).pause(),
    reverse: () => undefined,
    seek: (timeMs) => runningOf(state, claim).seek(timeMs),
    cancel: () => {
      working(state, () => releaseOn(state, claim, 'cancel'));
    },
  };
}

/** The claims a registry lists, channel by channel. */
function viewsOf(state: RegistryState): ClaimView[] {
  return state.claims.flatMap((claim) =>
    [...channelSetOf(claim)].map((channel) => ({
      channel,
      level: claim.level,
      source: claim.source.name,
      top: topOn(state, propertyOf(channel)) === claim,
      owner: claim.source.owner,
    })),
  );
}

/** The plan of a claim that has no timing of its own: a legacy claim, which its binding times. */
const NO_PLAN: TimingPlan = { groups: [], delay: 0, scale: 1 };

/** The elements reported in development for an animation cancelled from outside: once per element. */
const reportedOutside = new WeakSet<MotionElement>();

/**
 * Development: reports once per element that an animation of a claim was cancelled from outside the registry, so that the claim is
 * cancelled. A detached element is not reported: its animations are cancelled with it.
 */
function reportOutside(element: MotionElement, name: string): void {
  if (!__MOTION_CHECKS__ || !element.isConnected) return;
  if (reportedOutside.has(element)) return;
  reportedOutside.add(element);
  console.warn(
    '[@udixio/motion] an animation of ' +
      name +
      ' was cancelled from outside the registry: its claim is cancelled.',
  );
}

/**
 * Stops a visible that the registry did not stop: an animation cancelled from outside, by a script of the page or by a test. Its claim
 * loses the property, as `handle.cancel()` leaves it: nothing is created again for it, and what is under it shows at once. A kept hold
 * cancelled from outside takes both channels of its property with it.
 */
function lostOn(
  state: RegistryState,
  property: string,
  visible: Visible,
): void {
  if (state.visible.get(property) !== visible) return;
  changeAtOnce(state, channelsOfProperty(property), () =>
    lostVisibleOn(state, property, visible),
  );
}

/** The cancel of a visible from outside, made by `lostOn` through `changeAtOnce`. */
function lostVisibleOn(
  state: RegistryState,
  property: string,
  visible: Visible,
): void {
  state.visible.delete(property);
  visible.cancel();
  unlistOn(state.element, visible.listed);
  const { owner } = visible;
  if (owner === undefined) {
    settleStale(state, property);
    return;
  }
  reportOutside(state.element, owner.source.name);
  if (owner.level === CLAIM_LEVELS.kept) {
    dropKeptOn(state, property);
    return;
  }
  const done = startDone(owner, visible, false);
  giveBack(state, owner, property, 'cancel');
  if (owner.properties.size === 0) {
    leave(state, owner);
    settleClaim(owner);
    return;
  }
  if (!done) return;
  if (owner.atEnd !== undefined) endEvent(state, owner);
  settleClaim(owner);
}

/** A driver whose animation was cancelled from outside: its claim is released, as a cancel of it would, with nothing left of it. */
function lostRunOn(state: RegistryState, claim: ClaimRecord): void {
  reportOutside(state.element, claim.source.name);
  releaseOn(state, claim, 'cancel');
}

/** Cancels the animations of a driver and forgets their listings: a driver that has stopped has no animation. */
function stopRunOn(state: RegistryState, claim: ClaimRecord): void {
  const run = claim.run;
  if (run === undefined) return;
  claim.run = undefined;
  for (const animation of run.animations) animation.cancel();
  for (const listed of run.listed) unlistOn(state.element, listed);
}

/**
 * Starts the animation of a driver: on its timeline, or paused to be sought by its progress. Nothing starts without WAAPI, and a
 * timing that cannot be played starts nothing. Each of its properties is listed in development, and an animation cancelled from
 * outside cancels the driver.
 */
function startRunOn(
  state: RegistryState,
  claim: ClaimRecord,
  frames: MotionFrames,
  timeline: AnimationTimeline | null,
  range?: readonly [start: string, end: string],
): DriverRun {
  const { element } = state;
  const listed = [...claim.properties.keys()]
    .map((property) => listOn(element, property, claim.source.name))
    .filter((entry): entry is RunningStyle => entry !== undefined);
  if (!canAnimate(element)) return { animations: [], listed };
  const channels = channelSetOf(claim);
  const base = driverBase(state, claim);
  let run: DriverRun;
  if (timeline !== null) {
    const keyframes = toWaapiKeyframes(frames, channels, base);
    const animation = element.animate(keyframes, {
      easing: 'linear',
      fill: 'both',
      timeline,
      ...(range !== undefined && { rangeStart: range[0], rangeEnd: range[1] }),
    });
    run = { animations: [animation], listed };
  } else {
    const played = playPlan(element, frames, channels, claim.plan, {
      base,
      from: 'first',
    });
    if (played.animations.length === 0) {
      played.handle.cancel();
      return { animations: [], listed };
    }
    for (const animation of played.animations) animation.pause();
    run = {
      animations: played.animations,
      listed,
      seekMs: played.handle.duration,
    };
  }
  for (const animation of run.animations)
    animation.addEventListener('cancel', () => {
      if (claim.run === run) working(state, () => lostRunOn(state, claim));
    });
  return run;
}

/**
 * Seeks a paused driver to a progress from 0 to 1 of its length. A driver on a timeline is driven by it, and a stopped one has nothing
 * to seek.
 */
function seekRunOn(run: DriverRun | undefined, progress: number): void {
  if (run?.seekMs === undefined) return;
  const at = Math.min(Math.max(progress, 0), 1) * run.seekMs;
  for (const animation of run.animations) animation.currentTime = at;
}

/**
 * Lifts what shows above a driver on its properties, before the driver reads its base: a state's hold or transition, and an exit's hold,
 * where that claim is the top. A transition is cancelled, not finished, so that the base holds none of its values. The holds lifted are
 * created again above the driver's animation (`driveOn`). An event's transition keeps playing where it is.
 */
function liftAboveDriver(
  state: RegistryState,
  frames: MotionFrames,
): { owner: ClaimRecord; property: string }[] {
  const lifted: { owner: ClaimRecord; property: string }[] = [];
  for (const property of new Set([...channelsOf(frames)].map(propertyOf))) {
    const visible = state.visible.get(property);
    const owner = visible?.owner;
    if (visible === undefined || owner === undefined) continue;
    if (owner.level <= CLAIM_LEVELS.driver || topOn(state, property) !== owner)
      continue;
    if (owner.atEnd !== undefined && visible.transition !== undefined) continue;
    state.visible.delete(property);
    visible.cancel();
    unlistOn(state.element, visible.listed);
    if (startDone(owner, visible, true)) settleClaim(owner);
    lifted.push({ owner, property });
  }
  return lifted;
}

/**
 * Starts a driver: its frames, on its timeline or sought by its progress. The holds above its properties are lifted before its base is
 * read, and created again above its animation. No claim above it stops it.
 */
function driveOn(
  state: RegistryState,
  source: ClaimSource,
  frames: readonly StyleKeyframe[],
  timeline: AnimationTimeline | null,
  range?: readonly [start: string, end: string],
): DrivenClaim {
  return changeAtOnce(state, channelsOf(frames), () =>
    driveClaimOn(state, source, frames, timeline, range),
  );
}

/** The start of a driver, made by `driveOn` through `changeAtOnce`: its holds are lifted, and made again above it. */
function driveClaimOn(
  state: RegistryState,
  source: ClaimSource,
  frames: readonly StyleKeyframe[],
  timeline: AnimationTimeline | null,
  range?: readonly [start: string, end: string],
): DrivenClaim {
  const read = readKeyframes(frames);
  const lifted = liftAboveDriver(state, read);
  const claim = recordOf(
    state,
    source,
    read,
    planTiming(read, { contract: 'driver', scale: 1 }),
  );
  claim.runs = true;
  state.claims.push(claim);
  claim.run = startRunOn(state, claim, read, timeline, range);
  for (const property of claim.properties.keys())
    holdAgainAbove(state, property, claim);
  for (const { owner, property } of lifted)
    state.visible.set(
      property,
      heldVisible(
        state,
        owner,
        property,
        holdKeyframeOn(state, owner, property, baseAt(state, owner, property)),
      ),
    );
  return {
    seek: (progress) => seekRunOn(claim.run, progress),
    stop: () => {
      working(state, () => releaseOn(state, claim, 'end'));
    },
  };
}

/**
 * Creates again, above an animation the registry does not own, the hold that the top claim shows on a property: the animation created under
 * it last would otherwise be the one seen. A state's transition that runs above it is settled in this task: it is finished, and its hold is
 * created above it, at its frame. An event's transition keeps playing.
 */
function holdAgainAbove(
  state: RegistryState,
  property: string,
  under: ClaimRecord,
): void {
  changeAtOnce(state, channelsOfProperty(property), () =>
    holdAgainAboveOn(state, property, under),
  );
}

/** The hold above an animation the registry does not own, made by `holdAgainAbove` through `changeAtOnce`. */
function holdAgainAboveOn(
  state: RegistryState,
  property: string,
  under: ClaimRecord,
): void {
  const visible = state.visible.get(property);
  const owner = visible?.owner;
  if (visible === undefined || owner === undefined) return;
  if (compareClaims(owner, under) <= 0 || topOn(state, property) !== owner)
    return;
  if (visible.transition !== undefined) {
    if (owner.atEnd !== undefined) return;
    finishPlay(visible.transition);
  }
  replaceVisible(
    state,
    property,
    () =>
      heldVisible(
        state,
        owner,
        property,
        holdKeyframeOn(state, owner, property, baseAt(state, owner, property)),
      ),
    false,
    true,
  );
}

/**
 * The record of a claim that something else animates: it runs by itself, holds whole properties, and ends on nothing of its own. It
 * keeps no frame: what its binding leaves inline is the element's own style, which a base is read from (spec §5.2).
 * @param state - The registry of the element.
 * @param source - The source of the claim.
 * @param channels - The channels it animates: each one's property is claimed whole.
 * @returns The record, not yet listed.
 */
function externalRecordOf(
  state: RegistryState,
  source: ClaimSource,
  channels: Iterable<Channel>,
): ClaimRecord {
  const sequence = state.nextSequence++;
  const properties = new Map<string, Set<Channel>>();
  for (const property of new Set([...channels].map(propertyOf)))
    properties.set(property, new Set(channelsOfProperty(property)));
  return {
    source,
    level: source.level,
    order: source.order ?? sequence,
    sequence,
    frames: [{}],
    plan: NO_PLAN,
    based: new Set(),
    properties,
    pending: 0,
    played: false,
    starts: [],
    outcome: pendingOutcome(state.queue),
    released: false,
    runs: true,
    external: true,
    shown: new Set(),
  };
}

/**
 * Swaps a state's transition, which ended under a higher external animation, for its hold once the state is the top again. Until then the
 * transition fills, persisted, and shows its frame. A transition the page cancelled meanwhile loses the property.
 */
function swapFinishedOn(state: RegistryState, property: string): void {
  const visible = state.visible.get(property);
  if (visible === undefined || visible.transition === undefined) return;
  if (visible.start) return;
  const { owner, transition } = visible;
  if (owner === undefined || owner.atEnd !== undefined) return;
  if (
    transition.tweened === undefined &&
    transition.animations.some((animation) => animation.playState === 'idle')
  ) {
    lostOn(state, property, visible);
    return;
  }
  if (topOn(state, property) !== owner) return;
  if (!endedPlay(transition)) return;
  replaceVisible(
    state,
    property,
    () =>
      heldVisible(
        state,
        owner,
        property,
        holdKeyframeOn(state, owner, property, baseAt(state, owner, property)),
      ),
    false,
    true,
  );
}

/**
 * Releases a claim that something else animates (spec §5.2). A property that has a visible keeps it, which already shows what is under it, unless that visible is a
 * transition which ended under the claim: it becomes its hold (`swapFinishedOn`). Any other property the claim was the top of shows what
 * is under it, as an end does.
 */
function releaseExternalOn(state: RegistryState, claim: ClaimRecord): void {
  changeAtOnce(state, propertyChannelsOf(claim), () =>
    releaseExternalClaimOn(state, claim),
  );
}

/** The release of an external claim, made by `releaseExternalOn` through `changeAtOnce`. */
function releaseExternalClaimOn(
  state: RegistryState,
  claim: ClaimRecord,
): void {
  const seen = [...claim.properties.keys()].filter(
    (property) => topOn(state, property) === claim,
  );
  leave(state, claim);
  for (const property of seen) {
    if (state.visible.has(property)) {
      swapFinishedOn(state, property);
      continue;
    }
    replaceVisible(
      state,
      property,
      () => returnOn(state, claim, property, 'end', new Set(), []),
      false,
    );
  }
}

/**
 * A claim that something else animates (`ClaimRegistry.external`), listed until the returned release. Its animations, when it gives
 * them, are new: a hold above them is created again, since the animation created under it last would be the one seen (spec §3.4).
 * Its release shows what is under it (spec §5.2), and nothing of it is kept.
 * @param state - The registry of the element.
 * @param source - The source of the claim.
 * @param channels - The channels it animates.
 * @param animations - The animations it runs now, when it gives them.
 * @returns The release of the claim: a second call does nothing.
 */
function externalOn(
  state: RegistryState,
  source: ClaimSource,
  channels: Iterable<Channel>,
  animations?: () => readonly Animation[],
): () => void {
  const record = externalRecordOf(state, source, channels);
  state.claims.push(record);
  if ((animations?.() ?? []).length > 0)
    for (const property of record.properties.keys())
      holdAgainAbove(state, property, record);
  return () => {
    if (record.released) return;
    working(state, () => releaseExternalOn(state, record));
  };
}

/**
 * Finishes at once the transitions of the states, and their returns, that write one of the given channels. An event keeps playing and
 * its end is not applied early; holds and drivers stay as they are. Returns the velocity of each channel of the transitions it finishes,
 * read before they end: a state tween's transition has one, and a transition the registry played itself has none (spec §9.2, point 5).
 */
function settleOn(
  state: RegistryState,
  channels: Iterable<Channel>,
): SettledVelocities {
  const wanted = new Set(channels);
  const velocities: SettledVelocities = {};
  for (const [property, visible] of state.visible) {
    if (visible.transition === undefined || visible.owner?.atEnd !== undefined)
      continue;
    if (
      ![...channelsOfProperty(property)].some((channel) => wanted.has(channel))
    )
      continue;
    Object.assign(velocities, velocityOfPlay(visible.transition, property));
    finishPlay(visible.transition);
    // The hold takes the transition's place now: the reaction to `finished` would create it after an animation the caller makes
    // above it, which would hide that animation (spec §3.9).
    onTransitionEnd(state, property, visible, 'finished');
  }
  return velocities;
}

/**
 * The velocity of each channel of a property that a transition plays, per second of real time, read from the handle of the state tween
 * that played it. Nothing when the registry played the transition itself, or when the handle reads no velocity of the property.
 * @param played - The transition.
 * @param property - The property it animates.
 * @returns The velocity of each channel of the property.
 */
function velocityOfPlay(
  played: PlayedAnimations,
  property: string,
): SettledVelocities {
  const velocity = played.tweened?.handle.velocity;
  const components =
    velocity?.source === 'exact' ? velocity.components?.[property] : undefined;
  const velocities: SettledVelocities = {};
  if (components === undefined) return velocities;
  channelsOfProperty(property).forEach((channel, index) => {
    const value = components[index];
    if (value !== undefined) velocities[channel] = value;
  });
  return velocities;
}
