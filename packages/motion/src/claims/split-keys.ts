// The keys of a split property (spec §4.1, §4.2): the top claim of each channel, the claims re-keyed from the property to its axes and
// back, and the tests of a split that read them. `split.ts` and `split-merge.ts` use them, and no other file does.
import { CLAIM_LEVELS } from '../built-in-triggers.js';
import {
  axesOf,
  axisNamesOf,
  splittableScale,
  splitNeeded,
  type ChannelTop,
  type SplitProperty,
} from '../channel-split.js';
import { propertyOf, type Channel, type StyleKeyframe } from '../keyframes.js';
import type { TimingPlan } from '../timing-plan.js';
import { allAtOnce } from './at-once.js';
import { compareClaims, type ClaimEntry } from './order.js';
import { keyOf, type ClaimRecord, type RegistryState } from './state.js';
import { channelsOn, stackOn } from './stacks.js';
import { nameOf } from './split-twin.js';

/**
 * The highest claim that writes a channel, whatever property it is kept under.
 * @param state - The registry of the element.
 * @param channel - The channel.
 * @returns The claim on top of it, if one writes it.
 */
export function topOfChannel(
  state: RegistryState,
  channel: Channel,
): ClaimRecord | undefined {
  const key = keyOf(state, channel);
  return stackOn(state, key).find((claim) =>
    channelsOn(claim, key).has(channel),
  );
}

/** The top of every kept frame, one object for all of them: a kept frame is data, so two of them never split a property (spec §4.1). */
const KEPT_TOP: ChannelTop = { claim: {}, group: {} };

/**
 * The channel top of a claim on one channel: the claim, and the timing group that a transition of the claim plays the channel on. The
 * groups of a claim differ only while one of its transitions runs (its `pending` count): a play with two timings splits for as long as it
 * runs and merges at its end, and a hold whose transitions are over is one group again (spec §4.1 (b)).
 * @param claim - The claim on top of the channel, if one writes it.
 * @param channel - The channel.
 * @returns The top of the channel.
 */
export function channelTop(
  claim: ClaimRecord | undefined,
  channel: Channel,
): ChannelTop | undefined {
  if (claim === undefined) return undefined;
  if (claim.level === CLAIM_LEVELS.kept) return KEPT_TOP;
  const group =
    claim.pending > 0
      ? claim.plan.groups.find((candidate) => candidate.channels.has(channel))
      : undefined;
  return { claim, group: group ?? claim };
}

/**
 * Whether a legacy binding, which animates by itself, is on a property: such a property does not split (spec §4.1). A driver does not
 * count: its animation is made again on the axis it writes (`split-runs.ts`).
 * @param state - The registry of the element.
 * @param property - The property.
 * @returns Whether such a claim is on it.
 */
export function animatedElsewhere(
  state: RegistryState,
  property: SplitProperty,
): boolean {
  const names = [property, ...axisNamesOf(property)];
  return state.claims.some(
    (claim) =>
      claim.external === true &&
      [...claim.properties.keys()].some((key) => names.includes(key)),
  );
}

/**
 * Whether a return that no claim owns, or that a kept frame owns, runs on an axis of a property. Such a return is an animation of its
 * own: the property merges once it is over.
 * @param state - The registry of the element.
 * @param property - The property.
 * @returns Whether one runs.
 */
export function returnsOn(
  state: RegistryState,
  property: SplitProperty,
): boolean {
  return axisNamesOf(property).some((name) => {
    const visible = state.visible.get(name);
    return (
      visible?.transition !== undefined &&
      (visible.owner === undefined || visible.owner.level === CLAIM_LEVELS.kept)
    );
  });
}

/**
 * Moves the claim's channels of a property to their axis properties, with what it had of the property (its base, its shown frame).
 * @param claim - The claim.
 * @param property - The property that splits.
 */
export function splitClaim(claim: ClaimRecord, property: SplitProperty): void {
  const channels = claim.properties.get(property);
  if (channels === undefined) return;
  claim.properties.delete(property);
  for (const channel of channels)
    claim.properties.set(nameOf(channel), new Set([channel]));
  if (claim.based.delete(property))
    for (const channel of channels) claim.based.add(nameOf(channel));
  if (claim.shown.delete(property))
    for (const channel of channels) claim.shown.add(nameOf(channel));
}

/**
 * Moves the axis properties of a claim back to its property, the channels of both together.
 * @param claim - The claim.
 * @param property - The property that merges.
 */
export function mergeClaim(claim: ClaimRecord, property: SplitProperty): void {
  const channels = new Set<Channel>(claim.properties.get(property));
  let based = false;
  let shown = false;
  for (const name of axisNamesOf(property)) {
    for (const channel of claim.properties.get(name) ?? [])
      channels.add(channel);
    claim.properties.delete(name);
    if (claim.based.delete(name)) based = true;
    if (claim.shown.delete(name)) shown = true;
  }
  if (channels.size > 0) claim.properties.set(property, channels);
  if (based) claim.based.add(property);
  if (shown) claim.shown.add(property);
}

/** The keys of a frame that hold a scale: the whole property and its two axes. */
const SCALE_KEYS = ['scale', 'scaleX', 'scaleY'] as const;

/**
 * Whether the frames of a claim hold a scale that a split cannot write on its axes (a `calc()` or a `var()`): while it is there, the
 * scale stays whole (spec §4.2). A translate always splits.
 * @param frames - The keyframes of a claim.
 * @param property - The property.
 * @returns Whether one of them holds such a value on the property.
 */
export function unsplittableFrames(
  frames: readonly StyleKeyframe[],
  property: SplitProperty,
): boolean {
  if (property !== 'scale') return false;
  return frames.some((frame) =>
    SCALE_KEYS.some((key) => {
      const value = frame[key];
      return (
        (typeof value === 'string' || typeof value === 'number') &&
        !splittableScale(value)
      );
    }),
  );
}

/**
 * Whether a claim of the registry holds a scale that a split cannot write on its axes: while it is there, the scale stays whole.
 * @param state - The registry of the element.
 * @param property - The property.
 * @returns Whether a claim of the registry holds such a value on the property.
 */
export function unsplittableOn(
  state: RegistryState,
  property: SplitProperty,
): boolean {
  return state.claims.some((claim) =>
    unsplittableFrames(claim.frames, property),
  );
}

/**
 * Whether a plan plays two timings on the channels of a property: the request for its split (spec §4.1 (b)).
 * @param plan - The timing plan of a claim.
 * @param channels - The channels the claim plays.
 * @param property - The property.
 * @returns Whether two of its timing groups hold a channel of the property.
 */
export function asksForSplit(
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
export function animatesAxisOn(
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
 * The top a claim takes on its channels once it is recorded, as far as the split can tell before it is (spec §4.1 (a)). A kept frame is
 * one holder; any other claim has played nothing yet, so it is one claim with one timing group. The caller makes one per claim, so that
 * the two axes it writes share it.
 * @param level - The level of the claim.
 * @returns The top of the claim on each channel it writes.
 */
export function incomingTop(level: number): ChannelTop {
  if (level === CLAIM_LEVELS.kept) return KEPT_TOP;
  const claim = {};
  return { claim, group: claim };
}

/**
 * Whether the tops of the two axes of a property, once a claim is recorded on them, are two claims (spec §4.1 (a)): on each axis the
 * claim writes and outranks, its top is the claim's, else the top the axis has now. The claim's `atOnce` is not read: a change at once
 * splits the property too.
 * @param state - The registry of the element, before the claim is recorded.
 * @param entry - The place the claim will take among the claims.
 * @param incoming - The top the claim takes on its channels (`incomingTop`).
 * @param channels - The channels the claim writes.
 * @param property - The property.
 * @returns Whether the property splits by the claim.
 */
export function splitsByTops(
  state: RegistryState,
  entry: ClaimEntry,
  incoming: ChannelTop,
  channels: ReadonlySet<Channel>,
  property: SplitProperty,
): boolean {
  const [first, second] = axesOf(property).map((axis) => {
    const top = topOfChannel(state, axis);
    const outranks = top === undefined || compareClaims(entry, top) > 0;
    return channels.has(axis) && outranks ? incoming : channelTop(top, axis);
  });
  return splitNeeded([first, second]);
}
