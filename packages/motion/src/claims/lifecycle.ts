import { CLAIM_LEVELS } from '../built-in-triggers.js';
import { composeHandles, settledHandle } from '../compose.js';
import type { MotionHandle } from '../contract.js';
import {
  clearedChannelsOf,
  readKeyframes,
  type Channel,
} from '../keyframes.js';
import {
  canAnimate,
  holdKeyframe,
  playPlan,
  valuesNow,
  type CarriedValues,
  type PlayedAnimations,
} from '../player.js';
import type { RunningStyle } from '../slots.js';
import type { ClaimListeners } from './types.js';
import { handBackAim, returnPlan } from './order.js';
import {
  type Stop,
  type ClaimRecord,
  type Visible,
  type RegistryState,
  keyOf,
  working,
  leave,
  settleExit,
} from './state.js';
import {
  channelsOn,
  stackOn,
  topOn,
  lastFrameOf,
  endChannelsOn,
  channelsOfProperty,
  isStateClaim,
  shownChannelsOn,
  heldBefore,
  propertyChannelsOf,
} from './stacks.js';
import {
  shownFrameOn,
  holdKeyframeOn,
  staleOn,
  markStale,
  baseAt,
  rebaseOn,
  settleStale,
  shapeOf,
} from './frames.js';
import {
  sourceName,
  listOn,
  unlistOn,
  endsAwayFromRest,
  reportAway,
  reportOutside,
} from './reports.js';
import { changesAtOnce, changeAtOnce } from './at-once.js';
import {
  startDone,
  settleClaim,
  cancelVisible,
  endedOn,
  runsOf,
  tweenUse,
  reachedOn,
  persistTransition,
  stopRunOn,
} from './animations.js';
import { keepOn, coverEvent, dropKeptOn } from './kept.js';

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
  // The callback runs on a later cancel event, never inside holdKeyframe: visible is declared once the hold exists.
  const hold = holdKeyframe(state.element, keyframe, () => {
    working(state, () => lostOn(state, property, visible));
  });
  const visible: Visible = {
    owner,
    start: false,
    transition: undefined,
    listed,
    cancel: hold.cancel,
  };
  return visible;
}

/** A hold of a keyframe on a property, created now: the value it shows is the one it holds. */
export function heldVisible(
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
export function transitionVisible(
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
    listed: listOn(
      state.element,
      property,
      sourceName(owner),
      // A manual play (`animateStyle`) is listed with the cancel of its transition: the component's own motion, which can stop it.
      owner?.source.level === CLAIM_LEVELS.event &&
        owner.source.owner === undefined
        ? () => played.handle.cancel()
        : undefined,
    ),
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
export function onTransitionEnd(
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
export function settleReplaced(state: RegistryState, visible: Visible): void {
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
export function replaceVisible(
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

/** Removes the kept claim of a channel and shows what is under it, at once. */
function releaseKept(state: RegistryState, channel: Channel): void {
  const kept = state.claims.find(
    (claim) =>
      claim.level === CLAIM_LEVELS.kept &&
      claim.properties.get(keyOf(state, channel))?.has(channel) === true,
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
export function endEvent(state: RegistryState, claim: ClaimRecord): void {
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
    claim.atEnd === 'release'
      ? shownChannelsOn(state, claim)
      : new Set<Channel>();
  releaseOn(state, claim, 'end');
  if (
    __MOTION_CHECKS__ &&
    claim.atEnd === 'release' &&
    endsAwayFromRest(state, claim, shown)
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
export function returnOn(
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
        shape: shapeOf(state, target),
        split: state.split,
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
      shape: shapeOf(state, stopping),
      split: state.split,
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
export function releaseOn(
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

/**
 * Stops a visible that the registry did not stop: an animation cancelled from outside, by a script of the page or by a test. Its claim
 * loses the property, as `handle.cancel()` leaves it: nothing is created again for it, and what is under it shows at once. A kept hold
 * cancelled from outside takes both channels of its property with it.
 */
export function lostOn(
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
