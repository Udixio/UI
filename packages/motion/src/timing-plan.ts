import type { MotionElement } from './contract.js';
import { boundedCache } from './bounded-cache.js';
import {
  channelsOf,
  channelsOfKey,
  SPATIAL_PROPERTIES,
  type Channel,
  type StyleKeyframe,
} from './keyframes.js';
import type { SpringRef } from './motion-spec.js';
import { isSpringParams, isValidSpringParams } from './spring.js';
import {
  routeTimingWithEvaluator,
  type TimingSupport,
} from './timing-routing.js';
import type { CurveTiming, MotionScheme, Timing } from './tokens.js';
import { probeWaapiEasing } from './waapi-probe.js';

/** The speed a motion plays at: an event takes the default springs, a state the fast ones, a driver none (the model, §3.2). */
export type Contract = 'event' | 'state' | 'driver';

/** Properties that play on one timing: the channels it animates and the timing they share. */
export interface TimingGroup {
  readonly channels: ReadonlySet<Channel>;
  readonly timing: Timing;
}

/** The groups of a play, its delay already multiplied by the scale, and the scale it was planned at. */
export interface TimingPlan {
  readonly groups: readonly TimingGroup[];
  readonly delay: number;
  readonly scale: number;
}

/** The springs of an event and of a state: spatial properties take the first, the others the second. */
const SPRINGS: Record<
  'event' | 'state',
  { spatial: SpringRef; effects: SpringRef }
> = {
  event: {
    spatial: 'spring.default.spatial',
    effects: 'spring.default.effects',
  },
  state: { spatial: 'spring.fast.spatial', effects: 'spring.fast.effects' },
};

/** The spring of every property of an exit, so that nothing overshoots while it leaves. */
export const EXIT_SPRING: SpringRef = 'spring.default.effects';

/** The seeking length of a driver's animation: at step 3/8, only the scroll animation's (loop's timing comes at its step). */
export const DRIVER_TIMING: CurveTiming = {
  duration: 'duration.extraLong4',
  easing: 'easing.linear',
};

/** Channels grouped by the content of their timing, in the order their timings are first met. */
function groupsOf(
  channels: readonly Channel[],
  timingOf: (channel: Channel) => Timing,
): TimingGroup[] {
  const groups = new Map<string, { channels: Set<Channel>; timing: Timing }>();
  for (const channel of channels) {
    const timing = timingOf(channel);
    const key = contentOf(timing);
    const group = groups.get(key);
    if (group === undefined)
      groups.set(key, { channels: new Set([channel]), timing });
    else group.channels.add(channel);
  }
  return [...groups.values()];
}

/** A timing as a key of its content: a token is its name, a free spring or a curve its entries, with their keys sorted. */
function contentOf(timing: Timing): string {
  if (typeof timing === 'string') return timing;
  return JSON.stringify(
    Object.entries(timing).sort(([a], [b]) => (a === b ? 0 : a < b ? -1 : 1)),
  );
}

/**
 * The timing of the `timingBy` key that names a channel: the key that writes the fewest channels, so that `x` wins over
 * `translate` and `scaleX` over `scale`. Two keys that write the same channels are refused by validation (`duplicate-key`),
 * so no tie reaches this rule. Undefined when no key names it.
 */
function timingByKeyOf(
  channel: Channel,
  timingBy: Readonly<Record<string, Timing>> = {},
): Timing | undefined {
  let named: { width: number; timing: Timing } | undefined;
  for (const [key, timing] of Object.entries(timingBy)) {
    const writes = channelsOfKey(key);
    if (timing === undefined || !writes.includes(channel)) continue;
    if (named === undefined || writes.length < named.width)
      named = { width: writes.length, timing };
  }
  return named?.timing;
}

/**
 * The groups of a play: the channels grouped by the content of their timing. A channel takes the timing of its `timingBy`
 * key, else `timing`, else the spring of an exit (`EXIT_SPRING`), else the default spring of its kind: spatial properties take
 * the first spring of their contract, the others the second, and spatial channels are listed first. A driver has one linear
 * group. The delay is multiplied by the scale; a driver has none.
 */
export function planTiming(
  frames: readonly StyleKeyframe[],
  request: {
    contract: Contract;
    exit?: boolean;
    timing?: Timing;
    timingBy?: Readonly<Record<string, Timing>>;
    delay?: number;
    scale: number;
  },
): TimingPlan {
  const channels = [...channelsOf(frames)];
  const { scale } = request;
  if (request.contract === 'driver')
    return { groups: groupsOf(channels, () => DRIVER_TIMING), delay: 0, scale };
  const delay = (request.delay ?? 0) * scale;
  const springs = SPRINGS[request.contract];
  const isSpatial = (channel: Channel): boolean =>
    SPATIAL_PROPERTIES.has(channel);
  const defaultOf = (channel: Channel): Timing => {
    if (request.exit) return EXIT_SPRING;
    return isSpatial(channel) ? springs.spatial : springs.effects;
  };
  const timingOf = (channel: Channel): Timing =>
    timingByKeyOf(channel, request.timingBy) ??
    request.timing ??
    defaultOf(channel);
  const spatial = channels.filter(isSpatial);
  const others = channels.filter((channel) => !isSpatial(channel));
  return { groups: groupsOf([...spatial, ...others], timingOf), delay, scale };
}

/** The support of a candidate easing on the WAAPI provider, as the probe of this element reports it. */
export function waapiSupport(
  element: MotionElement,
  candidate: { easing: string },
): TimingSupport {
  const { status } = probeWaapiEasing(element, candidate.easing);
  if (status === 'accepted') return 'supported';
  return status === 'refused' ? 'refused' : 'unknown';
}

/** The most routes kept: an inline spec may compute its params at each render, so the least recently used route goes first. */
const TIMING_ROUTE_CACHE = 64;
const waapiTimings = boundedCache<
  string,
  { duration: number; easing: string } | null
>(TIMING_ROUTE_CACHE);

/**
 * Duration and easing of a timing on the WAAPI provider, or null when it cannot be played. Cached per timing
 * and scheme: easing support does not change during a page's life, so the route is resolved once.
 */
export function resolveWaapiTiming(
  target: MotionElement,
  timing: Timing,
  scheme: MotionScheme,
): { duration: number; easing: string } | null {
  // An invalid free spring is refused before it is keyed: its raw params would share a key with a valid spring.
  if (isSpringParams(timing) && !isValidSpringParams(timing)) return null;
  const key =
    typeof timing === 'string'
      ? `${scheme}|${timing}`
      : isSpringParams(timing)
        ? `${scheme}|${timing.stiffness}|${timing.dampingRatio}`
        : `${scheme}|${JSON.stringify(timing)}`;
  const cached = waapiTimings.get(key);
  if (cached !== undefined) return cached;
  const route = routeTimingWithEvaluator(
    timing,
    { scheme, backend: 'waapi' },
    (candidate) => waapiSupport(target, candidate),
  );
  const resolved =
    route.status === 'resolved'
      ? { duration: route.duration, easing: route.easing }
      : null;
  waapiTimings.set(key, resolved);
  return resolved;
}
