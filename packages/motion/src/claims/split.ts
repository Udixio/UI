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
import {
  channelsOf,
  propertyOf,
  type Channel,
  type StyleKeyframe,
} from '../keyframes.js';
import { canAnimate } from '../player.js';
import type { TimingPlan } from '../timing-plan.js';
import { allAtOnce } from './at-once.js';
import { cancelVisible, startDone } from './animations.js';
import { baseAt, holdKeyframeOn } from './frames.js';
import { heldVisible, settleReplaced } from './lifecycle.js';
import { compareClaims, type ClaimEntry } from './order.js';
import { startOn } from './start.js';
import { channelsOn, stackOn } from './stacks.js';
import {
  entryOf,
  type ClaimRecord,
  type RegistryState,
  type Visible,
} from './state.js';
import { holdAtRest, openBridge, refreshBridges } from './split-bridge.js';
import {
  animatedElsewhere,
  channelTop,
  returnsOn,
  splitClaim,
  topOfChannel,
  unsplittableFrames,
  unsplittableOn,
} from './split-keys.js';
import { mergeable, mergeSplit } from './split-merge.js';
import {
  commitRuns,
  discardRuns,
  renewRuns,
  type RenewedRun,
} from './split-runs.js';
import { startOfSplit, undoSplit } from './split-undo.js';
import { nameOf, twinVisible } from './split-twin.js';
import type { ClaimSource } from './types.js';

/** The properties that split, in the order the registry settles them. */
const SPLITTABLE: readonly SplitProperty[] = ['translate', 'scale'];

/**
 * The value an axis shows, as the base of the element gives it: a length or a percentage for x and y, a number for a scale axis.
 * @param base - The axis base the element shows.
 * @param axis - The axis.
 * @returns The value of the axis.
 */
function shownOf(base: AxisBase, axis: AxisChannel): string {
  if (axis === 'x') return base.x;
  if (axis === 'y') return base.y;
  return String(axis === 'scaleX' ? base.scaleX : base.scaleY);
}

/**
 * The visible an axis takes from the visible of its property: a hold made again on the axis, a transition twinned, or, for a state tween,
 * a tween of its own that goes on from the value the axis shows with the velocity of the one it replaces (spec §4.4).
 * @param state - The registry of the element.
 * @param owner - The claim the visible belongs to.
 * @param key - The axis property.
 * @param axis - The axis.
 * @param old - The visible of the property.
 * @param start - Whether the visible counts as the owner's start.
 * @param shown - The axis base the element shows when the split begins.
 * @returns The visible of the axis.
 */
function carriedVisible(
  state: RegistryState,
  owner: ClaimRecord,
  key: string,
  axis: AxisChannel,
  old: Visible,
  start: boolean,
  shown: AxisBase,
): Visible {
  if (old.transition === undefined)
    return heldVisible(
      state,
      owner,
      key,
      holdKeyframeOn(state, owner, key, baseAt(state, owner, key)),
    );
  if (old.transition.tweened !== undefined) {
    if (start) startDone(owner, old, false);
    return startOn(state, owner, key, new Set(), 'current', {
      interrupted: old.transition.tweened,
      values: { [key]: shownOf(shown, axis) },
    });
  }
  return twinVisible(state, owner, key, axis, old, start);
}

/**
 * Carries the visible a property showed before the split to the axes its top claim is on top of (spec §4.2): each axis takes a visible
 * of its own, and the visible of the property is not cancelled yet (`retire` does it, last).
 * @param state - The registry of the element.
 * @param property - The property that splits.
 * @param old - The visible of the property.
 * @param shown - The axis base the element shows when the split begins.
 */
function carryOver(
  state: RegistryState,
  property: SplitProperty,
  old: Visible,
  shown: AxisBase,
): void {
  const owner = old.owner;
  const axes =
    owner === undefined
      ? []
      : axesOf(property).filter((axis) => topOfChannel(state, axis) === owner);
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
        shown,
      ),
    );
  });
}

/**
 * Retires the visible a split replaced (spec §4.2): a claim that is on top of no axis is settled as a covered one is, then the visible
 * is cancelled. It is the last step of a split: until it runs, a failure leaves the property as it was (`undoSplit`).
 * @param state - The registry of the element.
 * @param property - The property that splits.
 * @param old - The visible of the property that the twins replaced.
 */
function retire(
  state: RegistryState,
  property: SplitProperty,
  old: Visible,
): void {
  const owner = old.owner;
  if (
    owner !== undefined &&
    !axesOf(property).some((axis) => topOfChannel(state, axis) === owner)
  )
    settleReplaced(state, old);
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
  if (top === undefined || top.runs === true || state.visible.has(key)) return;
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
 * are made, the claims are keyed by axis, the transition or hold of the property is carried to its axes (twins with the same clock), the
 * bridge is made, the axes that were covered arrive (they read their base through the bridge), the drivers on the property are made again
 * on their axes, and the original is retired last. An animation that throws before the last step undoes the split (`undoSplit`) and is
 * thrown on.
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
  const start = startOfSplit(state, property);
  state.split.add(property);
  let renewed: RenewedRun[] = [];
  try {
    holdAtRest(state, property, rest);
    for (const claim of state.claims) splitClaim(claim, property);
    const old = state.visible.get(property);
    if (old !== undefined) {
      state.visible.delete(property);
      carryOver(state, property, old, base);
    }
    openBridge(state, property);
    for (const axis of axesOf(property)) arrive(state, axis);
    renewed = renewRuns(state, property);
    if (old !== undefined) retire(state, property, old);
  } catch (error) {
    discardRuns(renewed);
    undoSplit(state, property, start);
    throw error;
  }
  commitRuns(renewed);
}

/**
 * Enters or merges the split of a property, as its claims say (spec §4.1): the axes split when the claims on top of them differ, and
 * merge when one claim at most is left. A property that a legacy binding animates does not split, and a return that no claim owns, or
 * that a kept frame owns, holds the merge until it is over.
 * @param state - The registry of the element.
 * @param property - The property, `translate` or `scale`.
 */
function reconsider(state: RegistryState, property: SplitProperty): void {
  const [first, second] = axesOf(property);
  const needed =
    splitNeeded([
      channelTop(topOfChannel(state, first), first),
      channelTop(topOfChannel(state, second), second),
    ]) &&
    !animatedElsewhere(state, property) &&
    !unsplittableOn(state, property);
  if (state.split.has(property)) {
    if (!needed && !returnsOn(state, property) && mergeable(state, property))
      mergeSplit(state, property);
  } else if (needed) enterSplit(state, property);
}

/**
 * Whether a plan plays two timings on the channels of a property: the request for its split (spec §4.1 (b)).
 * @param plan - The timing plan of a claim.
 * @param channels - The channels the claim plays.
 * @param property - The property.
 * @returns Whether two of its timing groups hold a channel of the property.
 */
function asksForSplit(
  plan: TimingPlan,
  channels: ReadonlySet<Channel>,
  property: SplitProperty,
): boolean {
  return (
    plan.groups.filter((group) =>
      [...group.channels].some(
        (channel) => channels.has(channel) && propertyOf(channel) === property,
      ),
    ).length > 1
  );
}

/**
 * Whether a claim that is about to be recorded animates an axis of a property: it will be the top of one of the axes it writes there,
 * and it plays a transition on the property (a play always does; a hold does unless its channels change at once). A claim that is covered
 * on both axes, or that changes at once, makes no animation there, so there is nothing to split for it.
 * @param state - The registry of the element, before the claim is recorded.
 * @param entry - The place the claim will take among the claims.
 * @param channels - The channels the claim plays.
 * @param property - The property.
 * @param atOnce - The channels that change at once when the claim shows.
 * @returns Whether the claim animates an axis of the property.
 */
function animatesAxisOn(
  state: RegistryState,
  entry: ClaimEntry,
  channels: ReadonlySet<Channel>,
  property: SplitProperty,
  atOnce: ReadonlySet<Channel>,
): boolean {
  const written = new Set(
    [...channels].filter((channel) => propertyOf(channel) === property),
  );
  if (written.size === 0 || allAtOnce(written, atOnce)) return false;
  return axesOf(property).some((axis) => {
    if (!written.has(axis)) return false;
    const top = topOfChannel(state, axis);
    return top === undefined || compareClaims(entry, top) > 0;
  });
}

/**
 * Enters the split of each property that a play or a hold asks for with two timings on its axes (spec §4.1 (b)), where the claim will
 * animate an axis of it. It is called before the claim is recorded, so that the animations of the claim are made per axis, each on the
 * timing of its own group; the claims already on the property are carried over as the split carries them. A property that cannot split
 * is left whole, as `reconsider` leaves it.
 * @param state - The registry of the element.
 * @param source - The source of the claim, which gives its level and its rank.
 * @param plan - The timing plan of the claim.
 * @param frames - The keyframes the claim plays.
 * @param atOnce - The channels that change at once when the claim shows: none for a play.
 */
export function splitForPlan(
  state: RegistryState,
  source: ClaimSource,
  plan: TimingPlan,
  frames: readonly StyleKeyframe[],
  atOnce: ReadonlySet<Channel>,
): void {
  const channels = channelsOf(frames);
  const entry = entryOf(source, state.nextSequence);
  for (const property of SPLITTABLE) {
    if (
      state.split.has(property) ||
      !asksForSplit(plan, channels, property) ||
      !animatesAxisOn(state, entry, channels, property, atOnce)
    )
      continue;
    if (
      animatedElsewhere(state, property) ||
      unsplittableOn(state, property) ||
      unsplittableFrames(frames, property)
    )
      continue;
    enterSplit(state, property);
  }
}

/**
 * Enters or merges the split of each property, as its claims say, without refreshing the bridges. The calls of a registry that add or
 * remove a claim settle the splits inside themselves, so that the claims they change are keyed by axis; the outermost call refreshes the
 * bridges (`reconcileSplits`).
 * @param state - The registry of the element.
 */
export function reconsiderSplits(state: RegistryState): void {
  for (const property of SPLITTABLE) reconsider(state, property);
}

/**
 * Settles the splits of a registry at the end of each of its calls: each property enters or merges as its claims say, and the bridges
 * are made again in the task of the call (spec §4.2).
 * @param state - The registry of the element.
 */
export function reconcileSplits(state: RegistryState): void {
  reconsiderSplits(state);
  refreshBridges(state);
}
