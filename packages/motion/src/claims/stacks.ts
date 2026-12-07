import { CLAIM_LEVELS } from '../built-in-triggers.js';
import { AXIS_CHANNELS } from '../axes.js';
import { axisChannelOf } from '../axis-names.js';
import {
  channelsOf,
  endFrameOf,
  startFrameOf,
  type Channel,
  type StyleKeyframe,
} from '../keyframes.js';
import { NO_REPEAT } from '../timing-plan.js';
import { compareClaims } from './order.js';
import type { ClaimRecord, RegistryState } from './state.js';

/** The channels a claim writes on one property. */
export function channelsOn(
  claim: ClaimRecord,
  property: string,
): ReadonlySet<Channel> {
  return claim.properties.get(property) ?? new Set();
}

/** Every channel a claim writes, on all of its properties. */
export function channelSetOf(claim: ClaimRecord): Set<Channel> {
  return new Set(
    [...claim.properties.values()].flatMap((channels) => [...channels]),
  );
}

/** The claims on a property, the top first. */
export function stackOn(state: RegistryState, property: string): ClaimRecord[] {
  return state.claims
    .filter((claim) => claim.properties.has(property))
    .sort((a, b) => compareClaims(b, a));
}

/** The top claim on a property, if a claim is on it. */
export function topOn(
  state: RegistryState,
  property: string,
): ClaimRecord | undefined {
  return stackOn(state, property)[0];
}

/**
 * The end frame of a claim: the keyframe its play ends on, as written (`endFrameOf`): the first keyframe when it alternates back to
 * its start, else the last. A frame that writes nothing ends a play of one keyframe that alternates back. An event that `reverse` plays
 * backwards ends on its first keyframe (`startFrameOf`), where it is heading.
 */
export function lastFrameOf(claim: ClaimRecord): StyleKeyframe {
  if (claim.backwards === true) return startFrameOf(claim.frames);
  return endFrameOf(claim.frames, claim.plan.repeat ?? NO_REPEAT);
}

/** The channels of one property that the end frame of a claim writes: a `null` writes none. */
export function endChannelsOn(
  claim: ClaimRecord,
  property: string,
): Set<Channel> {
  if (claim.runs === true) return new Set();
  const written = channelsOf([lastFrameOf(claim)]);
  return new Set(
    [...channelsOn(claim, property)].filter((channel) => written.has(channel)),
  );
}

/** The channels that move an axis of a layout flight: their keyframes are written from the axis base of the element. */
export const AXIS: ReadonlySet<Channel> = /* @__PURE__ */ new Set<Channel>(
  AXIS_CHANNELS,
);

/** The channels of a property: the two axes of `translate` and of `scale`, and the property itself for the others. */
export function channelsOfProperty(property: string): readonly Channel[] {
  if (property === 'translate') return ['x', 'y'];
  if (property === 'scale') return ['scaleX', 'scaleY'];
  const axis = axisChannelOf(property);
  if (axis !== undefined) return [axis];
  return [property];
}

/** The channels a registry shows: those of the properties it is the top of, with the channels the claim writes on each. */
export function shownChannelsOn(
  state: RegistryState,
  claim: ClaimRecord,
): Set<Channel> {
  return new Set(
    shownPropertiesOn(state, claim).flatMap((property) => [
      ...channelsOn(claim, property),
    ]),
  );
}

/**
 * Whether a claim is a state's: a state, a hover, a focus or a press. Its transitions go through the state tween, when one is
 * installed; an event's, a driver's and a legacy claim's do not.
 */
export function isStateClaim(claim: ClaimRecord): boolean {
  return (
    !claim.external &&
    claim.atEnd === undefined &&
    claim.level >= CLAIM_LEVELS.state &&
    claim.level < CLAIM_LEVELS.event
  );
}

/** The properties a claim is the top of: the ones it shows now. */
function shownPropertiesOn(state: RegistryState, claim: ClaimRecord): string[] {
  return [...claim.properties.keys()].filter(
    (property) => topOn(state, property) === claim,
  );
}

/** Whether a claim under an ended one was shown before it was covered: a kept frame always was (spec §3.4). */
export function heldBefore(claim: ClaimRecord, property: string): boolean {
  return claim.level === CLAIM_LEVELS.kept || claim.shown.has(property);
}

/**
 * Every channel a claim may move: the channels of each property it is on, since a return of a property moves all of its channels.
 * @param claim - The claim.
 * @returns The channels of its properties.
 */
export function propertyChannelsOf(claim: ClaimRecord): Channel[] {
  return [...claim.properties.keys()].flatMap((property) => [
    ...channelsOfProperty(property),
  ]);
}
