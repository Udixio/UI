import type { MotionElement } from '../contract.js';
import { channelsOf, type Channel, type StyleKeyframe } from '../keyframes.js';
import type {
  ClaimView,
  ClaimSource,
  SettledVelocities,
  ClaimRegistry,
} from './types.js';
import { keyOf, type RegistryState, working } from './state.js';
import {
  channelSetOf,
  topOn,
  channelsOfProperty,
  propertyChannelsOf,
} from './stacks.js';
import { changeAtOnce } from './at-once.js';
import { finishPlay, velocityOfPlay } from './animations.js';
import { onTransitionEnd, releaseOn } from './lifecycle.js';
import { holdOn } from './hold.js';
import { playOn } from './play.js';
import { driveOn } from './drive.js';
import { externalOn } from './external.js';
import { reconcileSplits } from './split-port.js';
import { reportNoAnimate, reportTransform } from './reports.js';

/** The registries, by element. */
const registries = new WeakMap<MotionElement, ClaimRegistry>();

/**
 * The claims of an element, made on first use. Every claim on its channels goes through this registry, so that a channel shows
 * one animation at a time.
 * @param element - The element.
 * @returns Its registry.
 */
export function claimsOf(element: MotionElement): ClaimRegistry {
  let registry = registries.get(element);
  if (registry === undefined) {
    registry = registryOf(element);
    registries.set(element, registry);
  }
  return registry;
}

/**
 * Finishes at once the transitions of the states, and their returns, that the registry of an element holds on the given channels, so
 * that the rest a layout measures next is where the state is going (spec §3.9). Does nothing for an element that has no registry.
 * @param element - The element.
 * @param channels - The channels to settle.
 * @returns The velocity, per second of real time, that each channel of the finished transitions had (spec §9.2, point 5), or undefined
 * for an element with no registry.
 */
export function settleClaims(
  element: MotionElement,
  channels: Iterable<Channel>,
): SettledVelocities | undefined {
  return registries.get(element)?.settle(channels);
}

/** The registry of an element: the state its claims share, and the functions of `ClaimRegistry` over it. */
function registryOf(element: MotionElement): ClaimRegistry {
  const state: RegistryState = {
    element,
    claims: [],
    visible: new Map(),
    nextSequence: 0,
    stale: new Set(),
    queue: [],
    working: false,
    split: new Set(),
    reconcile: () => reconcileSplits(state),
  };
  const settle = (channels: Iterable<Channel>) =>
    working(state, () => settleOn(state, channels));
  return {
    hold: (source, frames, plan, options = {}) => {
      checkTransform(element, source, frames);
      return working(state, () =>
        holdOn(state, source, frames, plan, new Set(options.atOnce), options),
      );
    },
    play: (source, frames, plan, atEnd, options = {}) => {
      checkTransform(element, source, frames);
      reportNoAnimate(element, source);
      return working(state, () =>
        playOn(state, source, frames, plan, atEnd, options, options.from),
      );
    },
    drive: (source, frames, timeline, range, period) => {
      checkTransform(element, source, frames);
      reportNoAnimate(element, source);
      return working(state, () =>
        driveOn(state, source, frames, timeline, range, period),
      );
    },
    external: (source, channels, animations) =>
      working(state, () => externalOn(state, source, channels, animations)),
    settle,
    claims: () => viewsOf(state),
    forget: (owner) => working(state, () => forgetOn(state, owner)),
  };
}

/** Development: reports a claim of the new model whose frames write `transform` on an element with a layout (spec §3.8). */
function checkTransform(
  element: MotionElement,
  source: ClaimSource,
  frames: readonly StyleKeyframe[],
): void {
  if (__MOTION_CHECKS__ && channelsOf(frames).has('transform'))
    reportTransform(element, source);
}

/** Cancels every claim of an owner, and with them the kept frames it left: each one ends as its `handle.cancel()` ends it. */
function forgetOn(state: RegistryState, owner: object): void {
  const claims = state.claims.filter(
    (other) => other.source.owner === owner && !other.external,
  );
  changeAtOnce(state, claims.flatMap(propertyChannelsOf), () => {
    for (const claim of claims) releaseOn(state, claim, 'cancel');
  });
}

/** The claims a registry lists, channel by channel. */
function viewsOf(state: RegistryState): ClaimView[] {
  return state.claims.flatMap((claim) =>
    [...channelSetOf(claim)].map((channel) => ({
      channel,
      level: claim.level,
      source: claim.source.name,
      top: topOn(state, keyOf(state, channel)) === claim,
      owner: claim.source.owner,
    })),
  );
}

/**
 * Finishes at once the transitions of the states, and their returns, that write one of the given channels. An event keeps playing and
 * its end is not applied early; holds and drivers stay as they are. Returns the velocity of each channel of the transitions it finishes,
 * read before they end: a state tween's transition has one, and a transition the registry played itself has none (spec §9.2, point 5).
 */
function settleOn(
  state: RegistryState,
  channels: Iterable<Channel>,
): SettledVelocities {
  const wanted = new Set(channels);
  const velocities: SettledVelocities = {};
  for (const [property, visible] of state.visible) {
    if (visible.transition === undefined || visible.owner?.atEnd !== undefined)
      continue;
    if (
      ![...channelsOfProperty(property)].some((channel) => wanted.has(channel))
    )
      continue;
    Object.assign(velocities, velocityOfPlay(visible.transition, property));
    finishPlay(visible.transition);
    // The hold takes the transition's place now: the reaction to `finished` would create it after an animation the caller makes
    // above it, which would hide that animation (spec §3.9).
    onTransitionEnd(state, property, visible, 'finished');
  }
  return velocities;
}
