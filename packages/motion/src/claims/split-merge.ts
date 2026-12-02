// The merge of a split property back into one (spec §4.1): the transition or the hold of the property made from its axes, and the drivers
// made whole again. `split.ts` uses it, and no other file does.
import { computedStyleOf, type AxisBase } from '../axis-base.js';
import {
  axesOf,
  axisNamesOf,
  axisValueIn,
  wholeValueOf,
  type SplitProperty,
} from '../channel-split.js';
import type { MotionHandle } from '../contract.js';
import type { StateTweenUse } from '../player.js';
import { cancelVisible, startDone } from './animations.js';
import { heldVisible, settleReplaced, transitionVisible } from './lifecycle.js';
import { startOn } from './start.js';
import { stackOn } from './stacks.js';
import type { ClaimRecord, RegistryState, Visible } from './state.js';
import { closeBridge, splitBaseOf } from './split-bridge.js';
import { mergeClaim } from './split-keys.js';
import { commitRuns, discardRuns, renewRuns } from './split-runs.js';
import { combinedPlay, swapStarts } from './split-twin.js';

/**
 * What two animations of the axes of a transition must share to be merged into one animation of the property (spec §4.1): the offsets
 * of their keyframes, and their timing. The merged animation takes its timing from the first axis, so an axis that differs in any of it
 * would move at the merge.
 * @param animation - An animation of an axis.
 * @returns A key that two animations share when they match.
 */
function mergeKeyOf(animation: Animation): string {
  const effect = animation.effect as KeyframeEffect;
  const { delay, direction, duration, easing, iterations } = effect.getTiming();
  const offsets = effect.getKeyframes().map((frame) => frame.computedOffset);
  return JSON.stringify([
    offsets,
    duration,
    delay,
    iterations,
    direction,
    easing,
  ]);
}

/**
 * Whether the transitions of the claim on top can be merged into one property (spec §4.1): each of its axes that plays a transition
 * plays the same number of animations, with the same offsets and the same timing, so that the animations of one index make one whole
 * animation. Otherwise the property stays split until they end.
 * @param state - The registry of the element.
 * @param property - The property.
 * @returns Whether the merge can be made.
 */
export function mergeable(
  state: RegistryState,
  property: SplitProperty,
): boolean {
  const owner = stackOn(state, property)[0];
  if (owner === undefined) return true;
  const lists = axisNamesOf(property).flatMap((name) => {
    const part = state.visible.get(name);
    return part?.owner === owner && part.transition !== undefined
      ? [part.transition.animations]
      : [];
  });
  const [first = []] = lists;
  return lists.every(
    (list) =>
      list.length === first.length &&
      list.every((animation, index) => {
        const reference = first[index];
        return (
          reference !== undefined &&
          mergeKeyOf(animation) === mergeKeyOf(reference)
        );
      }),
  );
}

/**
 * A handle that is the given one, but reads a velocity of its own: the one a merged state tween is interrupted by, since no handle of the
 * axes reports the velocities of both (spec §4.4). Every other member is the given handle's.
 * @param handle - The handle whose members are kept.
 * @param velocity - The velocity the new handle reports, read when it is asked for.
 * @returns The handle.
 */
function withVelocity(
  handle: MotionHandle,
  velocity: () => MotionHandle['velocity'],
): MotionHandle {
  return {
    backend: handle.backend,
    get delay() {
      return handle.delay;
    },
    get duration() {
      return handle.duration;
    },
    get end() {
      return handle.end;
    },
    get currentTime() {
      return handle.currentTime;
    },
    finished: handle.finished,
    get velocity() {
      return velocity();
    },
    play: () => handle.play(),
    pause: () => handle.pause(),
    reverse: () => handle.reverse(),
    seek: (timeMs) => handle.seek(timeMs),
    cancel: () => handle.cancel(),
  };
}

/**
 * The transition a merged state tween is interrupted by (spec §4.4): the velocities of the state tweens of the axes, each under its own
 * axis property, read when the merged tween starts, and the timing of the first of them.
 * @param parts - The visibles of the axes the property merges from.
 * @returns The interrupted transition.
 */
function interruptedOfAxes(
  parts: readonly Visible[],
): NonNullable<StateTweenUse['interrupted']> {
  const tweens = parts.flatMap((part) =>
    part.transition?.tweened === undefined ? [] : [part.transition.tweened],
  );
  const first = tweens[0];
  if (first === undefined)
    throw new Error('a merged state tween needs a tween of an axis');
  return {
    handle: withVelocity(first.handle, () => {
      const readings = tweens.map((tween) => tween.handle.velocity);
      return {
        value: readings[0]?.value ?? 0,
        source: 'exact',
        components: Object.assign(
          {},
          ...readings.map((reading) => reading.components ?? {}),
        ),
      };
    }),
    timing: first.timing,
  };
}

/**
 * The visible that shows the property once it merges, made from its owner: the owner's transition made from the transitions of the axes,
 * a hold made from the values the axes show, or, for a state tween that cannot be made of two axes, a transition from those values. A
 * driver has no visible of its own: its animation, made again above, is what shows the property, so there is none.
 * @param state - The registry of the element.
 * @param owner - The claim on top of the property, if one is left.
 * @param property - The property that merges.
 * @param parts - The visibles of the two axes.
 * @param shown - The values of the two axes, as they show now.
 * @param base - The axis base the split began from.
 * @returns The visible of the property, if the owner shows it.
 */
function mergedVisible(
  state: RegistryState,
  owner: ClaimRecord | undefined,
  property: SplitProperty,
  parts: readonly (Visible | undefined)[],
  shown: readonly string[],
  base: AxisBase | undefined,
): Visible | undefined {
  if (owner === undefined || owner.runs === true) return undefined;
  const owned = parts.filter(
    (part): part is Visible => part !== undefined && part.owner === owner,
  );
  let merged: Visible;
  if (owned.some((part) => part.transition?.tweened !== undefined)) {
    // A state tween goes on as an interruption does: from the values the axes show, with the velocity of their tweens (spec §4.4).
    for (const part of owned) if (part.start) startDone(owner, part, false);
    merged = startOn(state, owner, property, new Set(), 'current', {
      interrupted: interruptedOfAxes(owned),
      values: { [property]: wholeValueOf(property, shown, base) },
    });
  } else if (owned.some((part) => part.transition !== undefined)) {
    // The start of the claim counts once: the merged transition carries the first of the axes that started it.
    let carry = true;
    for (const part of owned) {
      if (!part.start) continue;
      if (carry) carry = false;
      else startDone(owner, part, false);
    }
    const played = combinedPlay(state, owner, property, parts, shown, base);
    merged = transitionVisible(state, owner, property, played, !carry);
  } else {
    merged = heldVisible(state, owner, property, {
      [property]: wholeValueOf(property, shown, base),
    });
  }
  const previous = owned.flatMap((part) =>
    part.transition === undefined ? [] : [part.transition.handle],
  );
  swapStarts(owner, previous, merged.transition?.handle);
  return merged;
}

/**
 * Merges the split of a property back into it (spec §4.1), once one claim at most is left on it: the transition of that claim on its
 * axes becomes one transition of the property, from the same progress; its holds become one hold; each visible of another claim is
 * dropped, since the property is whole and it is covered. A driver's animation is made whole again. A merge that fails discards the
 * driver's animations it made, and throws.
 * @param state - The registry of the element.
 * @param property - The property that merges.
 */
export function mergeSplit(
  state: RegistryState,
  property: SplitProperty,
): void {
  const axes = axesOf(property);
  const names = axisNamesOf(property);
  const parts = names.map((name) => state.visible.get(name));
  // The values the axes show now, read while the bridge still makes them one value.
  const style = computedStyleOf(state.element);
  const shown = axes.map((axis) => axisValueIn(style, axis));
  const base = splitBaseOf(state, property);
  for (const claim of state.claims) mergeClaim(claim, property);
  const owner = stackOn(state, property)[0];
  state.split.delete(property);
  const renewed = renewRuns(state, property);
  try {
    const merged = mergedVisible(state, owner, property, parts, shown, base);
    names.forEach((name, index) => {
      const part = parts[index];
      if (part === undefined) return;
      state.visible.delete(name);
      if (part.owner !== owner) settleReplaced(state, part);
      cancelVisible(state, part);
    });
    closeBridge(state, property);
    if (merged !== undefined) state.visible.set(property, merged);
  } catch (error) {
    discardRuns(renewed);
    throw error;
  }
  commitRuns(renewed);
}
