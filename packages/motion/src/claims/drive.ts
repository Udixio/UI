import { CLAIM_LEVELS } from '../built-in-triggers.js';
import { splitKeyframes } from '../channel-split.js';
import {
  channelsOf,
  readKeyframes,
  toWaapiKeyframes,
  writesProperty,
  type MotionFrames,
  type StyleKeyframe,
} from '../keyframes.js';
import { canAnimate, playPlan } from '../player.js';
import type { RunningStyle } from '../slots.js';
import { planTiming } from '../timing-plan.js';
import type { ClaimSource, DrivenClaim } from './types.js';
import {
  type DriverRun,
  type ClaimRecord,
  type RegistryState,
  keyOf,
  working,
  recordOf,
} from './state.js';
import { channelSetOf, topOn } from './stacks.js';
import { holdKeyframeOn, baseAt, driverBase, shapeOf } from './frames.js';
import { listOn, unlistOn, reportOutside } from './reports.js';
import { changeAtOnce } from './at-once.js';
import { startDone, settleClaim } from './animations.js';
import { heldVisible, releaseOn } from './lifecycle.js';
import { holdAgainAbove } from './start.js';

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
  const shape = shapeOf(state, claim);
  let run: DriverRun;
  if (timeline !== null) {
    const keyframes = splitKeyframes(
      toWaapiKeyframes(frames, channels, base, shape),
      channels,
      state.split,
    );
    if (!keyframes.some(writesProperty)) return { animations: [], listed };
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
      shape,
      split: state.split,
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
  for (const property of new Set(
    [...channelsOf(frames)].map((channel) => keyOf(state, channel)),
  )) {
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
export function driveOn(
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
