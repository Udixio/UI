import { settledHandle } from '../compose.js';
import {
  channelsOf,
  readKeyframes,
  type Channel,
  type StyleKeyframe,
} from '../keyframes.js';
import type { TimingPlan } from '../timing-plan.js';
import type { ClaimSource, ClaimListeners, PlayedClaim } from './types.js';
import { type AtEnd, type RegistryState, recordOf } from './state.js';
import { stackOn, topOn } from './stacks.js';
import { replaceVisible, endEvent } from './lifecycle.js';
import { checkCoveredOn } from './reports.js';
import { startOn, handleOf } from './start.js';
import { expectClaim, reconsiderSplits, splitForClaim } from './split-port.js';

/**
 * Starts an event: it plays every keyframe on each property it is the top of. An event that interrupts what shows a property starts
 * from the values shown; on an idle property it starts from its first keyframe. An event with nothing to animate ends at once. `given`, when the caller gives one, is where it starts on each property.
 */
export function playOn(
  state: RegistryState,
  source: ClaimSource,
  keyframes: readonly StyleKeyframe[],
  plan: TimingPlan,
  atEnd: AtEnd,
  listeners: ClaimListeners,
  given?: 'first' | 'current',
): PlayedClaim {
  // A play of no keyframe plays nothing: it starts and finishes in this call, and writes nothing.
  if (keyframes.length === 0) {
    if (listeners.onStart !== undefined) state.queue.push(listeners.onStart);
    if (listeners.onSettle !== undefined) {
      const { onSettle } = listeners;
      state.queue.push(() => onSettle('finished'));
    }
    return { handle: settledHandle() };
  }
  expectClaim(state, channelsOf(keyframes), plan);
  splitForClaim(state, source, plan, keyframes, new Set());
  const claim = recordOf(
    state,
    source,
    readKeyframes(keyframes),
    plan,
    atEnd,
    listeners.onSettle,
  );
  state.claims.push(claim);
  let top = false;
  for (const property of [...claim.properties.keys()]) {
    if (topOn(state, property) !== claim) {
      checkCoveredOn(state.element, property, claim);
      continue;
    }
    top = true;
    const shown =
      state.visible.has(property) ||
      stackOn(state, property).some((other) => other.runs === true);
    const from = given ?? (shown ? 'current' : 'first');
    replaceVisible(
      state,
      property,
      () => startOn(state, claim, property, new Set<Channel>(), from),
      true,
    );
  }
  reconsiderSplits(state);
  if (listeners.onStart !== undefined) state.queue.push(listeners.onStart);
  if (claim.pending === 0) {
    if (top || claim.properties.size === 0) claim.played = true;
    endEvent(state, claim);
  }
  return { handle: handleOf(state, claim) };
}
