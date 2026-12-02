import { composeHandles, endOf } from '../compose.js';
import type { MotionHandle } from '../contract.js';
import type { Channel } from '../keyframes.js';
import {
  playPlan,
  playedAnimations,
  reversePlay,
  seekAnimations,
  type PlayedAnimations,
} from '../player.js';
import type { TimingPlan } from '../timing-plan.js';
import { compareClaims } from './order.js';
import { endReachedOn } from './reached.js';
import { unlistOn } from './reports.js';
import { swapStarts, timingOfHandle } from './split-twin.js';
import {
  type ClaimRecord,
  type Visible,
  type RegistryState,
  working,
} from './state.js';
import {
  channelsOn,
  topOn,
  channelsOfProperty,
  isStateClaim,
} from './stacks.js';
import { holdKeyframeOn, completedFrames, baseAt, shapeOf } from './frames.js';
import { allAtOnce, changeAtOnce } from './at-once.js';
import {
  finishPlay,
  tweenUse,
  persistTransition,
  runningOf,
  runningPlay,
  type CarriedTransition,
} from './animations.js';
import {
  heldVisible,
  transitionVisible,
  replaceVisible,
  releaseOn,
} from './lifecycle.js';

/**
 * The plan of a claim restricted to the channels one of its plays animates: each channel keeps the timing of its own group, so an axis
 * that a split puts on its own plays the timing of its group (spec §4.1 (b)).
 * @param plan - The plan of the claim.
 * @param channels - The channels the play animates.
 * @returns The plan with the groups of those channels.
 */
function planOn(plan: TimingPlan, channels: ReadonlySet<Channel>): TimingPlan {
  const groups = plan.groups.flatMap((group) => {
    const kept = new Set(
      [...group.channels].filter((channel) => channels.has(channel)),
    );
    return kept.size === 0 ? [] : [{ channels: kept, timing: group.timing }];
  });
  return { ...plan, groups };
}

/**
 * The animation a claim shows on a property when it becomes the top there: a transition from the values shown now to its frame,
 * or a hold at once when every channel of the claim changes at once. An event that starts on an idle property (`first`) plays
 * from its first keyframe; one that interrupts what shows the property (`current`) plays from the values shown. A transition carried
 * across a split or a merge (`carried`) starts from the values it showed, and a state tween from its velocity (spec §4.4).
 */
export function startOn(
  state: RegistryState,
  claim: ClaimRecord,
  property: string,
  atOnce: ReadonlySet<Channel>,
  from: 'first' | 'current',
  carried?: CarriedTransition,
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
  const completed =
    claim.atEnd === undefined
      ? undefined
      : completedFrames(state, claim, property);
  const played = playPlan(
    state.element,
    completed?.frames ?? claim.frames,
    channels,
    planOn(claim.plan, channels),
    {
      base,
      from,
      use: tweenUse(state, property, isStateClaim(claim), carried),
      shape: shapeOf(state, claim),
      start: completed?.start,
      split: state.split,
      carried: carried?.values,
    },
  );
  persistTransition(claim, played);
  const visible = transitionVisible(state, claim, property, played, true);
  if (visible.start) {
    claim.pending += 1;
    claim.starts.push(played.handle);
  }
  return visible;
}

/**
 * The handle of a claim: its span is the timing of its transitions. Its commands reach the transitions that run now, and no other: a
 * transition that has reached its hold, or was stopped, is not restarted. `reverse` plays an event backwards (`reverseOn`), and does
 * nothing to a state. `cancel` releases the claim with every channel at
 * once, so that it leaves nothing; an event whose transitions have all reached their end has ended first, and is left as it ended.
 */
export function handleOf(
  state: RegistryState,
  claim: ClaimRecord,
): MotionHandle {
  const span = composeHandles(claim.starts);
  return {
    backend: span.backend,
    get delay() {
      return span.delay;
    },
    get duration() {
      return span.duration;
    },
    get end() {
      return endOf(span);
    },
    get currentTime() {
      return span.currentTime;
    },
    finished: claim.outcome.promise,
    get velocity() {
      return span.velocity;
    },
    play: () => working(state, () => runningOf(state, claim).play()),
    pause: () => working(state, () => runningOf(state, claim).pause()),
    reverse: () => working(state, () => reverseOn(state, claim)),
    seek: (timeMs) => working(state, () => seekOn(state, claim, timeMs)),
    cancel: () => {
      working(state, () => {
        endReachedOn(state, claim);
        releaseOn(state, claim, 'cancel');
      });
    },
  };
}

/**
 * Plays an event backwards from where it is, on every transition the claim shows, on one clock: the largest current time of their
 * animations, so that a time means the same frame before and after. Each transition is given a handle on its animations as they are now
 * (`replayOn`). Nothing happens
 * to a state, to a kept frame, or to an event that has ended, since none of them has a transition that runs (ruling 22).
 * @param state - The registry of the element.
 * @param claim - The claim.
 */
export function reverseOn(state: RegistryState, claim: ClaimRecord): void {
  if (claim.atEnd === undefined || claim.released || claim.pending === 0)
    return;
  const shown = [...state.visible].flatMap(([property, visible]) =>
    visible.owner === claim && visible.transition !== undefined
      ? [{ property, visible, played: visible.transition }]
      : [],
  );
  if (shown.length === 0) return;
  const time = Math.max(
    0,
    ...shown.flatMap(({ played }) =>
      played.animations.map((animation) => Number(animation.currentTime)),
    ),
  );
  for (const { property, visible, played } of shown) {
    reversePlay(played, time);
    replayOn(state, claim, property, visible, played);
  }
  claim.backwards = !claim.backwards;
}

/**
 * Seeks the transitions of a claim that run now. A state's go through their handles, as before. An event's are sought animation by
 * animation: the handle of a composition clamps each child to its own end, and a backward animation must not be clamped (ruling 22).
 * @param state - The registry of the element.
 * @param claim - The claim.
 * @param timeMs - The time, delay included.
 */
function seekOn(
  state: RegistryState,
  claim: ClaimRecord,
  timeMs: number,
): void {
  if (claim.atEnd === undefined) {
    runningOf(state, claim).seek(timeMs);
    return;
  }
  for (const visible of state.visible.values())
    if (
      visible.owner === claim &&
      visible.start &&
      visible.transition !== undefined &&
      runningPlay(visible.transition)
    )
      seekAnimations(visible.transition.animations, timeMs);
}

/**
 * Gives a transition that a reversal turns a visible of its own, on the same animations: their handle is made again, as they are now,
 * and the new visible takes the place of the old one, which is neither cancelled, since its animations are the new one's, nor listed
 * twice. The end of the old handle may still be queued, when it was counted before the reversal: that visible is no longer the
 * property's, so the end does nothing. A transition that had ended is counted again; one still counted keeps its count.
 * @param state - The registry of the element.
 * @param claim - The claim.
 * @param property - The property the transition shows.
 * @param visible - The visible that showed it.
 * @param played - The transition, reversed.
 */
function replayOn(
  state: RegistryState,
  claim: ClaimRecord,
  property: string,
  visible: Visible,
  played: PlayedAnimations,
): void {
  const next = playedAnimations(
    played.animations,
    timingOfHandle(played.handle),
  );
  unlistOn(state.element, visible.listed);
  swapStarts(claim, [played.handle], next.handle);
  if (!visible.start) claim.pending += 1;
  state.visible.set(
    property,
    transitionVisible(state, claim, property, next, true),
  );
}

/**
 * Creates again, above an animation the registry does not own, the hold that the top claim shows on a property: the animation created under
 * it last would otherwise be the one seen. A state's transition that runs above it is settled in this task: it is finished, and its hold is
 * created above it, at its frame. An event's transition keeps playing.
 */
export function holdAgainAbove(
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
