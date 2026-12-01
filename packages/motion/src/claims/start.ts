import { composeHandles, endOf } from '../compose.js';
import type { MotionHandle } from '../contract.js';
import type { Channel } from '../keyframes.js';
import { playPlan } from '../player.js';
import type { TimingPlan } from '../timing-plan.js';
import { compareClaims } from './order.js';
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
 * transition that has reached its hold, or was stopped, is not restarted. `reverse` does nothing. `cancel` releases the claim with
 * every channel at once, so that it leaves nothing.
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
    reverse: () => undefined,
    seek: (timeMs) =>
      working(state, () => runningOf(state, claim).seek(timeMs)),
    cancel: () => {
      working(state, () => releaseOn(state, claim, 'cancel'));
    },
  };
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
