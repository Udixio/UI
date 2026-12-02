import { composeHandles, endOf, seekToEnd } from '../compose.js';
import type { MotionHandle } from '../contract.js';
import {
  stateTween,
  type CarriedValues,
  type PlayedAnimations,
  type StateTweenUse,
} from '../player.js';
import type { SettledVelocities } from './types.js';
import type { ClaimRecord, Visible, RegistryState } from './state.js';
import { channelsOfProperty } from './stacks.js';
import { unlistOn } from './reports.js';

/** Whether a transition of a claim's own start is over: it counts out, and `reached` records that it played to its end. */
export function startDone(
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
export function settleClaim(claim: ClaimRecord): void {
  claim.outcome.settle(claim.played ? 'finished' : 'cancelled');
}

/** Cancels a visible and stops listing it: the visible that replaces it shows the property from now on. */
export function cancelVisible(state: RegistryState, visible: Visible): void {
  visible.cancel();
  unlistOn(state.element, visible.listed);
}

/** Whether the transition of a visible has played to its end, as its animations say. */
export function endedOn(visible: Visible): boolean {
  return visible.transition !== undefined && endedPlay(visible.transition);
}

/** Whether a play runs a transition: it created animations, or a state tween played its timing groups. */
export function runsOf(played: PlayedAnimations): boolean {
  return played.animations.length > 0 || played.tweened !== undefined;
}

/**
 * Whether a transition has played to its end. A state tween's is seen through its handle, which says how far its animations have
 * gone; the registry's own are seen through theirs.
 */
export function endedPlay(played: PlayedAnimations): boolean {
  if (played.tweened === undefined)
    return played.animations.every(
      (animation) => animation.playState === 'finished',
    );
  return played.handle.currentTime >= endOf(played.handle);
}

/**
 * Whether a transition runs or is paused: the commands of a claim reach it while one of its animations does. A play that repeats runs
 * as two animations per timing group, and its first pass ends before the others: the transition is still the claim's while they run.
 */
export function runningPlay(played: PlayedAnimations): boolean {
  if (played.tweened === undefined) return played.animations.some(isRunning);
  return !endedPlay(played);
}

/** Finishes a transition at once: its animations are finished, or, for a state tween, its handle is sought to its end. */
export function finishPlay(played: PlayedAnimations): void {
  if (played.tweened === undefined) {
    for (const animation of played.animations) animation.finish();
    return;
  }
  seekToEnd(played.handle);
}

/**
 * A transition that a new one carries across a split or a merge (spec §4.4): the state tween that played it, whose velocity the new
 * tween starts with, and the values it showed, by CSS property, from which the new transition starts.
 */
export interface CarriedTransition {
  readonly interrupted?: NonNullable<StateTweenUse['interrupted']>;
  readonly values: CarriedValues;
}

/**
 * The state tween a transition of a property goes through, when `plays` says it is a state's and a tween is installed, with the
 * transition it replaces when that one came from a tween (`interrupted`), and the cancel of the transition it replaces (`replace`).
 * @param state - The registry of the element.
 * @param property - The property the transition animates.
 * @param plays - Whether the transition is a state's.
 * @param carried - The transition it carries across a split or a merge, when there is one: the tween goes on from its velocity.
 * @returns The tween to play it with, or undefined for the registry's own path.
 */
export function tweenUse(
  state: RegistryState,
  property: string,
  plays: boolean,
  carried?: CarriedTransition,
): StateTweenUse | undefined {
  const tween = plays ? stateTween() : undefined;
  if (tween === undefined) return undefined;
  if (carried !== undefined) return { tween, interrupted: carried.interrupted };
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
export function reachedOn(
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

/**
 * Persists the transitions a state creates: one that a higher external animation covers still fills, and is the hold, until that claim
 * releases (spec §3.4). An event's transitions are not persisted, since their end applies once they are over.
 */
export function persistTransition(
  claim: ClaimRecord,
  played: PlayedAnimations,
): void {
  if (claim.atEnd !== undefined) return;
  for (const animation of played.animations) animation.persist();
}

/** The handle of the transitions of a claim that run now: the only ones its commands reach. */
export function runningOf(
  state: RegistryState,
  claim: ClaimRecord,
): MotionHandle {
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

/** Cancels the animations of a driver and forgets their listings: a driver that has stopped has no animation. */
export function stopRunOn(state: RegistryState, claim: ClaimRecord): void {
  const run = claim.run;
  if (run === undefined) return;
  claim.run = undefined;
  for (const animation of run.animations) animation.cancel();
  for (const listed of run.listed) unlistOn(state.element, listed);
}

/**
 * The velocity of each channel of a property that a transition plays, per second of real time, read from the handle of the state tween
 * that played it. Nothing when the registry played the transition itself, or when the handle reads no velocity of the property.
 * @param played - The transition.
 * @param property - The property it animates.
 * @returns The velocity of each channel of the property.
 */
export function velocityOfPlay(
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

/**
 * Replaces, in a claim's starts, the handles that a transition made again replaces with the new one.
 * @param claim - The claim.
 * @param previous - The handles replaced.
 * @param next - The handle that takes their place, if one does.
 */
export function swapStarts(
  claim: ClaimRecord,
  previous: readonly MotionHandle[],
  next?: MotionHandle,
): void {
  const at = claim.starts.findIndex((handle) => previous.includes(handle));
  const rest = claim.starts.filter(
    (handle) => !previous.includes(handle) && handle !== next,
  );
  if (next !== undefined) rest.splice(at < 0 ? rest.length : at, 0, next);
  claim.starts.splice(0, claim.starts.length, ...rest);
}

/**
 * The timing of a handle, as a play is given it back: its delay, its duration of one iteration and its iterations, from its end.
 * @param handle - The handle of the play.
 * @returns The timing.
 */
export function timingOfHandle(handle: MotionHandle): {
  readonly delay: number;
  readonly duration: number;
  readonly iterations: number;
} {
  const { delay, duration } = handle;
  return {
    delay,
    duration,
    iterations: duration > 0 ? (endOf(handle) - delay) / duration : 1,
  };
}
