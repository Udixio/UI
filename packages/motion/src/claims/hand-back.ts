import type { Channel } from '../keyframes.js';
import type { TimingPlan } from '../timing-plan.js';
import { changesAtOnce } from './at-once.js';
import { handBackAim, returnPlan } from './order.js';
import type { ClaimRecord, RegistryState, Stop } from './state.js';
import {
  channelsOn,
  channelsOfProperty,
  heldBefore,
  stackOn,
} from './stacks.js';

/**
 * What a property hands back when its top claim stops: the held claim under it (`held`), a return played from what is under it
 * (`played`, with the channels it writes and its plan), or nothing (`none`). `target` is the claim under the return, when there is one.
 */
export type HandBack =
  | { readonly kind: 'none' }
  | { readonly kind: 'held'; readonly target: ClaimRecord }
  | {
      readonly kind: 'played';
      readonly target: ClaimRecord | undefined;
      readonly channels: ReadonlySet<Channel>;
      readonly plan: TimingPlan;
    };

/**
 * The hand-back of a property when `stopping` stops with `stop`, given what is under it now. Pure: it reads the claims, and nothing
 * is shown or cancelled.
 * @param state - The registry of the element.
 * @param stopping - The claim that stops.
 * @param property - The property it stops.
 * @param stop - How it stops.
 * @param atOnce - The channels that change at once when it stops.
 * @returns The hand-back.
 */
export function handBackOn(
  state: RegistryState,
  stopping: ClaimRecord,
  property: string,
  stop: Stop,
  atOnce: ReadonlySet<Channel>,
): HandBack {
  const under = stackOn(state, property);
  const aim = handBackAim(
    under.map((claim) => ({ level: claim.level, runs: claim.runs === true })),
  );
  const instant = changesAtOnce(stop, stopping, property, atOnce);
  if ((aim === 'state' || aim === 'kept') && under.length > 0) {
    const target = under[0];
    const atOnceTarget =
      stop === 'release'
        ? instant
        : stop === 'cancel' || heldBefore(target, property);
    if (atOnceTarget) return { kind: 'held', target };
    const channels: ReadonlySet<Channel> = new Set(
      channelsOfProperty(property),
    );
    // A covered state that arrives takes its own timing first; a claim that stops hands back with its own.
    const plans =
      stop === 'end'
        ? [target.plan, stopping.plan, ...under.map((claim) => claim.plan)]
        : [stopping.plan, ...under.map((claim) => claim.plan)];
    return {
      kind: 'played',
      target,
      channels,
      plan: returnPlan(channels, plans),
    };
  }
  // Over what runs or over rest: a release goes to the underlying value, live; the other stops hand back nothing.
  if (stop !== 'release' || instant || stopping.runs === true)
    return { kind: 'none' };
  const channels = channelsOn(stopping, property);
  return {
    kind: 'played',
    target: undefined,
    channels,
    plan: returnPlan(channels, [stopping.plan]),
  };
}

/**
 * Whether the return of a stop animates: it is played, and its plan has groups to animate. Only such a return starts from the values
 * the replaced animation shows; a return at once, or none, needs none of them, so they are not read.
 * @param state - The registry of the element.
 * @param stopping - The claim that stops.
 * @param property - The property it stops.
 * @param stop - How it stops.
 * @param atOnce - The channels that change at once when it stops.
 * @returns Whether the return animates.
 */
export function returnAnimates(
  state: RegistryState,
  stopping: ClaimRecord,
  property: string,
  stop: Stop,
  atOnce: ReadonlySet<Channel>,
): boolean {
  const hand = handBackOn(state, stopping, property, stop, atOnce);
  return hand.kind === 'played' && hand.plan.groups.length > 0;
}
