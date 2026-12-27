import { CLAIM_LEVELS } from '../built-in-triggers.js';
import { expectClaim, splitKeyframes } from './split-port.js';
import {
  channelsOf,
  readKeyframes,
  toWaapiKeyframes,
  writesProperty,
  type MotionFrames,
  type StyleKeyframe,
} from '../keyframes.js';
import { canAnimate, playPlan } from '../player.js';
import { planTiming, type Repeat, type TimingPlan } from '../timing-plan.js';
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
import { reportOutside } from './reports.js';
import { changeAtOnce } from './at-once.js';
import { startDone, settleClaim } from './animations.js';
import { heldVisible, releaseOn } from './lifecycle.js';
import { holdAgainAbove } from './start.js';

/** A driver whose animation was cancelled from outside: its claim is released, as a cancel of it would, with nothing left of it. */
function lostRunOn(state: RegistryState, claim: ClaimRecord): void {
  reportOutside(state.element, claim.source.name);
  releaseOn(state, claim, 'cancel');
}

/** The repeat of a driver that runs over a period: it goes on for ever, forward. */
const FOREVER: Repeat = { iterations: Infinity, alternate: false };

/**
 * Starts the animation of a driver: on its timeline, paused to be sought by its progress, or, over its period, running on the document
 * timeline. Nothing starts without WAAPI, and a timing that cannot be played starts nothing. The animation writes the axes the registry
 * splits now (spec §4.1). An animation cancelled from outside cancels the driver.
 */
function startRunOn(
  state: RegistryState,
  claim: ClaimRecord,
  frames: MotionFrames,
  timeline: AnimationTimeline | null,
  range: readonly [start: string, end: string] | undefined,
): DriverRun {
  const { element } = state;
  if (!canAnimate(element)) return { animations: [], timeline, range };
  const channels = channelSetOf(claim);
  const base = driverBase(state, claim);
  const shape = shapeOf(state, claim);
  let run: DriverRun;
  if (claim.period !== undefined) {
    const played = playPlan(
      element,
      frames,
      channels,
      { ...claim.period, repeat: FOREVER },
      { base, from: 'first', shape, split: state.split },
    );
    if (played.animations.length === 0) {
      played.handle.cancel();
      return { animations: [], timeline: null, range: undefined };
    }
    run = {
      animations: played.animations,
      timeline: null,
      range: undefined,
    };
  } else if (timeline !== null) {
    const keyframes = splitKeyframes(
      toWaapiKeyframes(frames, channels, base, shape),
      channels,
      state.split,
    );
    if (!keyframes.some(writesProperty))
      return { animations: [], timeline, range };
    const animation = element.animate(keyframes, {
      easing: 'linear',
      fill: 'both',
      timeline,
      ...(range !== undefined && { rangeStart: range[0], rangeEnd: range[1] }),
    });
    // A timeline animation is pending until a frame, and shows nothing before it. Once its timeline is active, one over the whole
    // timeline is bound to it at once, at 0 %, so that it shows the progress of the timeline in the task that made it; before that, the
    // engine binds it. An animation over a range is left to the engine: a start time set from script turns off the alignment of its
    // start with the range, and it would play from the start of the timeline instead. So a driver over a range made while its timeline
    // is active shows its element's own style for one frame, until the engine binds it at the next one.
    // Firefox gives the times of a scroll timeline as numbers and has no `CSS.percent`: the start is written as the timeline gives its time.
    if (range === undefined && timeline.currentTime !== null)
      animation.startTime =
        typeof timeline.currentTime === 'number' ? 0 : CSS.percent(0);
    run = { animations: [animation], timeline, range };
  } else {
    const played = playPlan(element, frames, channels, claim.plan, {
      base,
      from: 'first',
      shape,
      split: state.split,
    });
    if (played.animations.length === 0) {
      played.handle.cancel();
      return { animations: [], timeline, range };
    }
    for (const animation of played.animations) animation.pause();
    run = {
      animations: played.animations,
      seekMs: played.handle.duration,
      timeline,
      range,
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
 * Pauses the animations of a driver that runs over a period, where they are. A sought driver has nothing to pause.
 * @param claim - The driver.
 */
function pauseRunOn(claim: ClaimRecord): void {
  if (claim.period === undefined) return;
  for (const animation of claim.run?.animations ?? []) animation.pause();
}

/**
 * Goes on with the animations of a driver that runs over a period, from where `pauseRunOn` left them. A sought driver has nothing to resume.
 * @param claim - The driver.
 */
function resumeRunOn(claim: ClaimRecord): void {
  if (claim.period === undefined) return;
  for (const animation of claim.run?.animations ?? []) animation.play();
}

/** How many equal parts `sampleRunOn` cuts a cycle into: it reads the start of each, and the end of the last. */
const CYCLE_PARTS = 16;

/** The last point of a cycle, as a part of it: the next one is the start of the cycle after it. */
const CYCLE_END = 1 - 1e-4;

/**
 * Shows a driver that runs over a period at points spread over its cycle, and reads each of them. The animations are put back where they
 * were: one that runs keeps its start time, which is exact, and another its current time. A sought driver is not sampled.
 * @param claim - The driver.
 * @param read - Called at each point.
 */
function sampleRunOn(claim: ClaimRecord, read: () => void): void {
  if (claim.period === undefined) return;
  const animations = claim.run?.animations ?? [];
  const cycles = animations.map((animation) => {
    const { delay = 0, duration } = animation.effect?.getComputedTiming() ?? {};
    const { startTime, currentTime } = animation;
    return {
      animation,
      delay,
      length: Number(duration),
      startTime,
      currentTime,
    };
  });
  try {
    for (let part = 0; part <= CYCLE_PARTS; part++) {
      const place = Math.min(part / CYCLE_PARTS, CYCLE_END);
      for (const { animation, delay, length } of cycles)
        animation.currentTime = delay + place * length;
      read();
    }
  } finally {
    for (const { animation, startTime, currentTime } of cycles)
      if (startTime !== null) animation.startTime = startTime;
      else animation.currentTime = currentTime;
  }
}

/**
 * Makes the animations of a driver again, on the axes its property is split into or on the whole property once it merges (spec
 * §4.1). They are created at once from the driver's own frames, and the ones they replace stay until `commitRunOn`: a paused driver
 * keeps its progress, a driver over a period its phase, and a driver on a timeline is driven by it.
 * @param state - The registry of the element.
 * @param claim - The driver.
 * @returns The new run, or undefined for a driver with no run.
 */
export function renewRunOn(
  state: RegistryState,
  claim: ClaimRecord,
): DriverRun | undefined {
  const previous = claim.run;
  if (previous === undefined) return undefined;
  const run = startRunOn(
    state,
    claim,
    claim.frames,
    previous.timeline,
    previous.range,
  );
  if (run.seekMs !== undefined || claim.period !== undefined)
    carryPhaseOn(previous.animations, run.animations);
  else if (run.timeline !== null)
    bindAtOnceOn(previous.animations, run.animations);
  if (
    claim.period !== undefined &&
    previous.animations[0]?.playState === 'paused'
  )
    for (const animation of run.animations) animation.pause();
  return run;
}

/**
 * Carries the phase of the animations a renewed run replaces onto the new ones. A run that runs keeps its start time, which is exact: a
 * current time set on an animation still pending is read a frame late. A paused one keeps its current time, where it stands. All the
 * animations of a run start together, so the first one of the replaced run gives the phase of all of them.
 * @param before - The animations of the run replaced.
 * @param after - The animations of the renewed run.
 */
function carryPhaseOn(
  before: readonly Animation[],
  after: readonly Animation[],
): void {
  const [first] = before;
  if (first === undefined) return;
  for (const animation of after) {
    if (first.startTime !== null) animation.startTime = first.startTime;
    else if (first.currentTime !== null)
      animation.currentTime = first.currentTime;
  }
}

/**
 * Binds the animations of a renewed run on a timeline at the progress of the ones they replace, in the task that renews them: a new
 * timeline animation is pending until a frame, and shows nothing before it. The start time carried shows the progress at once, and the
 * play that follows hands the start back to the engine, which aligns it with the range of the animation again at the next frame, holding
 * the progress until then. A start time set from script alone would turn that alignment off, and a range that moves with the layout (a
 * view range, a length) would no longer bind the animation.
 * @param before - The animations of the run replaced.
 * @param after - The animations of the renewed run.
 */
function bindAtOnceOn(
  before: readonly Animation[],
  after: readonly Animation[],
): void {
  const startTime = before[0]?.startTime ?? null;
  // A replaced run still pending was never bound: the renewed one stays pending as well, and the engine binds it at the next frame.
  if (startTime === null) return;
  for (const animation of after) {
    animation.startTime = startTime;
    animation.play();
  }
}

/**
 * Makes a renewed run the run of its driver, and cancels the animations it replaces.
 * @param claim - The driver.
 * @param previous - The run it had.
 * @param run - The renewed run.
 */
export function commitRunOn(
  claim: ClaimRecord,
  previous: DriverRun,
  run: DriverRun,
): void {
  claim.run = run;
  for (const animation of previous.animations) animation.cancel();
}

/**
 * Cancels the animations of a renewed run that is not committed, because the split it was made for was undone.
 * @param run - The renewed run.
 */
export function discardRunOn(run: DriverRun): void {
  for (const animation of run.animations) animation.cancel();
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
  period?: TimingPlan,
): DrivenClaim {
  return changeAtOnce(state, channelsOf(frames), () =>
    driveClaimOn(state, source, frames, timeline, range, period),
  );
}

/** The start of a driver, made by `driveOn` through `changeAtOnce`: its holds are lifted, and made again above it. */
function driveClaimOn(
  state: RegistryState,
  source: ClaimSource,
  frames: readonly StyleKeyframe[],
  timeline: AnimationTimeline | null,
  range?: readonly [start: string, end: string],
  period?: TimingPlan,
): DrivenClaim {
  const read = readKeyframes(frames);
  const lifted = liftAboveDriver(state, read);
  const plan = period ?? planTiming(read, { contract: 'driver', scale: 1 });
  expectClaim(state, channelsOf(read), plan);
  const claim = recordOf(state, source, read, plan);
  claim.runs = true;
  if (period !== undefined) claim.period = period;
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
    seek: (progress) => working(state, () => seekRunOn(claim.run, progress)),
    pause: () => working(state, () => pauseRunOn(claim)),
    resume: () => working(state, () => resumeRunOn(claim)),
    sample: (read) => working(state, () => sampleRunOn(claim, read)),
    stop: () => {
      working(state, () => releaseOn(state, claim, 'end'));
    },
  };
}
