import { NEUTRAL_AXIS_BASE, readAxisBase, type AxisBase } from './axis-base.js';
import { composeHandles, settledHandle } from './compose.js';
import type { MotionElement, MotionHandle } from './contract.js';
import {
  channelsOf,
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
  type PlayedAnimations,
} from './player.js';
import {
  checkSources,
  listRunning,
  unlistRunning,
  type RunningStyle,
} from './slots.js';
import type { TimingGroup, TimingPlan } from './timing-plan.js';

/**
 * The level of each kind of claim on a channel (spec §3.4). On one channel the higher level is the one seen; at one level, the
 * claim that started, or was attached, later.
 */
export const CLAIM_LEVELS = {
  kept: 2,
  driver: 3,
  state: 4,
  hover: 5,
  focus: 6,
  press: 7,
  event: 8,
  presence: 9,
} as const;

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
}

/** A claim as the registry lists it: once for each channel it writes. */
export interface ClaimView {
  readonly channel: Channel;
  readonly level: number;
  readonly source: string;
  /** Whether it is the one seen on its channel. */
  readonly top: boolean;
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
   * transition; until step 4/8 it is all or nothing per property.
   */
  release(options?: { atOnce?: Iterable<Channel> }): MotionHandle;
}

/** An event's play, as the registry plays it. */
export interface PlayedClaim {
  readonly handle: MotionHandle;
}

/** A driver's animation, sought by its progress. */
export interface DrivenClaim {
  seek(progress: number): void;
  stop(): void;
}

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
    options?: { atOnce?: Iterable<Channel> },
  ): HeldClaim;
  /** Event contract: play the frames, then end as `atEnd` says (`'hold'` is the exit of a presence). */
  play(
    source: ClaimSource,
    frames: readonly StyleKeyframe[],
    plan: TimingPlan,
    atEnd: 'release' | 'keep' | 'hold',
  ): PlayedClaim;
  /** Driver contract: an animation on a timeline, or paused and sought. */
  drive(
    source: ClaimSource,
    frames: readonly StyleKeyframe[],
    timeline: AnimationTimeline | null,
  ): DrivenClaim;
  /** A claim that something else animates, such as a legacy binding. Returns its release. */
  external(source: ClaimSource, channels: Iterable<Channel>): () => void;
  /** Finishes at once every transition that runs on the given channels. */
  settle(channels: Iterable<Channel>): void;
  /** The claims, channel by channel. */
  claims(): readonly ClaimView[];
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

/** A verb of the registry that is not implemented yet: it throws, and says which verb. */
function notImplemented(verb: string): never {
  throw new Error(`claims.${verb} is not implemented yet`);
}

/** The outcome of a claim's hold: settled once, by the first result given. */
interface Outcome {
  readonly promise: Promise<'finished' | 'cancelled'>;
  settle(result: 'finished' | 'cancelled'): void;
}

/** An outcome not settled yet. */
function pendingOutcome(): Outcome {
  let settle!: (result: 'finished' | 'cancelled') => void;
  const promise = new Promise<'finished' | 'cancelled'>((resolve) => {
    settle = resolve;
  });
  return { promise, settle };
}

/** A claim the registry holds: the frames it shows, its plan, the axis base it started with, and the channels it writes. */
interface ClaimRecord extends ClaimEntry {
  readonly source: ClaimSource;
  readonly frames: MotionFrames;
  readonly plan: TimingPlan;
  readonly base: AxisBase;
  /** Every channel it writes. */
  readonly channels: ReadonlySet<Channel>;
  /** The channels it writes, by the property they write. */
  readonly properties: ReadonlyMap<string, ReadonlySet<Channel>>;
  /** The transitions it started that have not reached their hold yet. */
  pending: number;
  /** The transitions it started: their timing is the span of its handle. */
  readonly starts: MotionHandle[];
  readonly outcome: Outcome;
  released: boolean;
}

/** The animation a registry shows on a property: the top claim's transition or hold, or a return to rest. */
interface Visible {
  /** The claim whose frame it shows; none for a return to rest. */
  readonly owner: ClaimRecord | undefined;
  /** Whether it is the transition the owner starts with: the owner's outcome waits for it. */
  readonly start: boolean;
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
}

/** The registry of an element: the state its claims share, and the functions of `ClaimRegistry` over it. */
function registryOf(element: MotionElement): ClaimRegistry {
  const state: RegistryState = {
    element,
    claims: [],
    visible: new Map(),
    nextSequence: 0,
  };
  return {
    hold: (source, frames, plan, options = {}) =>
      holdOn(state, source, frames, plan, new Set(options.atOnce)),
    play: () => notImplemented('play'),
    drive: () => notImplemented('drive'),
    external: () => notImplemented('external'),
    settle: () => notImplemented('settle'),
    claims: () => viewsOf(state),
  };
}

/** The channels a claim writes on one property. */
function channelsOn(
  claim: ClaimRecord,
  property: string,
): ReadonlySet<Channel> {
  return claim.properties.get(property) ?? new Set();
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

/** The keyframe a claim holds on a property: its last frame, written with the axis base it started with. */
function heldFrameOn(claim: ClaimRecord, property: string): Keyframe {
  const last = claim.frames[claim.frames.length - 1];
  return toWaapiKeyframes([last], channelsOn(claim, property), claim.base)[0];
}

/** The channels that move an axis: their keyframes are written from the axis base of the element. */
const AXIS_CHANNELS: ReadonlySet<Channel> = new Set([
  'x',
  'y',
  'scaleX',
  'scaleY',
]);

/** A claim as the registry keeps it: its channels grouped by property, and its outcome pending. */
function recordOf(
  state: RegistryState,
  source: ClaimSource,
  frames: MotionFrames,
  plan: TimingPlan,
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
  // The axis base is read only when an axis channel needs it.
  const needsAxis = [...channels].some((channel) => AXIS_CHANNELS.has(channel));
  return {
    source,
    level: source.level,
    order: source.order ?? sequence,
    sequence,
    frames,
    plan,
    base: needsAxis ? readAxisBase(state.element) : NEUTRAL_AXIS_BASE,
    channels,
    properties,
    pending: 0,
    starts: [],
    outcome: pendingOutcome(),
    released: false,
  };
}

/**
 * The plan of a return: each channel moves on the timing of the first plan that plays it, so the stopping claim's own timing comes
 * before the one it returns to. The scale is the stopping claim's, and a return has no delay.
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
    const timing = plans
      .flatMap((plan) => plan.groups)
      .find((group) => group.channels.has(channel))?.timing;
    if (timing === undefined) continue;
    const key = typeof timing === 'string' ? timing : JSON.stringify(timing);
    const group = groups.get(key) ?? { channels: new Set<Channel>(), timing };
    group.channels.add(channel);
    groups.set(key, group);
  }
  return { groups: [...groups.values()], delay: 0, scale: plans[0].scale };
}

/** A hold of a keyframe on a property, created now: the value it shows is the one it holds. */
function heldVisible(
  state: RegistryState,
  owner: ClaimRecord | undefined,
  property: string,
  keyframe: Keyframe,
): Visible {
  const hold = holdKeyframe(state.element, keyframe);
  return {
    owner,
    start: false,
    transition: undefined,
    listed: listOn(state.element, property, sourceName(owner)),
    cancel: hold.cancel,
  };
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
  const animated = played.animations.length > 0;
  const visible: Visible = {
    owner,
    start: start && animated,
    transition: animated ? played : undefined,
    listed: listOn(state.element, property, sourceName(owner)),
    cancel: () => played.handle.cancel(),
  };
  if (animated) {
    void played.handle.finished.then((result) =>
      onTransitionEnd(state, property, visible, result),
    );
  }
  return visible;
}

/**
 * What a transition does when it ends. A return to rest leaves nothing. A claim's transition reaches its hold: the hold is created
 * first, then the transition is cancelled, in this task, so no frame shows anything else.
 */
function onTransitionEnd(
  state: RegistryState,
  property: string,
  visible: Visible,
  result: 'finished' | 'cancelled',
): void {
  if (result !== 'finished' || state.visible.get(property) !== visible) return;
  const { owner } = visible;
  if (owner === undefined) {
    state.visible.delete(property);
    stopVisible(state.element, visible);
    return;
  }
  const hold = holdKeyframe(state.element, heldFrameOn(owner, property));
  visible.cancel();
  state.visible.set(property, {
    owner,
    start: false,
    transition: undefined,
    listed: visible.listed,
    cancel: hold.cancel,
  });
  if (visible.start) {
    owner.pending -= 1;
    if (owner.pending === 0) owner.outcome.settle('finished');
  }
}

/**
 * Removes a visible: what it shows is cancelled and no longer listed. A claim's own transition that has not reached its hold
 * settles the claim's outcome: `'cancelled'`, unless its animations had already finished.
 */
function stopVisible(element: MotionElement, visible: Visible): void {
  const reached =
    visible.transition?.animations.every(
      (animation) => animation.playState === 'finished',
    ) ?? false;
  visible.cancel();
  unlistOn(element, visible.listed);
  if (visible.start && visible.owner !== undefined) {
    visible.owner.outcome.settle(reached ? 'finished' : 'cancelled');
  }
}

/**
 * Makes the visible of a property the one that `create` builds, and removes the one it had. With WAAPI the new one is built first,
 * so that it reads the value the old one shows; without WAAPI the old one goes first, since the new one writes inline.
 */
function replaceVisible(
  state: RegistryState,
  property: string,
  create: () => Visible | undefined,
): void {
  const previous = state.visible.get(property);
  let next: Visible | undefined;
  if (canAnimate(state.element)) {
    next = create();
    if (previous !== undefined) stopVisible(state.element, previous);
  } else {
    if (previous !== undefined) stopVisible(state.element, previous);
    next = create();
  }
  state.visible.delete(property);
  if (next !== undefined) state.visible.set(property, next);
}

/**
 * The animation a claim shows on a property when it becomes the top there: a transition from the values shown now to its frame,
 * or a hold at once when every channel of the claim changes at once.
 */
function startOn(
  state: RegistryState,
  claim: ClaimRecord,
  property: string,
  atOnce: ReadonlySet<Channel>,
): Visible {
  const channels = channelsOn(claim, property);
  if (allAtOnce(channels, atOnce)) {
    return heldVisible(state, claim, property, heldFrameOn(claim, property));
  }
  const played = playPlan(state.element, claim.frames, channels, claim.plan, {
    base: claim.base,
    from: 'current',
  });
  const visible = transitionVisible(state, claim, property, played, true);
  if (visible.start) {
    claim.pending += 1;
    claim.starts.push(played.handle);
  }
  return visible;
}

/**
 * What a property shows when its top claim stops: the frame of the claim now on top, reached by a transition, or, when nothing is
 * under the stopping claim, the underlying value, reached by a live end. Nothing is written when the channels change at once.
 */
function returnOn(
  state: RegistryState,
  stopping: ClaimRecord,
  property: string,
  atOnce: ReadonlySet<Channel>,
  returns: MotionHandle[],
): Visible | undefined {
  const under = stackOn(state, property);
  const aim = handBackAim(
    under.map((claim) => ({ level: claim.level, runs: false })),
  );
  const instant = allAtOnce(channelsOn(stopping, property), atOnce);
  if ((aim === 'state' || aim === 'kept') && under.length > 0) {
    const target = under[0];
    if (instant)
      return heldVisible(
        state,
        target,
        property,
        heldFrameOn(target, property),
      );
    const targetChannels = channelsOn(target, property);
    const played = playPlan(
      state.element,
      target.frames,
      targetChannels,
      returnPlan(targetChannels, [stopping.plan, target.plan]),
      { base: target.base, from: 'current' },
    );
    return returnedVisible(state, target, property, played, returns);
  }
  if (instant) return undefined;
  const channels = channelsOn(stopping, property);
  const played = playPlan(
    state.element,
    stopping.frames,
    channels,
    returnPlan(channels, [stopping.plan]),
    { base: stopping.base, from: 'current', liveEnd: true },
  );
  return returnedVisible(state, undefined, property, played, returns);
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
  console.warn(
    `[@udixio/motion] under ${source.name}: ${unshown.join(', ')} ${one ? 'is' : 'are'} not in the last keyframe, so the state never shows ${one ? 'it' : 'them'}.`,
  );
}

/**
 * Starts a claim: it is the top on each property it writes, or it is covered there. A covered property gets no animation, and its
 * frame is only recorded. Only the last keyframe is claimed.
 */
function holdOn(
  state: RegistryState,
  source: ClaimSource,
  keyframes: readonly StyleKeyframe[],
  plan: TimingPlan,
  atOnce: ReadonlySet<Channel>,
): HeldClaim {
  const read = readKeyframes(keyframes);
  const last = read[read.length - 1];
  if (__MOTION_CHECKS__) reportUnshown(source, keyframes, last);
  const claim = recordOf(state, source, readKeyframes([last]), plan);
  state.claims.push(claim);
  for (const [property] of claim.properties) {
    if (topOn(state, property) !== claim) continue;
    replaceVisible(state, property, () =>
      startOn(state, claim, property, atOnce),
    );
  }
  if (claim.pending === 0) claim.outcome.settle('finished');
  return heldOf(state, claim);
}

/**
 * Releases a claim: each property it was the top of shows what is under it, and the claim leaves the registry. Its outcome settles
 * `'cancelled'` unless it had reached its hold.
 */
function releaseOn(
  state: RegistryState,
  claim: ClaimRecord,
  atOnce: ReadonlySet<Channel>,
): MotionHandle {
  if (claim.released) return settledHandle();
  claim.released = true;
  const seen = [...claim.properties.keys()].filter(
    (property) => topOn(state, property) === claim,
  );
  state.claims = state.claims.filter((other) => other !== claim);
  const returns: MotionHandle[] = [];
  for (const property of seen) {
    replaceVisible(state, property, () =>
      returnOn(state, claim, property, atOnce, returns),
    );
  }
  claim.outcome.settle('cancelled');
  return returns.length > 0 ? composeHandles(returns) : settledHandle();
}

/** The handle of the transitions of a claim that run now: the only ones its commands reach. */
function runningOf(state: RegistryState, claim: ClaimRecord): MotionHandle {
  const handles = [...state.visible.values()].flatMap((visible) =>
    visible.owner === claim &&
    visible.start &&
    visible.transition !== undefined &&
    visible.transition.animations.every(isRunning)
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
 * The held claim a hold returns. Its span is the timing of its transitions. Its commands reach the transitions that run now, and no
 * other: a transition that has reached its hold, or was stopped, is not restarted. `reverse` does nothing. `cancel` releases the claim
 * with every channel at once, so that it leaves nothing.
 */
function heldOf(state: RegistryState, claim: ClaimRecord): HeldClaim {
  const span = composeHandles(claim.starts);
  return {
    handle: {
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
        releaseOn(state, claim, new Set(claim.channels));
      },
    },
    release: (options = {}) => releaseOn(state, claim, new Set(options.atOnce)),
  };
}

/** The claims a registry lists, channel by channel. */
function viewsOf(state: RegistryState): ClaimView[] {
  return state.claims.flatMap((claim) =>
    [...claim.channels].map((channel) => ({
      channel,
      level: claim.level,
      source: claim.source.name,
      top: topOn(state, propertyOf(channel)) === claim,
    })),
  );
}
