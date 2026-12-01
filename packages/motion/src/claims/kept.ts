import { CLAIM_LEVELS } from '../built-in-triggers.js';
import {
  channelFrame,
  clearedChannelsOf,
  propertyOf,
  readKeyframes,
  type Channel,
} from '../keyframes.js';
import {
  pendingOutcome,
  type ClaimRecord,
  type RegistryState,
  leave,
} from './state.js';
import { channelsOn, lastFrameOf, endChannelsOn } from './stacks.js';
import { markStale, baseAt, rebaseOn } from './frames.js';
import { NO_REPEAT } from '../timing-plan.js';

/**
 * Removes the kept claim of a channel, without showing what is under it: the caller does that. Whether there was one.
 */
function dropKept(state: RegistryState, channel: Channel): boolean {
  const before = state.claims.length;
  state.claims = state.claims.filter(
    (other) =>
      !(
        other.level === CLAIM_LEVELS.kept &&
        other.properties.get(propertyOf(channel))?.has(channel) === true
      ),
  );
  return state.claims.length < before;
}

/**
 * Keeps the last keyframe of an event on one of its properties: one kept claim (level 2) per channel the last keyframe writes, each
 * holding only that channel, as data. A kept claim replaces the one its channel had, whoever kept it.
 */
export function keepOn(
  state: RegistryState,
  claim: ClaimRecord,
  property: string,
): void {
  const last = lastFrameOf(claim);
  for (const channel of endChannelsOn(claim, property)) {
    dropKept(state, channel);
    const sequence = state.nextSequence++;
    const outcome = pendingOutcome(state.queue);
    outcome.settle('finished');
    state.claims.push({
      source: {
        level: CLAIM_LEVELS.kept,
        name: claim.source.name,
        owner: claim.source.owner,
      },
      level: CLAIM_LEVELS.kept,
      order: sequence,
      sequence,
      frames: readKeyframes([channelFrame(last, channel)]),
      // A kept frame is one keyframe of data: it runs once, whatever repeat the play that kept it had.
      plan: { ...claim.plan, repeat: NO_REPEAT },
      base: baseAt(state, claim, property),
      based: new Set([property]),
      properties: new Map([[property, new Set([channel])]]),
      pending: 0,
      played: true,
      starts: [],
      outcome,
      released: false,
      shown: new Set(),
    });
  }
}

/**
 * A higher claim takes a property of an event. An event that keeps leaves the property's last keyframe as data (its kept claims, and
 * the kept frames its `null`s clear are dropped) before the claim taking the property is built. An event with no property left
 * leaves the registry.
 */
export function coverEvent(
  state: RegistryState,
  claim: ClaimRecord,
  property: string,
): void {
  if (claim.released) return;
  if (claim.atEnd === 'keep') {
    keepOn(state, claim, property);
    for (const channel of clearedChannelsOf(lastFrameOf(claim)))
      if (propertyOf(channel) === property && dropKept(state, channel))
        markStale(state, [channel]);
  }
  claim.properties.delete(property);
  if (claim.properties.size === 0) leave(state, claim);
}

/**
 * Removes the kept frames of a property, both channels and whoever kept them, once their hold was cancelled from outside: nothing is
 * built again, and the channels show what is under them.
 */
export function dropKeptOn(state: RegistryState, property: string): void {
  const kept = state.claims.filter(
    (claim) =>
      claim.level === CLAIM_LEVELS.kept && claim.properties.has(property),
  );
  const channels = kept.flatMap((claim) => [...channelsOn(claim, property)]);
  for (const claim of kept) leave(state, claim);
  rebaseOn(state, channels);
  for (const channel of channels) state.stale.delete(channel);
}
