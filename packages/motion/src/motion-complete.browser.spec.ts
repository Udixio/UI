import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { animateStyle } from './animate.js';
import { attach, getBinding, type Attachment } from './attach.js';
import { defineMotion } from './define-motion.js';
import './engine-entry.js';
import type { SpringParams } from './spring.js';
import {
  animationOf,
  curveOracle,
  expectFollows,
  springOracle,
} from './test-utils/oracle.js';

// The params and the durations are literals, never read from the code under test: the params of spring.default.spatial are those of
// scripts/spring-source.json (expressive, index 1), and its settle time is the one of spring-data.generated.ts at a scale of 1.
/** spring.default.spatial: expressive, index 1. */
const DEFAULT_SPATIAL: SpringParams = { dampingRatio: 0.8, stiffness: 380 };
/** spring.default.spatial, a token route: its settle time at a scale of 1, in ms. */
const DEFAULT_SPATIAL_MS = 435;
/** The easing of a curve, as its cubic-bezier points: a copy of the CSS easing written in the test. */
const EASE_OUT: readonly [number, number, number, number] = [0.2, 0, 0, 1];
/** A linear curve, as its cubic-bezier points. */
const LINEAR: readonly [number, number, number, number] = [0, 0, 1, 1];
/** The easing of the second keyframe of M2, as its cubic-bezier points. */
const EASE_IN_OUT: readonly [number, number, number, number] = [0.4, 0, 0.2, 1];
/** The error a spring's linear() easing may have, as a share of the span it moves (spec §3.2). */
const SPRING_EASING_TOLERANCE = 0.002;
/** What a value loses when the browser reads it back, rounded to a few decimals. */
const READ_MARGIN = 5e-4;
/** The shares of a duration at which a case reads its value: 25, 50, 75 and 100 %. */
const SHARES = [0.25, 0.5, 0.75, 1];

/** The x of a computed translate, which is `none` at rest. */
const xOf = (computed: string): number =>
  computed.trim() === 'none'
    ? 0
    : Number.parseFloat(computed.trim().split(/\s+/)[0] ?? '0');
/** The y of a computed translate: its second component. */
const yOf = (computed: string): number => {
  const parts = computed.trim().split(/\s+/);
  return parts.length < 2 ? 0 : Number.parseFloat(parts[1]);
};

let root: HTMLElement;
const made: Attachment[] = [];

/** Keeps an attachment the test made, so that it is detached after the test. */
function attached(attachment: Attachment): Attachment {
  made.push(attachment);
  return attachment;
}

/** An element under the root of the test. */
function element(): HTMLElement {
  const el = document.createElement('article');
  el.style.display = 'block';
  el.style.width = '200px';
  el.style.height = '120px';
  root.append(el);
  return el;
}

/** The instants of a case: the shares of a duration, in the animation's own milliseconds. */
const instantsOf = (duration: number): number[] =>
  SHARES.map((share) => share * duration);

/** The duration of the one animation of `property`, as the animation reports it. */
function durationOf(el: Element, property: string): number {
  return Number(animationOf(el, property).effect?.getComputedTiming().duration);
}

/** The duration of the one animation of `property` is `duration`: the literal, rounded to 0.01 ms. */
function expectDuration(el: Element, property: string, duration: number): void {
  expect(durationOf(el, property)).toBeCloseTo(duration, 2);
}

/** Every animation of the element repeats `passes` times, alternating: the effect's own iterations and direction. */
function expectPasses(el: Element, passes: number): void {
  const animations = el.getAnimations();
  expect(animations.length).toBeGreaterThan(0);
  for (const animation of animations) {
    const timing = animation.effect?.getComputedTiming();
    expect(timing?.iterations).toBe(passes);
    expect(timing?.direction).toBe('alternate');
  }
}

/** Finishes every animation of the element: each one jumps to its end, as a page would let it run out. */
function finishAll(el: Element): void {
  for (const animation of el.getAnimations()) animation.finish();
}

beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
});

afterEach(() => {
  for (const attachment of made.splice(0)) attachment.detach();
  for (const animation of document.getAnimations()) animation.cancel();
  root.remove();
  vi.restoreAllMocks();
});

describe('a motion, complete: timingBy, offsets, iterations and a free spring (spec §7.2, M1 to M4)', () => {
  it('M1: { opacity, y } with a curve timing on opacity plays two animations, each on its own oracle', () => {
    const el = element();
    attached(attach(el, {})).play(
      {
        keyframes: [
          { opacity: 0, y: 24 },
          { opacity: 1, y: 0 },
        ],
        timingBy: {
          opacity: { duration: 100, easing: 'cubic-bezier(0.2, 0, 0, 1)' },
        },
      },
      { atEnd: 'release' },
    );
    expect(el.getAnimations().length).toBe(2);

    expectDuration(el, 'opacity', 100);
    expectFollows(
      el,
      'opacity',
      curveOracle({ duration: 100, points: EASE_OUT }, { from: 0, to: 1 }),
      instantsOf(100),
      0.002,
    );
    expectDuration(el, 'translate', DEFAULT_SPATIAL_MS);
    expectFollows(
      el,
      'translate',
      springOracle(DEFAULT_SPATIAL, { from: 24, to: 0 }),
      instantsOf(DEFAULT_SPATIAL_MS),
      SPRING_EASING_TOLERANCE * 24 + READ_MARGIN,
      yOf,
    );
  });

  it("M2: offsets 0, 0.2 and 1 with an easing on the second keyframe: the value at 10, 20, 60 and 100 % is the oracle's, interval by interval", () => {
    const el = element();
    attached(attach(el, {})).play(
      {
        keyframes: [
          { opacity: 0, offset: 0 },
          { opacity: 0.5, offset: 0.2, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' },
          { opacity: 1, offset: 1 },
        ],
        timing: { duration: 400, easing: 'linear' },
      },
      { atEnd: 'release' },
    );
    expectDuration(el, 'opacity', 400);
    // The first interval (0 to 20 %) is linear, the timing's easing; the second (20 to 100 %) takes the easing of its first keyframe.
    const first = curveOracle(
      { duration: 80, points: LINEAR },
      { from: 0, to: 0.5 },
    );
    const second = curveOracle(
      { duration: 320, points: EASE_IN_OUT },
      { from: 0.5, to: 1 },
    );
    const oracle = (ms: number): number =>
      ms <= 80 ? first(ms) : second(ms - 80);
    expectFollows(el, 'opacity', oracle, [40, 80, 240, 400], 0.005);
  });

  it('M3: three passes that alternate end on the last keyframe, which keep keeps', async () => {
    const el = element();
    const handle = attached(attach(el, {})).play(
      {
        keyframes: [
          { opacity: 0, y: 0 },
          { opacity: 1, y: 24 },
        ],
        iterations: 3,
        alternate: true,
      },
      { atEnd: 'keep' },
    );
    expectPasses(el, 3);
    finishAll(el);
    await handle.finished;
    expect(getComputedStyle(el).opacity).toBe('1');
    expect(yOf(getComputedStyle(el).translate)).toBeCloseTo(24, 3);
  });

  it('M3: two passes that alternate end on the first keyframe, which keep keeps', async () => {
    const el = element();
    const handle = attached(attach(el, {})).play(
      {
        keyframes: [
          { opacity: 0, y: 0 },
          { opacity: 1, y: 24 },
        ],
        iterations: 2,
        alternate: true,
      },
      { atEnd: 'keep' },
    );
    expectPasses(el, 2);
    finishAll(el);
    await handle.finished;
    expect(getComputedStyle(el).opacity).toBe('0');
    expect(yOf(getComputedStyle(el).translate)).toBeCloseTo(0, 3);
  });

  it('M3: release after two passes reports nothing when the first keyframe is at rest', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const el = element();
    const handle = attached(attach(el, {})).play(
      {
        keyframes: [
          { opacity: 1, y: 0 },
          { opacity: 0.5, y: 24 },
        ],
        iterations: 2,
        alternate: true,
      },
      { atEnd: 'release' },
    );
    finishAll(el);
    await handle.finished;
    expect(warn.mock.calls.flat().join(' ')).not.toContain(
      'ends away from rest',
    );
  });

  it('M3: one keyframe that alternates back over two passes keeps nothing, reports nothing, and a reduced end sets nothing', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const el = element();
    const handle = attached(attach(el, {})).play(
      { keyframes: { scale: 1.1 }, iterations: 2, alternate: true },
      { atEnd: 'keep' },
    );
    finishAll(el);
    await handle.finished;
    expect(['none', '1']).toContain(getComputedStyle(el).scale);
    expect(warn.mock.calls.flat().join(' ')).not.toContain(
      'ends away from rest',
    );
  });

  it('M3: under reduced motion a reduced end of one keyframe that alternates back sets nothing', async () => {
    root.style.setProperty('--udx-motion-scale', '0');
    const el = element();
    const handle = attached(attach(el, {})).play(
      {
        keyframes: { scale: 1.1 },
        iterations: 2,
        alternate: true,
        reduced: 'end',
      },
      { atEnd: 'keep' },
    );
    expect(el.getAnimations().length).toBe(0);
    await handle.finished;
    expect(['none', '1']).toContain(getComputedStyle(el).scale);
  });

  it('M4: a free spring on x follows its oracle and overshoots once before 100 %', () => {
    const el = element();
    const params: SpringParams = { stiffness: 300, dampingRatio: 0.6 };
    attached(attach(el, {})).play(
      { keyframes: [{ x: 0 }, { x: 40 }], timing: params },
      { atEnd: 'release' },
    );
    // The duration is the animation's own: the oracle proves the values at each instant, and the overshoot is read from them.
    const duration = durationOf(el, 'translate');
    const oracle = springOracle(params, { from: 0, to: 40 });
    const samples = Array.from(
      { length: 41 },
      (_, step) => (step / 40) * duration,
    );
    const tolerance = SPRING_EASING_TOLERANCE * 40 + READ_MARGIN;
    expectFollows(el, 'translate', oracle, samples, tolerance, xOf);
    const peak = Math.max(...samples.map((ms) => oracle(ms)));
    expect(peak).toBeGreaterThan(41);
  });

  it('x and y on two timings play as one property on the first timing, until the split (spec §4.1 (b))', () => {
    const el = element();
    attached(attach(el, {})).play(
      {
        keyframes: [
          { x: 0, y: 0 },
          { x: 40, y: 24 },
        ],
        timingBy: { x: { duration: 100, easing: 'linear' } },
      },
      { atEnd: 'release' },
    );
    expect(el.getAnimations().length).toBe(1);
    expectDuration(el, 'translate', 100);
  });

  it('a state does not read iterations: a hover of a repeating motion plays once, and development reports it once', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    defineMotion('complete-repeat-hover', {
      keyframes: { scale: 1.04 },
      iterations: 3,
      alternate: true,
    });
    const el = element();
    attached(attach(el, { hover: 'complete-repeat-hover' }));
    const bound = await until(() => getBinding(el, 'hover') !== undefined);
    expect(bound).toBe(true);
    await userEvent.hover(el);
    expect(await until(() => el.getAnimations().length > 0)).toBe(true);
    expect(el.getAnimations()[0].effect?.getComputedTiming().iterations).toBe(
      1,
    );
    const repeats = warn.mock.calls.filter(([message]) =>
      String(message).includes('iterations and alternate are not read'),
    );
    expect(repeats.length).toBe(1);
  });

  it('animateStyle refuses an iterations count that is not whole', () => {
    const el = element();
    expect(() => animateStyle(el, { x: 10 }, { iterations: 1.5 })).toThrow(
      RangeError,
    );
    expect(() => animateStyle(el, { x: 10 }, { iterations: 2.5 })).toThrow(
      RangeError,
    );
  });
});

/** Frames until `done` holds, at most `cap` of them; resolves whether it holds. */
async function until(done: () => boolean, cap = 300): Promise<boolean> {
  for (let frame = 0; frame < cap && !done(); frame++)
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => resolve()),
    );
  return done();
}
