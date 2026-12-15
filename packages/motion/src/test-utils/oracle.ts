import { springOffset, type SpringParams } from '../spring.js';

/**
 * The timing oracle of spec §3.9: the value a motion must give, written from a spring's formula or a curve's points and not from
 * the code that plans a timing. It imports the spring formula and nothing else of the package.
 */

/** Seconds of the motion's own time at `ms` of real time, at a scale: a scale of 2 doubles every duration. */
function secondsOf(ms: number, scale: number): number {
  return Math.max(0, ms) / 1000 / scale;
}

/** The value a spring gives at `ms` of real time, from its params written in the test, at a scale. */
export function springOracle(
  params: SpringParams,
  span: { from: number; to: number },
  scale = 1,
): (ms: number) => number {
  return (ms) =>
    span.to +
    springOffset(params, span.from - span.to, 0, secondsOf(ms, scale));
}

/** One coordinate of a cubic bezier at parameter `s`, with its end points at 0 and 1. */
function bezier(a: number, b: number, s: number): number {
  const u = 1 - s;
  return 3 * u * u * s * a + 3 * u * s * s * b + s * s * s;
}

/** The progress a cubic-bezier curve gives at time fraction `x`, found by bisection on its time coordinate. */
function progressAt(
  [x1, y1, x2, y2]: readonly [number, number, number, number],
  x: number,
): number {
  let low = 0;
  let high = 1;
  for (let i = 0; i < 64; i++) {
    const middle = (low + high) / 2;
    if (bezier(x1, x2, middle) < x) low = middle;
    else high = middle;
  }
  return bezier(y1, y2, (low + high) / 2);
}

/** The value a curve gives at `ms` of real time, from its duration and its cubic-bezier points written in the test, at a scale. */
export function curveOracle(
  curve: {
    duration: number;
    points: readonly [number, number, number, number];
  },
  span: { from: number; to: number },
  scale = 1,
): (ms: number) => number {
  const duration = curve.duration * scale;
  return (ms) => {
    const time = Math.max(0, ms);
    const x = duration > 0 ? time / duration : time > 0 ? 1 : 0;
    const progress = x <= 0 ? 0 : x >= 1 ? 1 : progressAt(curve.points, x);
    return span.from + (span.to - span.from) * progress;
  };
}

/**
 * The animation of `property` on the element: the only one that animates it, found through its keyframes. Throws when there are
 * zero of them, or more than one.
 */
export function animationOf(element: Element, property: string): Animation {
  const camel = property.replace(/-([a-z])/g, (_, letter: string) =>
    letter.toUpperCase(),
  );
  const found = element.getAnimations().filter((animation) => {
    const effect = animation.effect as KeyframeEffect | null;
    return (effect?.getKeyframes() ?? []).some(
      (frame) => frame[property] !== undefined || frame[camel] !== undefined,
    );
  });
  if (found.length !== 1)
    throw new Error(
      `Expected one animation of ${property} on the element, found ${found.length}`,
    );
  return found[0];
}

/** The first number of a computed value: the number of `opacity`, the x of `translate`. */
function firstNumber(computed: string): number {
  return parseFloat(computed);
}

/**
 * Pauses the animation of `property` on the element, seeks it to each instant, and compares the computed value with the oracle.
 * The computed value is read by `read`, the first number of it by default; a two-component property such as `translate` takes a
 * reader of its own (the y is its second number). Throws at the first instant whose gap is larger than `tolerance`, or when the
 * property has no single animation.
 */
export function expectFollows(
  element: Element,
  property: string,
  oracle: (ms: number) => number,
  instants: readonly number[],
  tolerance: number,
  read: (computed: string) => number = firstNumber,
): void {
  const animation = animationOf(element, property);
  animation.pause();
  for (const ms of instants) {
    animation.currentTime = ms;
    const actual = read(getComputedStyle(element).getPropertyValue(property));
    const expected = oracle(ms);
    const gap = Math.abs(actual - expected);
    if (!(gap <= tolerance))
      throw new Error(
        `${property} at ${ms} ms is ${actual}, the oracle gives ${expected} (tolerance ${tolerance})`,
      );
  }
}
