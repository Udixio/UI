// The split of a property into its axes (spec §4.1, §4.2). When the claims on top of its two axes differ, each axis becomes a property
// of its own in the registry: the claims are keyed by axis, the transitions and the holds of the property are made again on its axes,
// and the bridge of `split-bridge.ts` keeps the property whole. The property merges back when one claim at most is left on it.
import { readAxisBase, type AxisBase } from '../axis-base.js';
import { CLAIM_LEVELS } from '../built-in-triggers.js';
import {
  axesOf,
  registerAxisProperties,
  splitNeeded,
  type AxisChannel,
  type SplitProperty,
} from '../channel-split.js';
import { canAnimate } from '../player.js';
import { cancelVisible, startDone } from './animations.js';
import { baseAt, holdKeyframeOn } from './frames.js';
import { heldVisible, settleReplaced } from './lifecycle.js';
import { startOn } from './start.js';
import { channelsOn, stackOn } from './stacks.js';
import type { ClaimRecord, RegistryState, Visible } from './state.js';
import { holdAtRest, openBridge, refreshBridges } from './split-bridge.js';
import {
  animatedElsewhere,
  channelTop,
  returnsOn,
  splitClaim,
  topOfChannel,
} from './split-keys.js';
import { mergeSplit, pairsOn } from './split-merge.js';
import { nameOf, twinVisible } from './split-twin.js';

/** The properties that split, in the order the registry settles them. */
const SPLITTABLE: readonly SplitProperty[] = ['translate', 'scale'];
/**
 * The visible an axis takes from the visible of its property: a hold made again on the axis, a transition twinned, or, for a state tween
 * that cannot be twinned, a transition from the values the axis shows.
 * @param state - The registry of the element.
 * @param owner - The claim the visible belongs to.
 * @param key - The axis property.
 * @param axis - The axis.
 * @param old - The visible of the property.
 * @param start - Whether the visible counts as the owner's start.
 * @returns The visible of the axis.
 */
function carriedVisible(
  state: RegistryState,
  owner: ClaimRecord,
  key: string,
  axis: AxisChannel,
  old: Visible,
  start: boolean,
): Visible {
  if (old.transition === undefined)
    return heldVisible(
      state,
      owner,
      key,
      holdKeyframeOn(state, owner, key, baseAt(state, owner, key)),
    );
  if (old.transition.tweened !== undefined) {
    // The tween's velocity is not carried to an axis yet: the axis goes on from the value it shows.
    if (start) startDone(owner, old, false);
    return startOn(state, owner, key, new Set(), 'current');
  }
  return twinVisible(state, owner, key, axis, old, start);
}

/**
 * Carries the visible a property showed before the split to the axes its top claim is on top of, then drops it (spec §4.2). A visible
 * of a claim that is on top of no axis is settled as a covered one is.
 * @param state - The registry of the element.
 * @param property - The property that splits.
 * @param old - The visible of the property.
 */
function carryOver(
  state: RegistryState,
  property: SplitProperty,
  old: Visible,
): void {
  const owner = old.owner;
  const axes =
    owner === undefined
      ? []
      : axesOf(property).filter((axis) => topOfChannel(state, axis) === owner);
  if (owner !== undefined && axes.length === 0) settleReplaced(state, old);
  axes.forEach((axis, index) => {
    const key = nameOf(axis);
    state.visible.set(
      key,
      carriedVisible(
        state,
        owner as ClaimRecord,
        key,
        axis,
        old,
        old.start && index === 0,
      ),
    );
  });
  cancelVisible(state, old);
}

/**
 * Gives an axis the claim on top of it, when the property did not show it: its hold, if the claim showed it, else a transition from the
 * values the axis shows.
 * @param state - The registry of the element.
 * @param axis - The axis.
 */
function arrive(state: RegistryState, axis: AxisChannel): void {
  const key = nameOf(axis);
  const top = topOfChannel(state, axis);
  if (top === undefined || state.visible.has(key)) return;
  const showed = top.shown.has(key) || top.level === CLAIM_LEVELS.kept;
  state.visible.set(
    key,
    showed
      ? heldVisible(
          state,
          top,
          key,
          holdKeyframeOn(state, top, key, baseAt(state, top, key)),
        )
      : startOn(state, top, key, new Set(), 'current'),
  );
}

/**
 * The base the axes rest on: what each axis shows when nothing of the registry animates it. A claim's base is read before its own
 * animations are made, so the base of the lowest claim that writes an axis is that rest; a release that leaves the axis to what is under
 * it returns to this value, not to the one the axis shows at the split. Without such a claim, the base the split began from.
 * @param state - The registry of the element, before its claims are keyed by axis.
 * @param property - The property that splits.
 * @param base - The base the split began from.
 * @returns The base of the axes at rest.
 */
function restBaseOf(
  state: RegistryState,
  property: SplitProperty,
  base: AxisBase,
): AxisBase {
  const restOfAxis = (axis: AxisChannel): AxisBase =>
    stackOn(state, property)
      .filter(
        (claim) =>
          claim.base !== undefined && channelsOn(claim, property).has(axis),
      )
      .pop()?.base ?? base;
  const [first, second] = axesOf(property);
  if (property === 'translate')
    return { ...base, x: restOfAxis(first).x, y: restOfAxis(second).y };
  return {
    ...base,
    scaleX: restOfAxis(first).scaleX,
    scaleY: restOfAxis(second).scaleY,
  };
}

/**
 * Enters the split of a property (spec §4.2), in its order: the axis base is read and the axis properties registered, the holds at rest
 * are made, the claims are keyed by axis, the transition or hold of the property is carried to its axes, the axes that were covered
 * arrive, and the bridge is made last.
 * @param state - The registry of the element.
 * @param property - The property that splits.
 */
function enterSplit(state: RegistryState, property: SplitProperty): void {
  const view = state.element.ownerDocument.defaultView;
  if (
    view === null ||
    !canAnimate(state.element) ||
    !registerAxisProperties(view as Window & typeof globalThis)
  )
    return;
  // The base is read before anything changes: the axes at rest hold the value the element shows now.
  const base = readAxisBase(state.element);
  const rest = restBaseOf(state, property, base);
  state.split.add(property);
  holdAtRest(state, property, rest);
  for (const claim of state.claims) splitClaim(claim, property);
  const old = state.visible.get(property);
  if (old !== undefined) {
    state.visible.delete(property);
    carryOver(state, property, old);
  }
  for (const axis of axesOf(property)) arrive(state, axis);
  openBridge(state, property);
}
/**
 * Enters or merges the split of a property, as its claims say (spec §4.1): the axes split when the claims on top of them differ, and
 * merge when one claim at most is left. A property that something else animates does not split, and a return that no claim owns, or
 * that a kept frame owns, holds the merge until it is over.
 * @param state - The registry of the element.
 * @param property - The property, `translate` or `scale`.
 */
function reconsider(state: RegistryState, property: SplitProperty): void {
  const [first, second] = axesOf(property);
  const needed =
    splitNeeded([
      channelTop(topOfChannel(state, first)),
      channelTop(topOfChannel(state, second)),
    ]) && !animatedElsewhere(state, property);
  if (state.split.has(property)) {
    if (!needed && !returnsOn(state, property) && !pairsOn(state, property))
      mergeSplit(state, property);
  } else if (needed) enterSplit(state, property);
}

/**
 * Settles the splits of a registry at the end of each of its calls: each property enters or merges as its claims say, and the bridges
 * are made again in the task of the call (spec §4.2).
 * @param state - The registry of the element.
 */
export function reconcileSplits(state: RegistryState): void {
  for (const property of SPLITTABLE) reconsider(state, property);
  refreshBridges(state);
}
