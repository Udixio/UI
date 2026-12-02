import type { MotionElement } from '../contract.js';
import {
  channelFrame,
  channelsOf,
  type Channel,
  type StyleKeyframe,
} from '../keyframes.js';
import { valuesNow } from '../player.js';
import {
  checkSources,
  listRunning,
  unlistRunning,
  type RunningStyle,
} from '../slots.js';
import type { ClaimSource } from './types.js';
import type { ClaimRecord, RegistryState } from './state.js';
import { shownAxisBase } from './split-bridge.js';
import { lastFrameOf, AXIS } from './stacks.js';

/** The name a listing gives to the animation of a claim, or to a return to rest. */
export const sourceName = (owner: ClaimRecord | undefined): string =>
  owner?.source.name ?? 'return to rest';

/**
 * In development, lists the registry's animation on a property as running, so that a component which animates the same property
 * is reported. A manual play is listed with its `cancel`: it is the component's own motion, which a motion bound by `motion()` has not.
 */
export function listOn(
  element: MotionElement,
  property: string,
  source: string,
  cancel?: () => void,
): RunningStyle | undefined {
  if (!__MOTION_CHECKS__) return undefined;
  const entry: RunningStyle = { properties: [property], source, cancel };
  listRunning(element, entry);
  checkSources(element, entry);
  return entry;
}

/** Forgets a listing made by `listOn`. */
export function unlistOn(
  element: MotionElement,
  listed: RunningStyle | undefined,
): void {
  if (listed !== undefined) unlistRunning(element, listed);
}

/** Channels whose values are unit-less, with 1 as their neutral value; the other channels are lengths and angles, neutral at 0. */
const UNITLESS_CHANNELS: ReadonlySet<Channel> = new Set([
  'opacity',
  'scale',
  'scaleX',
  'scaleY',
]);

/** The elements reported in development for an event that ends away from rest: once per element. */
const reportedAway = new WeakSet<MotionElement>();

function underValueOf(
  state: RegistryState,
  channel: Channel,
): number | undefined {
  if (AXIS.has(channel)) {
    const base = shownAxisBase(state);
    if (channel === 'scaleX') return base.scaleX;
    if (channel === 'scaleY') return base.scaleY;
    const length = channel === 'x' ? base.x : base.y;
    return length.endsWith('px') ? Number.parseFloat(length) : undefined;
  }
  const computed = valuesNow(state.element, [channel])[channel].trim();
  if (computed === 'none') return UNITLESS_CHANNELS.has(channel) ? 1 : 0;
  const value = Number.parseFloat(computed);
  return Number.isNaN(value) ? undefined : value;
}

/**
 * Whether an event that releases ends one of its numeric channels away from what is under it. After the release, each numeric value of
 * its end frame is read against the value under it: a string is never away. A list whose last keyframe is at `offset: 0` has no end
 * keyframe, and a play that ends on it ends on what is under. The tolerance is the spike's: 0.5 px (or degrees), 0.005 for a unit-less
 * value.
 * @param state - The registry of the element the event played on.
 * @param claim - The event, which has released.
 * @param shown - The channels it showed at its end.
 * @returns Whether a numeric channel ends away from what is under it.
 */
export function endsAwayFromRest(
  state: RegistryState,
  claim: ClaimRecord,
  shown: ReadonlySet<Channel>,
): boolean {
  const last = lastFrameOf(claim);
  const endsOnLast = last === claim.frames[claim.frames.length - 1];
  if (endsOnLast && last.offset === 0) return false;
  return [...channelsOf([last])].some((channel) => {
    if (!shown.has(channel)) return false;
    const wanted = channelFrame(last, channel)[channel];
    if (typeof wanted !== 'number') return false;
    const under = underValueOf(state, channel);
    const tolerance = UNITLESS_CHANNELS.has(channel) ? 0.005 : 0.5;
    return under !== undefined && Math.abs(wanted - under) > tolerance;
  });
}

/**
 * Reports in development, once per element, an event that releases away from what is under it.
 * @param element - The element.
 * @param source - The source of the event: its trigger, and its motion when it has a name.
 */
export function reportAway(element: MotionElement, source: ClaimSource): void {
  if (reportedAway.has(element)) return;
  reportedAway.add(element);
  const subject =
    source.motion === undefined
      ? source.name
      : '"' + source.motion + '" under ' + source.name;
  console.warn(
    '[@udixio/motion] ' +
      subject +
      " ends away from rest: end at rest, hold it with a state, or set atEnd: 'keep'.",
  );
}

/** The motions a development report has named, by their keyframes, with the triggers they were reported under. */
const reportedMotions = new WeakMap<readonly StyleKeyframe[], Set<string>>();

/**
 * Development: reports once per motion and trigger the channels that an earlier keyframe animates and the last one does not. A state
 * animates its last keyframe only, so these never show.
 */
export function reportUnshown(
  source: ClaimSource,
  keyframes: readonly StyleKeyframe[],
  last: StyleKeyframe,
): void {
  const lastChannels = channelsOf([last]);
  const unshown = [...channelsOf(keyframes.slice(0, -1))].filter(
    (channel) => !lastChannels.has(channel),
  );
  if (unshown.length === 0) return;
  const reported = reportedMotions.get(keyframes) ?? new Set<string>();
  if (reported.has(source.name)) return;
  reported.add(source.name);
  reportedMotions.set(keyframes, reported);
  const one = unshown.length === 1;
  const subject = source.motion === undefined ? '' : `"${source.motion}" `;
  console.warn(
    `[@udixio/motion] ${subject}under ${source.name}: ${unshown.join(', ')} ${one ? 'is' : 'are'} not in the last keyframe, so the state never shows ${one ? 'it' : 'them'}.`,
  );
}

/** The elements reported in development for an animation cancelled from outside: once per element. */
const reportedOutside = new WeakSet<MotionElement>();

/**
 * Development: reports once per element that an animation of a claim was cancelled from outside the registry, so that the claim is
 * cancelled. A detached element is not reported: its animations are cancelled with it.
 */
export function reportOutside(element: MotionElement, name: string): void {
  if (!__MOTION_CHECKS__ || !element.isConnected) return;
  if (reportedOutside.has(element)) return;
  reportedOutside.add(element);
  console.warn(
    '[@udixio/motion] an animation of ' +
      name +
      ' was cancelled from outside the registry: its claim is cancelled.',
  );
}
