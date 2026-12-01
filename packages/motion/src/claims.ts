import { CLAIM_LEVELS } from './built-in-triggers.js';
import { composeHandles, settledHandle } from './compose.js';
import { AXIS_CHANNELS } from './axes.js';
import type { MotionElement, MotionHandle } from './contract.js';
import {
  channelsOf,
  clearedChannelsOf,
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
  valuesNow,
  type CarriedValues,
  type PlayedAnimations,
} from './player.js';
import type { RunningStyle } from './slots.js';
import { planTiming, type TimingPlan } from './timing-plan.js';
import type {
  ClaimSource,
  ClaimView,
  ClaimListeners,
  HeldClaim,
  PlayedClaim,
  DrivenClaim,
  SettledVelocities,
  ClaimRegistry,
} from './claims/types.js';
import { compareClaims, handBackAim, returnPlan } from './claims/order.js';
import {
  pendingOutcome,
  type AtEnd,
  type Stop,
  type DriverRun,
  type ClaimRecord,
  type Visible,
  type RegistryState,
  working,
  recordOf,
  leave,
  settleExit,
} from './claims/state.js';
import {
  channelsOn,
  channelSetOf,
  stackOn,
  topOn,
  lastFrameOf,
  endChannelsOn,
  channelsOfProperty,
  isStateClaim,
  shownPropertiesOn,
  heldBefore,
  propertyChannelsOf,
} from './claims/stacks.js';
import {
  shownFrameOn,
  holdKeyframeOn,
  completedFrames,
  staleOn,
  markStale,
  baseAt,
  driverBase,
  rebaseOn,
  settleStale,
} from './claims/frames.js';
import {
  sourceName,
  listOn,
  unlistOn,
  endsAwayFromRest,
  reportAway,
  reportUnshown,
  reportOutside,
} from './claims/reports.js';
import {
  allAtOnce,
  changesAtOnce,
  flyingOn,
  changeAtOnce,
} from './claims/at-once.js';
import {
  startDone,
  settleClaim,
  cancelVisible,
  endedOn,
  runsOf,
  endedPlay,
  finishPlay,
  tweenUse,
  reachedOn,
  persistTransition,
  runningOf,
  stopRunOn,
  velocityOfPlay,
} from './claims/animations.js';
import { keepOn, coverEvent, dropKeptOn } from './claims/kept.js';

export { CLAIM_LEVELS };

export type {
  ClaimSource,
  ClaimView,
  ClaimOutcome,
  SettleListener,
  ClaimListeners,
  HeldClaim,
  PlayedClaim,
  DrivenClaim,
  SettledVelocities,
  ClaimRegistry,
} from './claims/types.js';
export type { ClaimEntry, HandBackAim } from './claims/order.js';
export { compareClaims, handBackAim } from './claims/order.js';
export { channelsOfProperty } from './claims/stacks.js';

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
