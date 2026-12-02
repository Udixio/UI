import { AXIS_CHANNELS } from '../axes.js';
import type { MotionHandle } from '../contract.js';
import {
  channelsOf,
  readKeyframes,
  type Channel,
  type StyleKeyframe,
} from '../keyframes.js';
import type { TimingPlan } from '../timing-plan.js';
import type { ClaimSource, ClaimListeners, HeldClaim } from './types.js';
import {
  type ClaimRecord,
  type RegistryState,
  working,
  recordOf,
} from './state.js';
import { channelsOn, topOn, propertyChannelsOf } from './stacks.js';
import { reportUnshown } from './reports.js';
import { flyingOn } from '../layout-loader.js';
import { allAtOnce, changeAtOnce } from './at-once.js';
import { settleClaim } from './animations.js';
import { replaceVisible, releaseOn } from './lifecycle.js';
import { checkCoveredOn } from './reports.js';
import { startOn, handleOf } from './start.js';
import { expectClaim, reconsiderSplits, splitForClaim } from './split-port.js';

/**
 * Starts a state: it is the top on each property it writes, or it is covered there. A covered property gets no animation, and its
 * frame is only recorded. Only the last keyframe is claimed.
 */
export function holdOn(
  state: RegistryState,
  source: ClaimSource,
  keyframes: readonly StyleKeyframe[],
  plan: TimingPlan,
  atOnce: ReadonlySet<Channel>,
  listeners: ClaimListeners,
): HeldClaim {
  const read = readKeyframes(keyframes);
  const last = read[read.length - 1];
  if (__MOTION_CHECKS__) reportUnshown(source, keyframes, last);
  // In flight, the axes of the hold change at once: the change is then the change of a retarget (spec §3.9).
  const at = flyingOn(state.element)
    ? new Set([...atOnce, ...AXIS_CHANNELS])
    : atOnce;
  expectClaim(state, channelsOf([last]), plan);
  splitForClaim(state, source, plan, [last], at);
  const claim = recordOf(
    state,
    source,
    readKeyframes([last]),
    plan,
    undefined,
    listeners.onSettle,
  );
  state.claims.push(claim);
  let top = false;
  const show = (): void => {
    for (const [property] of claim.properties) {
      if (topOn(state, property) !== claim) {
        checkCoveredOn(state.element, property, claim);
        continue;
      }
      top = true;
      replaceVisible(
        state,
        property,
        () => startOn(state, claim, property, at, 'current'),
        true,
        allAtOnce(channelsOn(claim, property), at),
      );
    }
  };
  changeAtOnce(state, propertyChannelsOf(claim), show);
  reconsiderSplits(state);
  // What it replaced is queued by now, so the start of this claim follows it, and its own outcome follows the start.
  if (listeners.onStart !== undefined) state.queue.push(listeners.onStart);
  // A hold covered on every property from its start settles 'cancelled'; one shown at once, or with nothing to show, has reached its frame.
  if (claim.pending === 0) {
    if (top || claim.properties.size === 0) claim.played = true;
    settleClaim(claim);
  }
  return {
    handle: handleOf(state, claim),
    release: (options = {}) =>
      working(state, () => releaseHeldOn(state, claim, options)),
  };
}

/**
 * Releases a hold. In flight, the axes of the release change at once, so the release is the change of a retarget (spec §3.9).
 * @param state - The registry of the element.
 * @param claim - The hold.
 * @param options - The release's listeners, and the channels that change at once.
 * @returns The handle of the return.
 */
function releaseHeldOn(
  state: RegistryState,
  claim: ClaimRecord,
  options: ClaimListeners & { readonly atOnce?: Iterable<Channel> },
): MotionHandle {
  const atOnce = new Set(options.atOnce);
  if (flyingOn(state.element))
    for (const channel of AXIS_CHANNELS) atOnce.add(channel);
  return releaseOn(state, claim, 'release', atOnce, options);
}
