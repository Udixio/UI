// The spring of a held state (spec §3.4, §9.2): the state tween the `states` entry installs. A state's transition is a WAAPI animation whose
// keyframes are its spring, sampled from the value the element shows, with the velocity of the transition it replaces, so that an interrupted
// state keeps its velocity and stays a WAAPI animation. A live end (one keyframe) of translate and scale is an offset from the rest, added to
// what is under; a live end of rotate or opacity declines to candidate A. It imports no module of the engine: the entry installs it.
import type { MotionElement, MotionHandle } from './contract.js';
import { AXIS_PROPERTIES, type AxisChannel } from './axis-names.js';
import type { StateTween } from './player.js';
import {
  isValidSpringParams,
  springSettleTime,
  springVelocity,
  type SpringParams,
} from './spring.js';
import {
  sampleSpring,
  springSampleCount,
  type SpringSpan,
} from './spring-samples.js';
import { isSpringTiming, schemeOf, springParams } from './tokens.js';

/** The axis property of a split: one component of `translate` or of `scale`, written by the split (spec §4.2). */
export type AxisSpringProperty = (typeof AXIS_PROPERTIES)[AxisChannel]['name'];

/** A property a spring tween moves: a whole one, or the axis property of a split (spec §4.4). */
export type SpringProperty =
  'translate' | 'scale' | 'rotate' | 'opacity' | AxisSpringProperty;

/** How a property reads: its components, its unit, the value of each component for `none` (where the keyword is valid), and whether a live end may be played. */
interface PropertyRule {
  readonly components: number;
  readonly unit: string;
  readonly none?: number;
  readonly live: boolean;
}

/** The rules of the spring properties: the components, unit and rest value of each, and whether a live end is played. */
function springProperties(): Readonly<Record<SpringProperty, PropertyRule>> {
  return {
    translate: { components: 3, unit: 'px', none: 0, live: true },
    scale: { components: 3, unit: '', none: 1, live: true },
    rotate: { components: 1, unit: 'deg', none: 0, live: false },
    opacity: { components: 1, unit: '', live: false },
    [AXIS_PROPERTIES.x.name]: { components: 1, unit: 'px', live: true },
    [AXIS_PROPERTIES.y.name]: { components: 1, unit: 'px', live: true },
    [AXIS_PROPERTIES.scaleX.name]: { components: 1, unit: '', live: true },
    [AXIS_PROPERTIES.scaleY.name]: { components: 1, unit: '', live: true },
  };
}

/**
 * The properties a spring tween moves (spec §9.2, point 1). A missing component is zero for translate, `y` is `x` and `z` is 1 for scale, and
 * the rotation and the opacity have one component. A live end is played for translate, scale and their axes (point 4, spec §4.4), and each
 * axis has one component, with the unit of its syntax.
 */
export const SPRING_PROPERTIES: Readonly<Record<SpringProperty, PropertyRule>> =
  /* @__PURE__ */ springProperties();

/** The spring properties in the order their components are read. */
function springKeys(): readonly SpringProperty[] {
  return [
    'translate',
    'scale',
    'rotate',
    'opacity',
    AXIS_PROPERTIES.x.name,
    AXIS_PROPERTIES.y.name,
    AXIS_PROPERTIES.scaleX.name,
    AXIS_PROPERTIES.scaleY.name,
  ];
}

/** The properties in the order their components are read, and the velocity of a handle starts with. */
const KEYS: readonly SpringProperty[] = /* @__PURE__ */ springKeys();

/** The distance from its target, per unit, at which a spring is read to have settled: the two the layout flight uses, and the angle. */
export const SPRING_TOLERANCES: Readonly<Record<string, number>> = {
  px: 0.5,
  deg: 0.1,
  '': 0.001,
};
/** The tolerance of a unit `SPRING_TOLERANCES` does not name. */
const DEFAULT_TOLERANCE = 0.001;

/** The tolerance a spring of a unit is read to settle with. */
function toleranceOf(unit: string): number {
  return Object.hasOwn(SPRING_TOLERANCES, unit)
    ? (SPRING_TOLERANCES[unit] as number)
    : DEFAULT_TOLERANCE;
}

/** A value of a property read as numbers: its unit (undefined for `none` and a unitless zero, which take any unit), and its components. */
export interface SpringValue {
  readonly unit: string | undefined;
  readonly components: readonly number[];
}

/** A number and its unit, as a CSS value writes it. */
const NUMBER = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)([a-z%]*)$/i;
/** The units a rotation takes. */
const ANGLE_UNITS = ['deg', 'rad', 'grad', 'turn'];

/** Whether a unit is one the property takes. */
function unitIsValid(property: SpringProperty, unit: string): boolean {
  if (SPRING_PROPERTIES[property].unit === '') return unit === '';
  if (property === 'rotate') return ANGLE_UNITS.includes(unit);
  return unit !== '';
}

/** The components of a value with the missing ones filled: y is x and z is 1 for a scale, zero for a translate. */
function fillComponents(
  property: SpringProperty,
  given: readonly number[],
): number[] {
  if (property === 'translate') {
    const [x = 0, y = 0, z = 0] = given;
    return [x, y, z];
  }
  if (property === 'scale') {
    const [x = 1, y = x, z = 1] = given;
    return [x, y, z];
  }
  return [...given];
}

/**
 * The numbers and the unit of a value of a property, with `none` and the missing components resolved; undefined when the value cannot be read
 * as a spring's (a keyword, another unit in one value, an axis of a rotation, a value that is not finite).
 * @param property - The property the value is of.
 * @param value - The value, as a keyframe or as the computed style gives it.
 * @returns The value, or undefined.
 */
export function readSpringValue(
  property: SpringProperty,
  value: unknown,
): SpringValue | undefined {
  const rule = SPRING_PROPERTIES[property];
  if (value === 'none')
    return rule.none === undefined
      ? undefined
      : { unit: undefined, components: fillComponents(property, [rule.none]) };
  const text =
    typeof value === 'number'
      ? String(value)
      : typeof value === 'string'
        ? value.trim()
        : '';
  const tokens = text === '' ? [] : text.split(/\s+/);
  if (tokens.length === 0 || tokens.length > rule.components) return undefined;
  if ((property === 'rotate' || property === 'opacity') && tokens.length !== 1)
    return undefined;
  const numbers: number[] = [];
  let unit: string | undefined;
  for (const token of tokens) {
    const match = NUMBER.exec(token);
    if (match === null) return undefined;
    const amount = Number(match[1]);
    if (!Number.isFinite(amount)) return undefined;
    const tokenUnit = match[2].toLowerCase();
    if (tokenUnit === '' && amount === 0 && rule.unit !== '') {
      numbers.push(0);
      continue;
    }
    if (!unitIsValid(property, tokenUnit)) return undefined;
    if (unit !== undefined && unit !== tokenUnit) return undefined;
    unit = tokenUnit;
    numbers.push(amount);
  }
  return { unit, components: fillComponents(property, numbers) };
}

/** A property of a request, read at both ends: the unit they share, and whether the end is live (its `to` is the rest the element shows). */
export interface SpringEnd {
  readonly from: SpringValue;
  readonly to: SpringValue;
  readonly unit: string;
  readonly live: boolean;
}

/** The ends of the properties of a request, in the order of `SPRING_PROPERTIES`. */
export type SpringEnds = Readonly<Partial<Record<SpringProperty, SpringEnd>>>;

/** A property of a spring tween in the order of the table, which the request carries. */
function keysOf(ends: SpringEnds): SpringProperty[] {
  return KEYS.filter((key) => ends[key] !== undefined);
}

/** The value a property shows on the element, once the replaced transition is cancelled. */
function restOf(
  element: MotionElement,
  property: SpringProperty,
): SpringValue | undefined {
  const view = element.ownerDocument.defaultView ?? window;
  return readSpringValue(
    property,
    view.getComputedStyle(element).getPropertyValue(property).trim(),
  );
}

/**
 * The ends a request goes from and to, or undefined when the request is declined (spec §9.2, points 1 and 4). A request with two keyframes is
 * absolute. A request with one keyframe is a live end: its `from` is the keyframe and its `to` is the rest the element shows, read once, and it
 * declines for a property that has no live end (rotate, opacity). It declines a timing that is not a spring, a keyframe with an easing or a
 * composite, an offset other than an end, a property outside the table, and a value that cannot be read.
 * @param element - The element of the request.
 * @param keyframes - The keyframes of the request: two, or one for a live end.
 * @returns The ends of each property, or undefined.
 */
export function springEndsOf(
  element: MotionElement,
  keyframes: Keyframe[],
): SpringEnds | undefined {
  if (keyframes.length < 1 || keyframes.length > 2) return undefined;
  const live = keyframes.length === 1;
  for (const [index, keyframe] of keyframes.entries()) {
    if (keyframe.easing !== undefined || keyframe.composite !== undefined)
      return undefined;
    const expected = !live && index === keyframes.length - 1 ? 1 : 0;
    if (keyframe.offset !== undefined && keyframe.offset !== expected)
      return undefined;
  }
  const names = new Set(
    keyframes
      .flatMap((keyframe) => Object.keys(keyframe))
      .filter((key) => key !== 'offset'),
  );
  if (names.size === 0) return undefined;
  const ends: Partial<Record<SpringProperty, SpringEnd>> = {};
  for (const name of names) {
    if (!(KEYS as readonly string[]).includes(name)) return undefined;
    const key = name as SpringProperty;
    const rule = SPRING_PROPERTIES[key];
    if (live && !rule.live) return undefined;
    const fromValue = keyframes[0][key];
    if (fromValue === undefined || (!live && keyframes[1][key] === undefined))
      return undefined;
    const from = readSpringValue(key, fromValue);
    const to = live
      ? restOf(element, key)
      : readSpringValue(key, keyframes[1][key]);
    if (from === undefined || to === undefined) return undefined;
    if (
      from.unit !== undefined &&
      to.unit !== undefined &&
      from.unit !== to.unit
    )
      return undefined;
    if (
      live &&
      key === 'scale' &&
      to.components.some((component) => component === 0)
    )
      return undefined;
    ends[key] = { from, to, unit: from.unit ?? to.unit ?? rule.unit, live };
  }
  return ends;
}

/** The axis properties of each property that has two of them. */
function axesOf(): Readonly<
  Partial<Record<SpringProperty, readonly AxisSpringProperty[]>>
> {
  return {
    translate: [AXIS_PROPERTIES.x.name, AXIS_PROPERTIES.y.name],
    scale: [AXIS_PROPERTIES.scaleX.name, AXIS_PROPERTIES.scaleY.name],
  };
}

/**
 * The axis properties of a whole property, by component: `translate` is its two axes, `scale` its two scale axes. A split writes each
 * axis as a property of its own, so the velocity of a component is read from either of them (spec §4.4).
 */
const AXES_OF: Readonly<
  Partial<Record<SpringProperty, readonly AxisSpringProperty[]>>
> = /* @__PURE__ */ axesOf();

/**
 * The velocity of a component of a property, per second of its own spring time, read from the components an interrupted transition
 * reports: under the property itself, or under the axis that the component is (`AXES_OF`), and the other way round, when a whole property
 * is interrupted by its axes.
 * @param components - The velocity components of the interrupted transition, by property.
 * @param key - The property the component belongs to.
 * @param index - The component.
 * @returns The velocity of the component, or undefined when the transition reports none.
 */
function velocityComponent(
  components: Readonly<Record<string, readonly number[]>> | undefined,
  key: SpringProperty,
  index: number,
): number | undefined {
  const own = components?.[key]?.[index];
  if (own !== undefined) return own;
  const axis = AXES_OF[key]?.[index];
  if (axis !== undefined) return components?.[axis]?.[0];
  for (const [whole, axes] of Object.entries(AXES_OF)) {
    const at = axes?.indexOf(key as AxisSpringProperty) ?? -1;
    if (at >= 0) return components?.[whole]?.[at];
  }
  return undefined;
}

/** A component of a spring tween: its span in the space its keyframes are written in, and the factor that turns its spring velocity into a velocity per second of real time. */
export interface ComponentSpring {
  readonly span: SpringSpan;
  readonly perRealSecond: number;
}

/**
 * The velocity each component of the request starts with, per second of its own spring time: the components of the transition it replaces,
 * matched by property and position; the first component of the first property takes the handle's value when it has no components; the rest is
 * at rest. Undefined when a velocity is not finite.
 * @param interrupted - The transition replaced, when it came from a tween.
 * @param ends - The ends of the request.
 * @param scale - The scale of the motion.
 * @returns The velocities by property, or undefined.
 */
export function startVelocities(
  interrupted: { readonly handle: MotionHandle } | undefined,
  ends: SpringEnds,
  scale: number,
): Partial<Record<SpringProperty, number[]>> | undefined {
  const velocity = interrupted?.handle.velocity;
  const first = keysOf(ends)[0];
  const starts: Partial<Record<SpringProperty, number[]>> = {};
  for (const key of keysOf(ends)) {
    const end = ends[key] as SpringEnd;
    const components = Array.from(
      { length: SPRING_PROPERTIES[key].components },
      (_, index) => {
        const value =
          velocityComponent(velocity?.components, key, index) ??
          (key === first && index === 0 ? (velocity?.value ?? 0) : 0);
        return value * scale;
      },
    );
    if (
      !components.every(Number.isFinite) ||
      !end.from.components.every(Number.isFinite)
    )
      return undefined;
    starts[key] = components;
  }
  return starts;
}

/** The components of a value, each with the unit of its property, written as the CSS value: spaced for `translate` and `scale`. */
function formatValue(unit: string, values: readonly number[]): string {
  return values.map((value) => `${value}${unit}`).join(' ');
}

/** The velocity a handle reports: per property, per component, per second of real time. */
type HandleVelocity = {
  value: number;
  source: 'exact';
  components: Record<string, number[]>;
};

/**
 * The spring of a held state (spec §9.2): a WAAPI animation whose keyframes are the springs of the properties sampled from the values the
 * element shows, with the velocity of the transition it replaces. A live end is added to what is under; the other ends are absolute. It
 * declines (undefined) whatever is not a spring's (see springEndsOf), a scale of 0 or less, a value that is not finite, and a free spring
 * that `isValidSpringParams` refuses.
 * @param request - The transition the registry asks for.
 * @returns The handle of the animation, or undefined to decline.
 */
export const springStateTween: StateTween = (request) => {
  const { element, keyframes, timing, delay, scale, interrupted } = request;
  if (!isSpringTiming(timing) || typeof element.animate !== 'function')
    return undefined;
  if (typeof timing !== 'string' && !isValidSpringParams(timing))
    return undefined;
  if (!Number.isFinite(scale) || scale <= 0 || !Number.isFinite(delay))
    return undefined;
  const ends = springEndsOf(element, keyframes);
  if (ends === undefined) return undefined;
  const starts = startVelocities(interrupted, ends, scale);
  if (starts === undefined) return undefined;
  const keys = keysOf(ends);
  const live = keyframes.length === 1;
  const params: SpringParams =
    typeof timing === 'string'
      ? springParams(timing, schemeOf(element))
      : timing;
  const springs: Partial<Record<SpringProperty, ComponentSpring[]>> = {};
  let seconds = 0;
  for (const key of keys) {
    const end = ends[key] as SpringEnd;
    springs[key] = end.from.components.map((from, index) => {
      const to = end.to.components[index] as number;
      const velocity = starts[key]?.[index] ?? 0;
      const spring: ComponentSpring =
        end.live && key === 'scale'
          ? {
              span: { from: from / to, to: 1, velocity: velocity / to },
              perRealSecond: to / scale,
            }
          : end.live
            ? {
                span: { from: from - to, to: 0, velocity },
                perRealSecond: 1 / scale,
              }
            : { span: { from, to, velocity }, perRealSecond: 1 / scale };
      seconds = Math.max(
        seconds,
        springSettleTime(
          params,
          spring.span.from - spring.span.to,
          spring.span.velocity,
          toleranceOf(end.unit),
        ),
      );
      return spring;
    });
  }
  const count = springSampleCount(seconds, scale);
  const duration = seconds * 1000 * scale;
  const shownDelay = delay * scale;
  const samples: Partial<Record<SpringProperty, number[][]>> = {};
  for (const key of keys)
    samples[key] = (springs[key] ?? []).map((spring) =>
      sampleSpring(params, spring.span, seconds, count),
    );
  const frames = Array.from({ length: count + 1 }, (_, index) => {
    const frame: Record<string, string> = {};
    for (const key of keys)
      frame[key] = formatValue(
        (ends[key] as SpringEnd).unit,
        (samples[key] ?? []).map((values) => values[index] as number),
      );
    return frame as Keyframe;
  });
  const animation = element.animate(frames, {
    duration,
    delay: shownDelay,
    easing: 'linear',
    fill: 'both',
    composite: live ? 'add' : 'replace',
  });
  animation.persist();
  // The time an animation shows, or null once it has been cancelled from outside, which leaves it no current time.
  const readTime = (): number | null =>
    animation.currentTime === null ? null : Number(animation.currentTime);
  // The velocity at a time: zero during the delay, once finished, and with no time; negated after a reverse.
  const velocityAt = (time: number | null): HandleVelocity => {
    const running =
      time !== null &&
      animation.playState !== 'finished' &&
      time >= shownDelay &&
      time < shownDelay + duration;
    const sign = animation.playbackRate < 0 ? -1 : 1;
    const components: Record<string, number[]> = {};
    for (const key of keys)
      components[key] = (springs[key] ?? []).map((spring) =>
        running
          ? sign *
            springVelocity(
              params,
              spring.span.from - spring.span.to,
              spring.span.velocity,
              (time - shownDelay) / 1000 / scale,
            ) *
            spring.perRealSecond
          : 0,
      );
    const first = keys[0] as SpringProperty;
    return { value: components[first]?.[0] ?? 0, source: 'exact', components };
  };
  // The time and the velocity the handle had when it was cancelled: a cancelled animation has no current time.
  let frozen: { time: number; velocity: HandleVelocity } | undefined;
  const handle: MotionHandle = {
    backend: 'waapi',
    delay: shownDelay,
    duration,
    get currentTime() {
      return frozen !== undefined ? frozen.time : (readTime() ?? 0);
    },
    finished: animation.finished.then(
      () => 'finished' as const,
      () => 'cancelled' as const,
    ),
    get velocity() {
      return frozen !== undefined ? frozen.velocity : velocityAt(readTime());
    },
    play: () => {
      frozen = undefined;
      animation.play();
    },
    pause: () => animation.pause(),
    reverse: () => animation.reverse(),
    seek: (time) => {
      animation.currentTime = Math.min(time, shownDelay + duration);
    },
    cancel: () => {
      if (frozen === undefined) {
        const time = readTime();
        frozen = { time: time ?? 0, velocity: velocityAt(time) };
      }
      animation.cancel();
    },
  };
  return handle;
};
