import type { AxisBase } from './axis-base.js';
import type { SplitProperty } from './axis-names.js';
import { composeHandles, settledHandle } from './compose.js';
import { axisSplitModule } from './axis-split-loader.js';
import type { MotionElement, MotionHandle } from './contract.js';
import {
  AUTO_SIZES,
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

/** One timing group of a play: the handle that drives it, and the animations it created. */
type PlayedLeg = {
  readonly handle: MotionHandle;
  readonly animations: Animation[];
};

/** The animations a play created, and the handle that drives them. */
export interface PlayedAnimations {
  /** Drives every animation of the play; `cancel` removes them, finished or not. */
  readonly handle: MotionHandle;
  /**
   * The WAAPI animations of the play: one per timing group with a channel to play, or two for a group whose first pass starts apart
   * (the first pass, then the other passes). None when the play ended at once or a state tween played it.
   */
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
const STATE_TWEEN = /* @__PURE__ */ Symbol.for('udixio.motion.state-tween.2');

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

/**
 * The used size of a property set to `auto`, in px, read once with the element's own style restored afterwards. The computed size is
 * the content size for `content-box`, and the border box for `border-box`, as the property itself is. The `auto` is an important
 * declaration, above the animations of the element in the cascade: the content is measured whatever is under it.
 * @param element - The element whose size is read.
 * @param property - The CSS name of the size.
 * @returns The size, in px.
 */
function measureAuto(element: MotionElement, property: string): string {
  const { style } = element;
  const previous = style.getPropertyValue(property);
  const priority = style.getPropertyPriority(property);
  style.setProperty(property, 'auto', 'important');
  try {
    return (element.ownerDocument.defaultView ?? window)
      .getComputedStyle(element)
      .getPropertyValue(property);
  } finally {
    // Restored even when the read throws: the element keeps its own size, not an `auto` that nothing removes.
    if (previous) style.setProperty(property, previous, priority);
    else style.removeProperty(property);
  }
}

/**
 * The keyframes with each `auto` width, height, inline-size or block-size measured to pixels, since WAAPI cannot interpolate to `auto`.
 * The keyframes given are not changed: the registry keeps the `auto` it was given.
 * @param element - The element the keyframes play on, whose sizes are measured.
 * @param keyframes - The keyframes of a play.
 * @returns The keyframes, with their sizes measured.
 */
export function measuredKeyframes(
  element: MotionElement,
  keyframes: readonly StyleKeyframe[],
): StyleKeyframe[] {
  return keyframes.map(
    (frame) =>
      Object.fromEntries(
        Object.entries(frame).map(([key, value]) => [
          key,
          value === 'auto' && AUTO_SIZES.has(cssName(key))
            ? measureAuto(element, cssName(key))
            : value,
        ]),
      ) as StyleKeyframe,
  );
}

/** The elements whose provider threw on a play, reported once each. */
const reportedThrow = new WeakSet<MotionElement>();

/**
 * Development: reports once per element that its provider threw on a play. The play lands at its end, at once, and never throws.
 * @param element - The element the play is on.
 * @param error - What the provider threw.
 */
function reportProviderFailure(element: MotionElement, error: unknown): void {
  if (!__MOTION_CHECKS__ || reportedThrow.has(element)) return;
  reportedThrow.add(element);
  console.error(
    '[@udixio/motion] Element.animate threw on a play: the motion lands at its end, at once.',
    error,
  );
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
 * no transition of the author replays from rest. The keyframe is written twice, identical, so that no keyframe is implicit: Chromium
 * composes a single keyframe of `rotate` over a running `rotate` animation at a wrong value. Without `Element.prototype.animate`
 * the values are written inline, and `cancel` removes them.
 * @param element - The element to hold.
 * @param keyframe - The WAAPI keyframe to hold, as `toWaapiKeyframes` writes it.
 * @param onLost - Told when something other than `cancel` cancels the hold, such as a script of the page.
 * @returns What cancels the hold: its own `cancel` does not tell `onLost`. Its `animation` is the hold's animation, which gives
 * its place in the composite order; a hold written inline, or one that writes nothing, has none.
 */
export function holdKeyframe(
  element: MotionElement,
  keyframe: Keyframe,
  onLost?: () => void,
): { cancel(): void; readonly animation?: Animation } {
  const held = heldKeyframe(keyframe);
  // A keyframe that writes no property holds nothing: it creates no animation.
  if (!writesProperty(held)) return { cancel: () => undefined };
  if (!canAnimate(element)) return inlineHold(element, held);
  const animation = element.animate([held, held], {
    duration: 0,
    fill: 'forwards',
  });
  animation.persist();
  let ours = false;
  if (onLost !== undefined)
    animation.addEventListener('cancel', () => {
      if (!ours) onLost();
    });
  return {
    animation,
    cancel: () => {
      ours = true;
      animation.cancel();
    },
  };
}

/**
 * The first keyframes of a play that starts from values of its own: the first keyframe holds, for each key it does not write, the
 * value the play starts from, so that a key it writes keeps its own, and a first keyframe at an offset other than 0 gets the start at
 * offset 0. `start` is only given with the completed frames of a claim (`completedFrames`), which keep the frames of the claim: a claim
 * that has a start has at least two keyframes, and so has the list here. A list of one keyframe is not reached.
 * @param keyframes - The keyframes the play plays, as WAAPI reads them.
 * @param start - The values the play starts from, by key; undefined for none.
 * @returns The keyframes, with the start in them.
 */
function startingFrom(
  keyframes: Keyframe[],
  start: CarriedValues | undefined,
): Keyframe[] {
  if (start === undefined) return keyframes;
  const [first, ...rest] = keyframes;
  if (first.offset !== undefined && first.offset !== 0)
    return [{ offset: 0, ...start }, ...keyframes];
  return [{ ...start, ...first }, ...rest];
}

/**
 * The outcome of the animations of one timing group: `cancelled` as soon as one of them is cancelled, else `finished` once the last of
 * them has finished.
 * @param animations - The animations of the group.
 * @returns The outcome of the group.
 */
function finishedOf(
  animations: readonly Animation[],
): Promise<'finished' | 'cancelled'> {
  return new Promise((resolve) => {
    let running = animations.length;
    for (const animation of animations)
      void animation.finished.then(
        () => {
          running -= 1;
          if (running === 0) resolve('finished');
        },
        () => resolve('cancelled'),
      );
  });
}

/**
 * The time an animation's effect ends at, as the browser computes it: its delay and every iteration. A zero-length iteration takes no
 * time, and an effect with no end is infinite.
 * @param animation - The animation.
 * @returns The end of its effect, in milliseconds of its own time.
 */
function effectEndOf(animation: Animation): number {
  return Number(animation.effect?.getComputedTiming().endTime ?? Infinity);
}

/**
 * The handle of the animations of one timing group: its one animation, or its first pass and its other passes. Its `delay` and its
 * `duration` are those of one iteration, and its `end` is the whole play's: its delay and every iteration. Its `seek` reaches every
 * animation of the group, each clamped to its own effect end, so that a pass sought past its end stays there; `currentTime` is the
 * last one's, and its `finished` is the outcome of finishedOf. `play` and `pause` reach the animations still in effect: one whose
 * current time is at its own end is not restarted, so a pass paused there is finished by `play` (which settles its `finished`), and
 * a cancelled one is not revived. A backward animation (`playbackRate < 0`) is over at time 0, and `reverse` plays the group backwards
 * from its largest current time (`reversePlay`): the direction is read at each command, never kept in this closure (ruling 22).
 */
function handleOf(
  animations: readonly Animation[],
  delay: number,
  duration: number,
  iterations: number,
): MotionHandle {
  // The time the handle had when it was cancelled: a cancelled animation has no current time.
  let frozen: number | undefined;
  // A zero-length iteration takes no time, however many it repeats.
  const end = duration === 0 ? delay : delay + duration * iterations;
  const last = animations[animations.length - 1];
  const atEnd = (animation: Animation): boolean =>
    animation.playbackRate < 0
      ? Number(animation.currentTime) <= 0
      : Number(animation.currentTime) >= effectEndOf(animation);
  const inEffect = (animation: Animation): boolean =>
    animation.playState !== 'finished' &&
    animation.playState !== 'idle' &&
    !atEnd(animation);
  return {
    backend: 'waapi',
    delay,
    duration,
    end,
    get currentTime() {
      return frozen ?? Number(last.currentTime);
    },
    finished: finishedOf(animations),
    velocity: { value: 0, source: 'unavailable' },
    play: () => {
      for (const animation of animations) {
        if (animation.playState === 'paused' && atEnd(animation))
          animation.finish();
        else if (animation.playbackRate < 0) resumeBackwards(animation);
        else if (inEffect(animation)) animation.play();
      }
    },
    pause: () => {
      for (const animation of animations)
        if (inEffect(animation)) animation.pause();
    },
    reverse: () =>
      reversePlay(
        { animations },
        Math.max(
          ...animations.map((animation) => Number(animation.currentTime)),
        ),
      ),
    seek: (timeMs) => seekAnimations(animations, timeMs),
    cancel: () => {
      frozen ??= Number(last.currentTime);
      for (const animation of animations) animation.cancel();
    },
  };
}

/**
 * Plays the animations of a play backwards from the time it is given: each one that is not idle takes the opposite playback rate, then
 * the time. Nothing is created or cancelled, and neither `Animation.reverse()` nor `play()` is called, since both rewind a play that is
 * beyond its end or at its start (ruling 22).
 * @param played - The play, by its animations.
 * @param timeMs - The time each animation is set to, delay included.
 */
export function reversePlay(
  played: Pick<PlayedAnimations, 'animations'>,
  timeMs: number,
): void {
  for (const animation of played.animations) {
    if (animation.playState === 'idle') continue;
    animation.playbackRate = -animation.playbackRate;
    animation.currentTime = timeMs;
  }
}

/**
 * Moves animations to a time: a forward one is clamped to its own effect end, as it always was, and a backward one is not, since its
 * time may be beyond its end while the clock of its play comes back to it (ruling 22). An idle one is left alone.
 * @param animations - The animations.
 * @param timeMs - The time, delay included.
 */
export function seekAnimations(
  animations: readonly Animation[],
  timeMs: number,
): void {
  for (const animation of animations)
    if (animation.playState !== 'idle')
      animation.currentTime =
        animation.playbackRate < 0
          ? timeMs
          : Math.min(timeMs, effectEndOf(animation));
}

/**
 * Resumes a paused animation that goes backwards from its own time. `play()` would send it back to its effect end when it is beyond
 * that end, so its start time is set instead, from the time it holds. A running animation is left as it is.
 * @param animation - The animation.
 */
function resumeBackwards(animation: Animation): void {
  if (animation.playState !== 'paused' || animation.timeline === null) return;
  animation.startTime =
    Number(animation.timeline.currentTime) -
    Number(animation.currentTime) / animation.playbackRate;
}

/**
 * The WAAPI keyframes of a group, with the axes of the split properties written as their axis properties, when there are any.
 * @param keyframes - The keyframes as `toWaapiKeyframes` writes them.
 * @param channels - The channels the group plays.
 * @param split - The properties split now.
 * @returns The keyframes the group animates.
 */
function splitFor(
  keyframes: Keyframe[],
  channels: ReadonlySet<Channel>,
  split: ReadonlySet<SplitProperty> | undefined,
): Keyframe[] {
  if (split === undefined || split.size === 0) return keyframes;
  return (
    axisSplitModule()?.splitKeyframes(keyframes, channels, split) ?? keyframes
  );
}

/**
 * The play of animations that the registry made, or twinned, from their own effect: its handle drives them as `playPlan`'s does.
 * @param animations - The animations of the play.
 * @param timing - The delay, the duration of one iteration and the iterations, as the effect of the first animation says them.
 * @returns The play.
 */
export function playedAnimations(
  animations: readonly Animation[],
  timing: {
    readonly delay: number;
    readonly duration: number;
    readonly iterations: number;
  },
): PlayedAnimations {
  return {
    handle: handleOf(
      animations,
      timing.delay,
      timing.duration,
      timing.iterations,
    ),
    animations,
  };
}

/**
 * The play that does not animate: its end is written at once, as a hold of the frame it ends on, and its handle is finished; its
 * `cancel` removes what it wrote. A live end writes nothing, since the underlying value is the end. `inline` writes the end as
 * inline values even where the element can animate: the play's own animations failed, and a hold would create one more.
 */
function settleAtOnce(
  element: MotionElement,
  end: StyleKeyframe,
  channels: ReadonlySet<Channel>,
  base: AxisBase,
  liveEnd: boolean,
  shape?: { readonly length: number },
  split?: ReadonlySet<SplitProperty>,
  inline = false,
): PlayedAnimations {
  const last = splitFor(
    toWaapiKeyframes([end], channels, base, shape),
    channels,
    split,
  )[0];
  if (liveEnd || !writesProperty(last))
    return { handle: settledHandle(), animations: [] };
  const hold = inline
    ? inlineHold(element, heldKeyframe(last))
    : holdKeyframe(element, last);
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
  // Nothing to read: no style is read for it (a play at once has no key to start from).
  if (keys.length === 0) return {};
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
 * values shown now, with no end, so that the underlying value is the end at each frame. A dash the element shows as `none` is the
 * whole stroke of a shape with no dash: `whole`, the length of the shape, stands for it at the start, and at a live end (ruling 15).
 */
function keyframesToPlay(
  keyframes: Keyframe[],
  now: Record<string, string>,
  options: {
    from: 'first' | 'current';
    liveEnd: boolean;
    whole: string | undefined;
  },
): Keyframe[] {
  const { whole } = options;
  const keys = [...new Set(keyframes.flatMap(keysOf))];
  const shown = (key: string): string | undefined =>
    whole !== undefined && key === 'strokeDasharray' && now[key] === 'none'
      ? whole
      : now[key];
  const pick = (names: readonly string[]) =>
    Object.fromEntries(names.map((key) => [key, shown(key)]));
  if (options.liveEnd)
    return [
      { offset: 0, ...pick(keys) },
      ...(whole !== undefined && keys.includes('strokeDasharray')
        ? [{ offset: 1, strokeDasharray: whole }]
        : []),
    ];
  const [first, ...rest] = keyframes;
  let frames = keyframes;
  // From the values shown now: the first keyframe holds them. One keyframe is the end, so its start is made explicit in front of it.
  if (options.from === 'current')
    frames =
      rest.length === 0
        ? [
            { offset: 0, ...pick(keysOf(first)) },
            { ...first, offset: 1 },
          ]
        : [{ ...first, ...pick(keysOf(first)) }, ...rest];
  // A play starts on the dash shown before it: a first keyframe that does not set the dash at offset 0 gets it in front.
  const start = options.from === 'current' ? shown('strokeDasharray') : whole;
  const [head] = frames;
  const setsStart =
    frames.length > 1 &&
    keysOf(head).includes('strokeDasharray') &&
    (head.offset ?? 0) === 0;
  if (!keys.includes('strokeDasharray') || start === undefined || setsStart)
    return frames;
  return [{ offset: 0, strokeDasharray: start }, ...frames];
}

/**
 * The length a shape with no dash is drawn whole at (ruling 15): the length of the shape, when the play draws a dash and the element
 * shows none before the play. Undefined for a play that draws no dash, for a shape with no length, and for a dash the author gave.
 * @param element - The element the play is on.
 * @param groups - The timing groups of the play.
 * @param shape - The length a `draw` is measured against, as the registry reads it.
 * @returns The length, as a dash, or undefined.
 */
function wholeLengthOf(
  element: MotionElement,
  groups: readonly PlayGroup[],
  shape?: { readonly length: number },
): string | undefined {
  if (
    shape === undefined ||
    !groups.some((group) =>
      group.keyframes.some((keyframe) =>
        keysOf(keyframe).includes('strokeDasharray'),
      ),
    )
  )
    return undefined;
  return valuesNow(element, ['strokeDasharray']).strokeDasharray === 'none'
    ? String(shape.length)
    : undefined;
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
 * @param options - Where the play starts, whether it ends live, the whole length of a shape with no dash, and the tween that plays it.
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
    whole: string | undefined;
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
        whole: options.whole,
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
 * its `direction`. The plan has already multiplied its delay. A play that repeats, and whose first pass does not start from its
 * keyframes as written (it starts from the values shown, or it carries a `start`), plays each group as two animations, created in
 * this order: the first pass, one iteration from those values, filling backwards; then the other passes, on the keyframes as written,
 * filling forwards and starting one iteration later (spec §3.1, ruling 14). A property with two timing groups plays on the first one,
 * until its two axes split (spec §4.1). Without WAAPI, or when a timing cannot be played, the end is written at once. Nothing is
 * cancelled here: the caller decides what the play replaces. With a state tween, each group goes to it instead, and no animation is
 * created here, unless the tween declines a group: the play then goes the WAAPI way.
 * @param element - The element to play on.
 * @param frames - The keyframes of the motion, as `readKeyframes` reads them.
 * @param channels - The channels to play; a timing group animates only the channels it shares with them.
 * @param plan - The timing plan, as `planTiming` gives it.
 * @param options - The axis base of the element, where the first keyframe starts, whether the end is live, the length of a draw's
 * shape, the state tween, if the play is a state's, and the values the first pass starts from, for the keys its first keyframe leaves out.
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
    /** The values the first pass starts from, for the keys its first keyframe does not write (`completedFrames`). */
    start?: CarriedValues;
    /** The properties split into their axes now: the axes they play are written as their own properties (spec §4.2). */
    split?: ReadonlySet<SplitProperty>;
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
  // An `auto` size is measured to pixels for the animations of the play, where WAAPI can interpolate: the frames keep it as written.
  const played = canAnimate(element)
    ? measuredKeyframes(element, frames)
    : frames;
  const groups: PlayGroup[] = groupsOnePerProperty(plan.groups).flatMap(
    (group) => {
      const groupChannels = new Set(
        [...group.channels].filter((channel) => playable.has(channel)),
      );
      if (groupChannels.size === 0) return [];
      const keyframes = splitFor(
        toWaapiKeyframes(played, groupChannels, options.base, options.shape),
        groupChannels,
        options.split,
      );
      // A group that writes no property plays nothing: a draw without a shape is skipped, and creates no animation.
      return keyframes.some(writesProperty)
        ? [{ timing: group.timing, keyframes }]
        : [];
    },
  );
  const whole = wholeLengthOf(element, groups, options.shape);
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
      whole,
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
      options.split,
    );

  const start =
    options.start !== undefined && Object.keys(options.start).length > 0
      ? options.start
      : undefined;
  // The first pass starts apart from the other passes when it does not start from its keyframes as written.
  const startsApart =
    repeat.iterations > 1 &&
    (options.from === 'current' || liveEnd || start !== undefined);
  // The animations the play creates: a provider that throws on one of them leaves none of them running.
  const created: Animation[] = [];
  const animate = (
    keyframes: Keyframe[],
    timing: KeyframeAnimationOptions,
  ): Animation => {
    const animation = element.animate(keyframes, timing);
    created.push(animation);
    return animation;
  };
  let legs: PlayedLeg[];
  try {
    legs = groups.map((group, index) => {
      const { duration, easing } = timings[index];
      const scaled = duration * plan.scale;
      const first = startingFrom(
        keyframesToPlay(group.keyframes, now, {
          from: options.from,
          liveEnd,
          whole,
        }),
        start,
      );
      if (!startsApart) {
        const animation = animate(first, {
          duration: scaled,
          easing,
          delay: plan.delay,
          fill: 'both',
          iterations: repeat.iterations,
          direction: repeat.alternate ? 'alternate' : 'normal',
        });
        return {
          animations: [animation],
          handle: handleOf([animation], plan.delay, scaled, repeat.iterations),
        };
      }
      const pass = animate(first, {
        duration: scaled,
        easing,
        delay: plan.delay,
        fill: 'backwards',
        iterations: 1,
      });
      const passes = animate(
        keyframesToPlay(group.keyframes, now, {
          from: 'first',
          liveEnd: false,
          whole,
        }),
        {
          duration: scaled,
          easing,
          delay: plan.delay + scaled,
          fill: 'forwards',
          iterations: repeat.iterations - 1,
          direction: repeat.alternate ? 'alternate-reverse' : 'normal',
        },
      );
      return {
        animations: [pass, passes],
        handle: handleOf([pass, passes], plan.delay, scaled, repeat.iterations),
      };
    });
  } catch (error) {
    for (const animation of created) animation.cancel();
    reportProviderFailure(element, error);
    // The end is written inline: a hold would call the same provider again.
    return settleAtOnce(
      element,
      endFrameOf(frames, repeat),
      playable,
      options.base,
      liveEnd,
      options.shape,
      options.split,
      true,
    );
  }
  return {
    handle: composeHandles(legs.map((leg) => leg.handle)),
    animations: legs.flatMap((leg) => leg.animations),
  };
}
