import { CLAIM_LEVELS } from '../built-in-triggers.js';
import { propertyOf, type Channel } from '../keyframes.js';
import {
  NO_REPEAT,
  type TimingGroup,
  type TimingPlan,
} from '../timing-plan.js';

/**
 * What orders two claims on a channel: their level, their rank at that level (`ClaimSource.order`, or else the order they started
 * in), and the sequence in which they started.
 */
export interface ClaimEntry {
  readonly level: number;
  readonly order: number;
  readonly sequence: number;
}

/**
 * Compares two claims: positive when `a` is above `b`. The level decides, then the rank, then the later start.
 * @param a - A claim.
 * @param b - Another claim.
 * @returns The difference of their places, positive when `a` is above.
 */
export function compareClaims(a: ClaimEntry, b: ClaimEntry): number {
  return a.level - b.level || a.order - b.order || a.sequence - b.sequence;
}

/** Where a channel goes when its top claim stops: to a state's frame, to a kept frame, to something that runs, or to rest. */
export type HandBackAim = 'state' | 'kept' | 'running' | 'rest';

/**
 * The aim of a hand-back: what the highest claim under the stopping one is. `runs` marks an animation the registry does not own
 * (a driver, a legacy loop), which keeps running under the return. At one level, what runs is the higher: the aim does not depend
 * on the order of the claims.
 * @param under - The claims under the stopping one, in any order.
 * @returns What the return aims at.
 */
export function handBackAim(
  under: readonly { level: number; runs: boolean }[],
): HandBackAim {
  let top: { level: number; runs: boolean } | undefined;
  for (const claim of under) {
    if (
      top === undefined ||
      claim.level > top.level ||
      (claim.level === top.level && claim.runs && !top.runs)
    )
      top = claim;
  }
  if (top === undefined) return 'rest';
  if (top.runs) return 'running';
  return top.level === CLAIM_LEVELS.kept ? 'kept' : 'state';
}

/**
 * The plan of a return: each property moves on the timing of the first plan that plays one of its channels, so the stopping claim's
 * own timing comes before the one it returns to, and a property has one animation (spec §3.4). The scale is the stopping claim's, and
 * a return has no delay.
 */
export function returnPlan(
  channels: ReadonlySet<Channel>,
  plans: readonly TimingPlan[],
): TimingPlan {
  const groups = new Map<
    string,
    { channels: Set<Channel>; timing: TimingGroup['timing'] }
  >();
  for (const channel of channels) {
    const property = propertyOf(channel);
    const timing = plans
      .flatMap((plan) => plan.groups)
      .find((group) =>
        [...group.channels].some((other) => propertyOf(other) === property),
      )?.timing;
    if (timing === undefined) continue;
    const key = typeof timing === 'string' ? timing : JSON.stringify(timing);
    const group = groups.get(key) ?? { channels: new Set<Channel>(), timing };
    group.channels.add(channel);
    groups.set(key, group);
  }
  return {
    groups: [...groups.values()],
    delay: 0,
    scale: plans[0].scale,
    repeat: NO_REPEAT,
  };
}
