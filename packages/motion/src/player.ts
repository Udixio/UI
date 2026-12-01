import type { AxisBase } from './axis-base.js';
import { composeHandles, settledHandle } from './compose.js';
import type { MotionElement, MotionHandle } from './contract.js';
import {
  cssName,
  endFrameOf,
  isMotionFrames,
  toWaapiKeyframes,
  writesProperty,
  type Channel,
  type MotionFrames,
  type StyleKeyframe,
} from './keyframes.js';
import {
  groupsOnePerProperty,
  NO_REPEAT,
  resolveWaapiTiming,
  type TimingPlan,
} from './timing-plan.js';
import { schemeOf, type MotionScheme, type Timing } from './tokens.js';

/** The animations a play created, and the handle that drives them. */
export interface PlayedAnimations {
  /** Drives every animation of the play; `cancel` removes them, finished or not. */
  readonly handle: MotionHandle;
  /** One per timing group with a channel to play, when the player plays them; none when the play ended at once or a state tween played it. */
  readonly animations: readonly Animation[];
  /**
   * Set when a state tween played the timing groups: the registry sees the transition through `handle` alone. It holds the first group's
   * own handle and timing, which a tween that replaces this transition reads as `interrupted`.
   */
  readonly tweened?: {
    readonly handle: MotionHandle;
    readonly timing: Timing;
  };
}

/**
 * How a state goes from where a property is to where it must be (the model, §3.9). It returns the handle that plays the request, or
 * `undefined` to decline it: the registry then plays the transition by its own path, as if no tween were installed.
 */
export type StateTween = (request: {
  element: MotionElement;
  /** WAAPI keyframes: the current values, then the target; or the current values alone, for a live end. */
  keyframes: Keyframe[];
  timing: Timing;
  /** Milliseconds before it starts, as the motion writes them; the tween multiplies them by the scale, as its duration. */
  delay: number;
  scale: number;
  /** The transition being replaced, when it was a state tween: already cancelled, its handle keeps the time and velocity it had. */
  interrupted?: { handle: MotionHandle; timing: Timing };
}) => MotionHandle | undefined;

/** The state tween a play goes through, and the transition it replaces when that transition came from a tween. */
export interface StateTweenUse {
  readonly tween: StateTween;
  readonly interrupted?: {
    readonly handle: MotionHandle;
    readonly timing: Timing;
  };
  /**
   * Cancels the transition the play replaces. `playPlan` calls it after the values the play starts from are read and before the tween is
   * called, so that the tween is given the replaced transition already cancelled (spec §3.4).
   */
  readonly replace?: () => void;
}

/** The page's choice of state tween, and the tween the states entry installs while the page chooses nothing. */
interface StateTweenSlot {
  /** The tween the page set, or null for the registry's own path; undefined until the page sets one. */
  page?: StateTween | null;
  /** The tween of the states entry, used while the page has chosen nothing. */
  fallback?: StateTween;
}

/** The slot of the state tween: on globalThis, as the registries are, so that every copy of the package shares one slot. */
const STATE_TWEEN = Symbol.for('udixio.motion.state-tween.2');

/** The slot, created on first use. */
function slotOf(): StateTweenSlot {
  const shared = globalThis as unknown as Record<
    symbol,
    StateTweenSlot | undefined
  >;
  return (shared[STATE_TWEEN] ??= {});
}

/**
 * Sets the page's state tween: the function every state's transition goes through. `null` restores the registry's own path (candidate A),
 * which plays a state with WAAPI and keeps no velocity. A choice made before the states entry loads is kept.
 * @param tween - The tween that plays a state, or null.
 */
export function setStateTween(tween: StateTween | null): void {
  if (tween === undefined)
    throw new TypeError(
      "setStateTween takes a tween, or null for the registry's own path",
    );
  slotOf().page = tween;
}

/**
 * Sets the tween a page gets while it has chosen nothing: the states entry gives the spring of held states with it.
 * @param tween - The default tween.
 */
export function defaultStateTween(tween: StateTween): void {
  slotOf().fallback = tween;
}

/**
 * The state tween in place: the page's choice, else the default. Undefined when the page chose null, or nothing is installed.
 * @returns The tween, if one is in place.
 */
export function stateTween(): StateTween | undefined {
  const slot = slotOf();
  return slot.page !== undefined ? (slot.page ?? undefined) : slot.fallback;
}

/** The WAAPI keys of a keyframe: every key but its offset. */
function keysOf(keyframe: Keyframe): string[] {
  return Object.keys(keyframe).filter((key) => key !== 'offset');
}

/** Whether the element can animate: `Element.prototype.animate` exists (jsdom and old engines lack it). */
export function canAnimate(element: MotionElement): boolean {
  return typeof element.animate === 'function';
}

/** The keyframe a hold keeps: its values, without an offset, since a hold is its last keyframe. */
function heldKeyframe(keyframe: Keyframe): Keyframe {
  return Object.fromEntries(
    Object.entries(keyframe).filter(([key]) => key !== 'offset'),
  ) as Keyframe;
}

/** The values of a keyframe written inline, and the function that removes them. */
function inlineHold(
  element: MotionElement,
  keyframe: Keyframe,
): { cancel(): void } {
  const written: [property: string, value: string][] = [];
  for (const [key, value] of Object.entries(keyframe)) {
    if (value !== null && value !== undefined)
      written.push([cssName(key), String(value)]);
  }
  for (const [property, value] of written)
    element.style.setProperty(property, value);
  return {
    cancel: () => {
      for (const [property] of written) element.style.removeProperty(property);
    },
  };
}

/**
 * Holds a keyframe on an element: one zero-duration animation that fills forwards and is persisted, so that the value stays, and
 * no transition of the author replays from rest. Without `Element.prototype.animate` the values are written inline, and `cancel`
 * removes them.
 * @param element - The element to hold.
 * @param keyframe - The WAAPI keyframe to hold, as `toWaapiKeyframes` writes it.
 * @param onLost - Told when something other than `cancel` cancels the hold, such as a script of the page.
 * @returns What cancels the hold: its own `cancel` does not tell `onLost`.
 */
export function holdKeyframe(
  element: MotionElement,
  keyframe: Keyframe,
  onLost?: () => void,
): { cancel(): void } {
  const held = heldKeyframe(keyframe);
  // A keyframe that writes no property holds nothing: it creates no animation.
  if (!writesProperty(held)) return { cancel: () => undefined };
  if (!canAnimate(element)) return inlineHold(element, held);
  const animation = element.animate([held], { duration: 0, fill: 'forwards' });
  animation.persist();
  let ours = false;
  if (onLost !== undefined)
    animation.addEventListener('cancel', () => {
      if (!ours) onLost();
    });
  return {
    cancel: () => {
      ours = true;
      animation.cancel();
    },
  };
}

/**
 * The handle of one WAAPI animation of a play, with the delay and the duration of one iteration the plan gives it, and the end of the
 * whole play: its delay and every iteration. Its `seek` reaches the whole play, and its `finished` never rejects.
 */
function handleOf(
  animation: Animation,
  delay: number,
  duration: number,
  iterations: number,
): MotionHandle {
  // The time the handle had when it was cancelled: a cancelled animation has no current time.
  let frozen: number | undefined;
  // A zero-length iteration takes no time, however many it repeats.
  const end = duration === 0 ? delay : delay + duration * iterations;
  return {
    backend: 'waapi',
    delay,
    duration,
    end,
    get currentTime() {
      return frozen ?? Number(animation.currentTime);
    },
    finished: animation.finished.then(
      () => 'finished' as const,
      () => 'cancelled' as const,
    ),
    velocity: { value: 0, source: 'unavailable' },
    play: () => animation.play(),
    pause: () => animation.pause(),
    reverse: () => animation.reverse(),
    seek: (timeMs) => {
      animation.currentTime = Math.min(timeMs, end);
    },
    cancel: () => {
      frozen ??= Number(animation.currentTime);
      animation.cancel();
    },
  };
}

/**
 * The play that does not animate: its end is written at once, as a hold of the frame it ends on, and its handle is finished; its
 * `cancel` removes what it wrote. A live end writes nothing, since the underlying value is the end.
 */
function settleAtOnce(
  element: MotionElement,
  end: StyleKeyframe,
  channels: ReadonlySet<Channel>,
  base: AxisBase,
  liveEnd: boolean,
  shape?: { readonly length: number },
): PlayedAnimations {
  const last = toWaapiKeyframes([end], channels, base, shape)[0];
  if (liveEnd || !writesProperty(last))
    return { handle: settledHandle(), animations: [] };
  const hold = holdKeyframe(element, last);
  return {
    handle: { ...settledHandle(), cancel: () => hold.cancel() },
    animations: [],
  };
}

/** The duration and easing of every group on the WAAPI provider, or null when one of them cannot be played. */
function resolveAll(
  element: MotionElement,
  timings: readonly Timing[],
  scheme: MotionScheme,
): { duration: number; easing: string }[] | null {
  const resolved: { duration: number; easing: string }[] = [];
  for (const timing of timings) {
    const route = resolveWaapiTiming(element, timing, scheme);
    if (route === null) return null;
    resolved.push(route);
  }
  return resolved;
}

/** The values the element shows now for the given keys, read before any animation of the play is created. */
export function valuesNow(
  element: MotionElement,
  keys: readonly string[],
): Record<string, string> {
  const style = (element.ownerDocument.defaultView ?? window).getComputedStyle(
    element,
  );
  return Object.fromEntries(
    keys.map((key) => [key, style.getPropertyValue(cssName(key))]),
  );
}

/**
 * The keyframes one group plays: the frames as they are; with `from: 'current'` the first one holds the values shown now (a
 * single keyframe is the end, so the values become a start in front of it); with `liveEnd` one keyframe at offset 0 holds the
 * values shown now, with no end, so that the underlying value is the end at each frame.
 */
function keyframesToPlay(
  keyframes: Keyframe[],
  now: Record<string, string>,
  options: { from: 'first' | 'current'; liveEnd: boolean },
): Keyframe[] {
  const pick = (keys: readonly string[]) =>
    Object.fromEntries(keys.map((key) => [key, now[key]]));
  if (options.liveEnd)
    return [
      {
        offset: 0,
        ...pick([...new Set(keyframes.flatMap(keysOf))]),
      },
    ];
  if (options.from === 'first') return keyframes;
  const [first, ...rest] = keyframes;
  // One keyframe is the end, from the values shown now: the start is made explicit in front of it.
  if (rest.length === 0)
    return [
      { offset: 0, ...pick(keysOf(first)) },
      { ...first, offset: 1 },
    ];
  return [{ ...first, ...pick(keysOf(first)) }, ...rest];
}

/**
 * The values a replaced animation showed, by key, read before the caller cancelled it. A play that is given them starts from them, so
 * a return reads what is under only once the replaced animation is gone (spec §3.1, §3.4).
 */
export type CarriedValues = Readonly<Record<string, string>>;

/** One timing group of a play, with the WAAPI keyframes that write its channels. */
interface PlayGroup {
  readonly timing: Timing;
  readonly keyframes: Keyframe[];
}

/**
 * The values the element shows now for the keys of the groups, read before anything of the play is created: when the play starts from
 * them, or ends live. Nothing otherwise. The values a caller read before it cancelled what showed them are taken as they are; only the
 * keys they do not hold are read now.
 * @param element - The element the play is on.
 * @param groups - The timing groups of the play.
 * @param from - Where the play starts.
 * @param liveEnd - Whether the play ends on the underlying value.
 * @param carried - The values the caller read before, by key.
 * @returns The values shown now, by key.
 */
function valuesOfGroups(
  element: MotionElement,
  groups: readonly PlayGroup[],
  from: 'first' | 'current',
  liveEnd: boolean,
  carried?: CarriedValues,
): Record<string, string> {
  if (!liveEnd && from !== 'current') return {};
  const keys = [
    ...new Set(groups.flatMap((group) => group.keyframes.flatMap(keysOf))),
  ];
  if (carried === undefined) return valuesNow(element, keys);
  // The carried values are named by CSS property, as the registry reads them; the keys of a play are WAAPI keys (`borderRadius`).
  const held = keys.filter((key) => cssName(key) in carried);
  return {
    ...Object.fromEntries(held.map((key) => [key, carried[cssName(key)]])),
    ...valuesNow(
      element,
      keys.filter((key) => !held.includes(key)),
    ),
  };
}

/**
 * Hands the timing groups of a play to a state tween, one request each, with the keyframes the WAAPI path would animate. The play's
 * handle composes the tween's handles; `tweened` names the first, for the transition that replaces this one. The tween scales the delay
 * and the duration of its request by the scale, so the request carries the motion's own delay: the plan's is already multiplied. A
 * tween that declines one group declines the play: the handles it gave are cancelled, and the caller plays the transition by its own path.
 * @param element - The element the play is on.
 * @param groups - The timing groups of the play.
 * @param plan - The timing plan of the play.
 * @param now - The values shown now, by key, that the keyframes of the requests start from.
 * @param options - Where the play starts, whether it ends live, and the tween that plays it.
 * @returns The play, which animates nothing itself; undefined when the tween declines a group.
 */
function tweenedPlay(
  element: MotionElement,
  groups: readonly PlayGroup[],
  plan: TimingPlan,
  now: Record<string, string>,
  options: {
    from: 'first' | 'current';
    liveEnd: boolean;
    use: StateTweenUse;
  },
): PlayedAnimations | undefined {
  options.use.replace?.();
  const delay = plan.scale > 0 ? plan.delay / plan.scale : 0;
  const handles: MotionHandle[] = [];
  for (const group of groups) {
    const handle = options.use.tween({
      element,
      keyframes: keyframesToPlay(group.keyframes, now, {
        from: options.from,
        liveEnd: options.liveEnd,
      }),
      timing: group.timing,
      delay,
      scale: plan.scale,
      ...(options.use.interrupted !== undefined && {
        interrupted: options.use.interrupted,
      }),
    });
    if (handle === undefined) {
      for (const accepted of handles) accepted.cancel();
      return undefined;
    }
    handles.push(handle);
  }
  return {
    handle: composeHandles(handles),
    animations: [],
    ...(handles.length > 0 && {
      tweened: { handle: handles[0], timing: groups[0].timing },
    }),
  };
}

/**
 * Plays a timing plan on an element: one WAAPI animation per timing group that has a channel to play, all created in the calling
 * task with `fill: 'both'`, so that the first keyframe is what is painted first, during the delay too. The duration of each group is
 * multiplied by the plan's scale, and it is the duration of one iteration: the plan's repeat gives the animation its `iterations` and
 * its `direction`. The plan has already multiplied its delay. A property with two timing groups plays on the first one, until its two axes split (spec §4.1). Without WAAPI, or when a timing cannot be played, the end is written at once. Nothing is cancelled here:
 * the caller decides what the play replaces. With a state tween, each group goes to it instead, and no animation is created here,
 * unless the tween declines a group: the play then goes the WAAPI way.
 * @param element - The element to play on.
 * @param frames - The keyframes of the motion, as `readKeyframes` reads them.
 * @param channels - The channels to play; a timing group animates only the channels it shares with them.
 * @param plan - The timing plan, as `planTiming` gives it.
 * @param options - The axis base of the element, where the first keyframe starts, whether the end is live, the length of a draw's
 * shape, and the state tween, if the play is a state's.
 * @returns The handle of the play, and the animations it created.
 */
export function playPlan(
  element: MotionElement,
  frames: MotionFrames,
  channels: ReadonlySet<Channel>,
  plan: TimingPlan,
  options: {
    base: AxisBase;
    from: 'first' | 'current';
    liveEnd?: boolean;
    use?: StateTweenUse;
    /** The values read before the caller cancelled what showed them: the play starts from these, not from what shows now. */
    carried?: CarriedValues;
    /** The length a `draw` is measured against, as the registry reads it for the claim: without one a draw is skipped. */
    shape?: { readonly length: number };
  },
): PlayedAnimations {
  if (__MOTION_CHECKS__ && !isMotionFrames(frames))
    throw new TypeError(
      'playPlan needs at least one keyframe, and each keyframe needs a property',
    );
  const liveEnd = options.liveEnd ?? false;
  const repeat = plan.repeat ?? NO_REPEAT;
  const playable = new Set(
    [...channels].filter((channel) =>
      plan.groups.some((group) => group.channels.has(channel)),
    ),
  );
  const groups: PlayGroup[] = groupsOnePerProperty(plan.groups).flatMap(
    (group) => {
      const groupChannels = new Set(
        [...group.channels].filter((channel) => playable.has(channel)),
      );
      if (groupChannels.size === 0) return [];
      const keyframes = toWaapiKeyframes(
        frames,
        groupChannels,
        options.base,
        options.shape,
      );
      // A group that writes no property plays nothing: a draw without a shape is skipped, and creates no animation.
      return keyframes.some(writesProperty)
        ? [{ timing: group.timing, keyframes }]
        : [];
    },
  );
  const now = valuesOfGroups(
    element,
    groups,
    options.from,
    liveEnd,
    options.carried,
  );
  if (options.use !== undefined) {
    const tweened = tweenedPlay(element, groups, plan, now, {
      from: options.from,
      liveEnd,
      use: options.use,
    });
    if (tweened !== undefined) return tweened;
  }
  const scheme: MotionScheme = schemeOf(element);
  const timings = canAnimate(element)
    ? resolveAll(
        element,
        groups.map((group) => group.timing),
        scheme,
      )
    : null;
  if (timings === null)
    return settleAtOnce(
      element,
      endFrameOf(frames, repeat),
      playable,
      options.base,
      liveEnd,
      options.shape,
    );

  const legs = groups.map((group, index) => {
    const { duration, easing } = timings[index];
    const scaled = duration * plan.scale;
    const animation = element.animate(
      keyframesToPlay(group.keyframes, now, { from: options.from, liveEnd }),
      {
        duration: scaled,
        easing,
        delay: plan.delay,
        fill: 'both',
        iterations: repeat.iterations,
        direction: repeat.alternate ? 'alternate' : 'normal',
      },
    );
    return {
      animation,
      handle: handleOf(animation, plan.delay, scaled, repeat.iterations),
    };
  });
  return {
    handle: composeHandles(legs.map((leg) => leg.handle)),
    animations: legs.map((leg) => leg.animation),
  };
}
