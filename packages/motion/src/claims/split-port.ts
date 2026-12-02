// The registry's one door to the split per axis (spec §4.3; §12, ruling 23). The functions of the split live in the `axis-split` entry,
// which provides them once it has evaluated in this copy of the package. Until then each answer is the one of a registry in which nothing
// is split: only the entry adds to `state.split`, so such a registry is whole, as the registry of a window that cannot split.
import { readAxisBase, type AxisBase } from '../axis-base.js';
import type { SplitProperty } from '../axis-names.js';
import { axisSplitModule } from '../feature-loader.js';
import { propertyOf, type Channel, type StyleKeyframe } from '../keyframes.js';
import type { TimingPlan } from '../timing-plan.js';
import type { RegistryState } from './state.js';
import type { ClaimSource } from './types.js';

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
 * Enters the split of each property that a claim about to be recorded needs, before the claim is recorded (spec §4.1).
 * @param state - The registry of the element.
 * @param source - The source of the claim, which gives its level and its rank.
 * @param plan - The timing plan of the claim.
 * @param frames - The keyframes the claim plays.
 * @param atOnce - The channels that change at once when the claim shows.
 */
export function splitForClaim(
  state: RegistryState,
  source: ClaimSource,
  plan: TimingPlan,
  frames: readonly StyleKeyframe[],
  atOnce: ReadonlySet<Channel>,
): void {
  axisSplitModule()?.splitForClaim(state, source, plan, frames, atOnce);
}

/**
 * Enters or merges the split of each property, as its claims say, without refreshing the bridges (spec §4.1).
 * @param state - The registry of the element.
 */
export function reconsiderSplits(state: RegistryState): void {
  axisSplitModule()?.reconsiderSplits(state);
}

/**
 * Settles the splits of a registry at the end of each of its calls, and makes its bridges again in the task of the call (spec §4.2).
 * @param state - The registry of the element.
 */
export function reconcileSplits(state: RegistryState): void {
  axisSplitModule()?.reconcileSplits(state);
}

/**
 * Makes the bridges of a registry again, in the task of an operation that changed an axis (spec §4.2).
 * @param state - The registry of the element.
 */
export function refreshBridges(state: RegistryState): void {
  axisSplitModule()?.refreshBridges(state);
}

/**
 * The axis base a split property began from, which carries its third value (spec §4.2).
 * @param state - The registry of the element.
 * @param property - The property.
 * @returns The base, or undefined while the property is not split.
 */
export function splitBaseOf(
  state: RegistryState,
  property: SplitProperty,
): AxisBase | undefined {
  return axisSplitModule()?.splitBaseOf(state, property);
}

/**
 * The axis base the element shows now: the bridges of the split are read through their custom properties (spec §4.2).
 * @param state - The registry of the element.
 * @returns The axis base, as the element shows its axes.
 */
export function shownAxisBase(state: RegistryState): AxisBase {
  return axisSplitModule()?.shownAxisBase(state) ?? readAxisBase(state.element);
}

/**
 * WAAPI keyframes with the named axes of a split property written as their axis properties (spec §4.2). Without the entry nothing is
 * split, and the keyframes are copied as they are.
 * @param keyframes - WAAPI keyframes, as `toWaapiKeyframes` writes them.
 * @param channels - The channels the animation plays.
 * @param split - The properties split now.
 * @returns The keyframes that write the axis properties.
 */
export function splitKeyframes(
  keyframes: readonly Keyframe[],
  channels: ReadonlySet<string>,
  split: ReadonlySet<SplitProperty>,
): Keyframe[] {
  return (
    axisSplitModule()?.splitKeyframes(keyframes, channels, split) ??
    keyframes.map((keyframe) => ({ ...keyframe }))
  );
}
