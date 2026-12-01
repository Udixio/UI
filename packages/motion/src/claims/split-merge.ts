// The merge of a split property back into one (spec §4.1): the transition or the hold of the property made from its axes, and the test
// that keeps the merge waiting while a pair of animations runs. `split.ts` uses it, and no other file does.
import type { SplitProperty } from '../channel-split.js';
import { cancelVisible, startDone } from './animations.js';
import { heldVisible, settleReplaced, transitionVisible } from './lifecycle.js';
import { startOn } from './start.js';
import { stackOn } from './stacks.js';
import type { RegistryState, Visible } from './state.js';
import { closeBridge, splitBaseOf } from './split-bridge.js';
import { mergeClaim } from './split-keys.js';
import {
  axisNamesOf,
  combinedPlay,
  swapStarts,
  valueOf,
  wholeValueOf,
} from './split-twin.js';

/**
 * Merges the split of a property back into it (spec §4.1), once one claim at most is left on it: the transition of that claim on its
 * axes becomes one transition of the property, from the same progress; its holds become one hold; each visible of another claim is
 * dropped, since the property is whole and it is covered.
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
  const owned = parts.filter(
    (part): part is Visible =>
      part !== undefined && owner !== undefined && part.owner === owner,
  );
  let merged: Visible | undefined;
  if (owner !== undefined) {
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
}

/**
 * Whether a transition of an axis is a pair of animations, a play that repeats with its first pass apart. The merge makes one
 * animation of a transition, so it waits while a pair runs.
 * @param state - The registry of the element.
 * @param property - The property.
 * @returns Whether one of its axes runs a pair.
 */
export function pairsOn(
  state: RegistryState,
  property: SplitProperty,
): boolean {
  return axisNamesOf(property).some(
    (name) => (state.visible.get(name)?.transition?.animations.length ?? 0) > 1,
  );
}
