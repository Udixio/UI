// The keys of a split property (spec §4.1, §4.2): the top claim of each channel, the claims re-keyed from the property to its axes and
// back, and the tests of a split that read them. `split.ts` and `split-merge.ts` use them, and no other file does.
import { CLAIM_LEVELS } from '../built-in-triggers.js';
import {
  splittableScale,
  type ChannelTop,
  type SplitProperty,
} from '../channel-split.js';
import type { Channel } from '../keyframes.js';
import { keyOf, type ClaimRecord, type RegistryState } from './state.js';
import { channelsOn, stackOn } from './stacks.js';
import { axisNamesOf, nameOf } from './split-twin.js';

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

/** The channel top of a claim, which is its own group too: a claim's timing groups are one until a play has two timings. */
export function channelTop(
  claim: ClaimRecord | undefined,
): ChannelTop | undefined {
  if (claim === undefined) return undefined;
  return claim.level === CLAIM_LEVELS.kept ? KEPT_TOP : { claim, group: claim };
}

/**
 * Whether a claim that animates by itself, a legacy binding or a driver, is on a property: such a property does not split (spec §4.1).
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
      (claim.external === true || claim.runs === true) &&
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
 * Whether a claim of the registry holds a scale that a split cannot write on its axes (a `calc()` or a `var()`): while it is there, the
 * scale stays whole (spec §4.2). A translate always splits.
 * @param state - The registry of the element.
 * @param property - The property.
 * @returns Whether a claim of the registry holds such a value on the property.
 */
export function unsplittableOn(
  state: RegistryState,
  property: SplitProperty,
): boolean {
  if (property !== 'scale') return false;
  return state.claims.some((claim) =>
    claim.frames.some((frame) =>
      SCALE_KEYS.some((key) => {
        const value = frame[key];
        return (
          (typeof value === 'string' || typeof value === 'number') &&
          !splittableScale(value)
        );
      }),
    ),
  );
}
