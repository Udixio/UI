import type { MotionElement } from './contract.js';
import { boundedCache } from './bounded-cache.js';
import {
  channelsOf,
  channelsOfKey,
  propertyOf,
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

/** How a play repeats: its whole number of iterations, and whether each iteration plays back and forth (spec §3.1). */
export interface Repeat {
  readonly iterations: number;
  readonly alternate: boolean;
}

/** The repeat of a play that runs once, forward. */
export const NO_REPEAT: Repeat = /* @__PURE__ */ Object.freeze({
  iterations: 1,
  alternate: false,
});

/** The groups of a play, its delay already multiplied by the scale, the scale it was planned at, and how it repeats. */
export interface TimingPlan {
  readonly groups: readonly TimingGroup[];
  readonly delay: number;
  readonly scale: number;
  /** How the play repeats. A state holds its last keyframe and a driver is sought, so theirs runs once; a plan without one runs once. */
  readonly repeat?: Repeat;
}

/** A plan with no timing group: its play has nothing to animate, so it ends inside the call that makes it. */
export const AT_ONCE_PLAN: TimingPlan = {
  groups: [],
  delay: 0,
  scale: 1,
  repeat: NO_REPEAT,
};

/**
 * The plan of a play that starts `ms` later: its delay is added to, and nothing else changes. A plan with no group changes at once,
 * so it is not delayed. `ms` is already multiplied by the motion scale, as a cascade's delay is.
 * @param plan - The plan.
 * @param ms - The delay to add, in milliseconds at the scale of the plan.
 * @returns The plan, delayed.
 */
export function delayedPlan(plan: TimingPlan, ms: number): TimingPlan {
  if (ms === 0 || plan.groups.length === 0) return plan;
  return { ...plan, delay: plan.delay + ms };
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

/** The seeking length of a scroll or a pointer driver, which read no timing of their own. A loop plans as an event and reads its motion's timing (`triggers/loop.ts`). */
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

/** The motions a development report has named: each is reported once, by its frames. */
const reportedRepeats = new WeakSet<readonly StyleKeyframe[]>();

/**
 * The repeat of a play. An event plays its iterations and its alternate; a state holds its last keyframe and a driver is sought, so
 * they read neither, and development reports once per motion that a state or a driver was given them.
 */
function repeatOf(
  frames: readonly StyleKeyframe[],
  request: { contract: Contract; iterations?: number; alternate?: boolean },
): Repeat {
  if (request.contract !== 'event') {
    if (request.alternate === true || (request.iterations ?? 1) !== 1)
      reportRepeatNotRead(frames);
    return NO_REPEAT;
  }
  return {
    iterations: request.iterations ?? 1,
    alternate: request.alternate ?? false,
  };
}

/** In development, reports once per motion that iterations and alternate are not read under a state or a driver. */
function reportRepeatNotRead(frames: readonly StyleKeyframe[]): void {
  if (!__MOTION_CHECKS__ || reportedRepeats.has(frames)) return;
  reportedRepeats.add(frames);
  console.warn(
    '[@udixio/motion] iterations and alternate are not read under a state or a driver: the motion plays once.',
  );
}

/**
 * The groups of a play: the channels grouped by the content of their timing. A channel takes the timing of its `timingBy`
 * key, else `timing`, else the spring of an exit (`EXIT_SPRING`), else the default spring of its kind: spatial properties take
 * the first spring of their contract, the others the second, and spatial channels are listed first. A driver has one linear
 * group. The delay is multiplied by the scale; a driver has none. The repeat is an event's; a state's and a driver's runs once.
 */
export function planTiming(
  frames: readonly StyleKeyframe[],
  request: {
    contract: Contract;
    exit?: boolean;
    timing?: Timing;
    timingBy?: Readonly<Record<string, Timing>>;
    delay?: number;
    /** How many times the play runs: a whole number above 0. Read for an event only. */
    iterations?: number;
    /** Whether each iteration plays back and forth. Read for an event only. */
    alternate?: boolean;
    scale: number;
  },
): TimingPlan {
  const channels = [...channelsOf(frames)];
  const { scale } = request;
  const repeat = repeatOf(frames, request);
  if (request.contract === 'driver')
    return {
      groups: groupsOf(channels, () => DRIVER_TIMING),
      delay: 0,
      scale,
      repeat,
    };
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
  return {
    groups: groupsOf([...spatial, ...others], timingOf),
    delay,
    scale,
    repeat,
  };
}

/**
 * The groups of a play with each property on one timing: a property takes the timing of the first group that plays one of its
 * channels, so that its channels share one animation. Two timings of one property are the request for its split (spec §4.1 (b)),
 * which the play asks for before its animations are made (`splitForClaim`); where the property cannot split, it plays on the first group's timing.
 * @param groups - The timing groups of a plan.
 * @returns The groups, with the channels of each property in the group of its first timing.
 */
export function groupsOnePerProperty(
  groups: readonly TimingGroup[],
): TimingGroup[] {
  const firstTiming = new Map<string, Timing>();
  for (const group of groups)
    for (const channel of group.channels) {
      const property = propertyOf(channel);
      if (!firstTiming.has(property)) firstTiming.set(property, group.timing);
    }
  const merged = new Map<string, { channels: Set<Channel>; timing: Timing }>();
  for (const group of groups)
    for (const channel of group.channels) {
      const timing = firstTiming.get(propertyOf(channel)) ?? group.timing;
      const key = contentOf(timing);
      const entry = merged.get(key) ?? {
        channels: new Set<Channel>(),
        timing,
      };
      entry.channels.add(channel);
      merged.set(key, entry);
    }
  return [...merged.values()];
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
const waapiTimings = /* @__PURE__ */ boundedCache<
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
