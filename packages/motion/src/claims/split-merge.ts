// The merge of a split property back into one (spec §4.1): the transition or the hold of the property made from its axes, and the drivers
// made whole again. `split.ts` uses it, and no other file does.
import type { SplitProperty } from '../channel-split.js';
import { cancelVisible, startDone } from './animations.js';
import { heldVisible, settleReplaced, transitionVisible } from './lifecycle.js';
import { startOn } from './start.js';
import { stackOn } from './stacks.js';
import type { RegistryState, Visible } from './state.js';
import { closeBridge, splitBaseOf } from './split-bridge.js';
import { mergeClaim } from './split-keys.js';
import { commitRuns, renewRuns } from './split-runs.js';
import {
  axisNamesOf,
  combinedPlay,
  swapStarts,
  valueOf,
  wholeValueOf,
} from './split-twin.js';

/**
 * Whether the transitions of the claim on top can be merged into one property (spec §4.1): each of its axes that plays a transition
 * plays the same number of animations, with the same offsets, so that the animations of one index make one whole animation. Otherwise
 * the property stays split until they end.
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
  const offsetsOf = (animation: Animation): number[] =>
    (animation.effect as KeyframeEffect)
      .getKeyframes()
      .map((frame) => frame.computedOffset);
  const [first = []] = lists;
  return lists.every(
    (list) =>
      list.length === first.length &&
      list.every((animation, index) => {
        const reference = first[index];
        return (
          reference !== undefined &&
          offsetsOf(animation).join() === offsetsOf(reference).join()
        );
      }),
  );
}

/**
 * Merges the split of a property back into it (spec §4.1), once one claim at most is left on it: the transition of that claim on its
 * axes becomes one transition of the property, from the same progress; its holds become one hold; each visible of another claim is
 * dropped, since the property is whole and it is covered. A driver's animation is made whole again.
 * @param state - The registry of the element.
 * @param property - The property that merges.
 */
export function mergeSplit(
  state: RegistryState,
  property: SplitProperty,
): void {
  const names = axisNamesOf(property);
  const parts = names.map((name) => state.visible.get(name));
  // The values the axes show now, read while the bridge still makes them one value.
  const shown = names.map((name) => valueOf(state.element, name));
  const base = splitBaseOf(state, property);
  for (const claim of state.claims) mergeClaim(claim, property);
  const owner = stackOn(state, property)[0];
  state.split.delete(property);
  const renewed = renewRuns(state, property);
  const owned = parts.filter(
    (part): part is Visible =>
      part !== undefined && owner !== undefined && part.owner === owner,
  );
  let merged: Visible | undefined;
  // A driver is the top of a property with no visible of its own: its animation, made again above, is what shows the property.
  if (owner !== undefined && owner.runs !== true) {
    if (owned.some((part) => part.transition?.tweened !== undefined)) {
      // A state tween cannot be made of two axes: the property goes on from the value it shows, on a transition of its own.
      for (const part of owned) if (part.start) startDone(owner, part, false);
      merged = startOn(state, owner, property, new Set(), 'current');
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
    swapStarts(owner, previous, merged?.transition?.handle);
  }
  names.forEach((name, index) => {
    const part = parts[index];
    if (part === undefined) return;
    state.visible.delete(name);
    if (part.owner !== owner) settleReplaced(state, part);
    cancelVisible(state, part);
  });
  closeBridge(state, property);
  if (merged !== undefined) state.visible.set(property, merged);
  commitRuns(renewed);
}
