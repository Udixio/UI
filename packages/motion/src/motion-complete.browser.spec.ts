import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { animateStyle } from './animate.js';
import { attach, getBinding, type Attachment } from './attach.js';
import { defineMotion } from './define-motion.js';
import './index.js';
// The split per axis is warm in this file: its entry is loaded before the first call.
import './axis-split-entry.js';
import { driversModule } from './feature-loader.js';
import { trace } from './presets.js';
import type { MotionHandle } from './contract.js';
import type { SpringParams } from './spring.js';
import {
  animationOf,
  curveOracle,
  expectFollows,
  springOracle,
} from './test-utils/oracle.js';
import { holdStart } from './test-utils/hold-start.js';
import { connectMotion } from './connect.js';

// The params and the durations are literals, never read from the code under test: the params of spring.default.spatial are those of
// scripts/spring-source.json (expressive, index 1), and its settle time is the one of spring-data.generated.ts at a scale of 1.
/** spring.default.spatial: expressive, index 1. */
const DEFAULT_SPATIAL: SpringParams = { dampingRatio: 0.8, stiffness: 380 };
/** spring.default.spatial, a token route: its settle time at a scale of 1, in ms. */
const DEFAULT_SPATIAL_MS = 435;
/** spring.default.effects: effects, index 1. */
const DEFAULT_EFFECTS: SpringParams = { dampingRatio: 1, stiffness: 1600 };
/** spring.default.effects, a token route: its settle time, 231 ms at a scale of 1. */
const DEFAULT_EFFECTS_MS = 231;
/** Whether this browser has a native scroll timeline, which a scroll driver is: Firefox has none, and its driver is a 1 s animation. */
const HAS_SCROLL_TIMELINE = 'ScrollTimeline' in window;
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

  it('x and y on two timings split for the play: each axis plays on its own timing (spec §4.1 (b))', () => {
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
    // The one animation of each axis that has a duration: the holds at rest of the axes have none.
    const playing = (name: string) =>
      el
        .getAnimations()
        .filter(
          (animation) =>
            animation.effect instanceof KeyframeEffect &&
            animation.effect.getKeyframes().some((frame) => name in frame) &&
            Number(animation.effect.getTiming().duration) > 0,
        );
    expect(playing('--udx-motion-axis-x')).toHaveLength(1);
    expect(playing('--udx-motion-axis-y')).toHaveLength(1);
    expect(
      Number(playing('--udx-motion-axis-x')[0].effect?.getTiming().duration),
    ).toBeCloseTo(100, 2);
    expect(
      Number(playing('--udx-motion-axis-y')[0].effect?.getTiming().duration),
    ).not.toBeCloseTo(100, 0);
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

const SVG_NS = 'http://www.w3.org/2000/svg' as const;
/** A path of 280 px: two segments. */
const PATH = { d: 'M 10 10 L 190 10 L 190 110' };
/** A circle of radius 50. */
const CIRCLE = { cx: '100', cy: '100', r: '50' };
/** A closed square of 280 px: filled, so that a pointer over its middle hits it. */
const SQUARE = { d: 'M 10 10 H 80 V 80 H 10 Z' };

/** A shape, in an svg of its own under the root of the test, with its attributes. */
function shape(
  tag: 'path' | 'circle',
  attributes: Record<string, string>,
): SVGGeometryElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('width', '200');
  svg.setAttribute('height', '200');
  svg.setAttribute('viewBox', '0 0 200 200');
  const drawn = document.createElementNS(SVG_NS, tag);
  for (const [name, value] of Object.entries(attributes))
    drawn.setAttribute(name, value);
  svg.append(drawn);
  root.append(svg);
  return drawn;
}

/** The attributes of a shape, as `name="value"`: the presence marks (`data-motion-*`) are the motion's state, not the shape's. */
function attributesOf(el: Element): string[] {
  return [...el.attributes]
    .filter(({ name }) => !name.startsWith('data-motion-'))
    .map(({ name, value }) => `${name}="${value}"`);
}

/** Finishes every animation of the element but `keep`, the driver: a transition or a return ends at its end value. */
function finishOthers(el: Element, keep: Animation): void {
  for (const animation of el.getAnimations())
    if (animation !== keep) animation.finish();
}

/** The WAAPI keys an animation writes, over its keyframes. */
function keysWritten(animation: Animation): string[] {
  const effect = animation.effect as KeyframeEffect | null;
  return (effect?.getKeyframes() ?? []).flatMap((frame) => Object.keys(frame));
}

/** Seeks a scroll driver to a progress from 0 to 1: a percentage of its native timeline, or the 1 s of its length without one. */
function seekProgress(animation: Animation, share: number): void {
  animation.currentTime = HAS_SCROLL_TIMELINE
    ? CSS.percent(share * 100)
    : share * 1000;
}

/** The dash offset over the dash of a shape: 1 − draw while the shape is drawn, whatever its length. */
function dashRatioOf(el: Element): (computed: string) => number {
  return (computed) =>
    Number.parseFloat(computed) /
    Number.parseFloat(getComputedStyle(el).strokeDasharray);
}

/** The dash offset of a shape, in its user units. */
const offsetOf = (el: Element): number =>
  Number.parseFloat(getComputedStyle(el).strokeDashoffset);

/** Pauses every animation of the element and seeks each of them to `ms` of its own time: one instant of each property it animates. */
function seekAll(el: Element, ms: number): void {
  for (const animation of el.getAnimations()) {
    animation.pause();
    animation.currentTime = ms;
  }
}

/**
 * The share of a shape drawn as it shows now: 1 − offset ÷ dash. A shape with no dash shows its whole stroke, which reads as 1, so a
 * test that must tell a whole stroke from a share reads the dash too.
 */
function drawnOf(el: Element): number {
  const style = getComputedStyle(el);
  if (style.strokeDasharray === 'none') return 1;
  return (
    1 -
    Number.parseFloat(style.strokeDashoffset) /
      Number.parseFloat(style.strokeDasharray)
  );
}

describe('draw, along and trace, played (spec §3.3, M5 to M7)', () => {
  /** The draw of a presence entry: the effects spring, which a trace plays at its settle time. */
  const draw = springOracle(DEFAULT_EFFECTS, { from: 0, to: 1 });

  it('M5: presence trace draws a path, a circle and a path with a pathLength of 100 as 1 − draw of its own length, at 0, 50 and 100 %', async () => {
    for (const el of [
      shape('path', PATH),
      shape('circle', CIRCLE),
      shape('path', { ...PATH, pathLength: '100' }),
    ]) {
      attached(attach(el, { presence: 'trace' }));
      expect(await until(() => el.getAnimations().length > 0)).toBe(true);
      expectFollows(
        el,
        'stroke-dashoffset',
        (ms) => 1 - draw(ms),
        [0, DEFAULT_EFFECTS_MS / 2, DEFAULT_EFFECTS_MS],
        0.005,
        dashRatioOf(el),
      );
    }
  });

  it('M5: the entry ends on the stroke the author gave, a dashed one included, and the shape keeps its attributes', async () => {
    const author = shape('path', PATH);
    author.style.strokeDasharray = '4 2';
    const dashed = getComputedStyle(author).strokeDasharray;
    const attributes = attributesOf(author);
    attached(attach(author, { presence: 'trace' }));
    expect(await until(() => author.getAnimations().length > 0)).toBe(true);
    expect(getComputedStyle(author).strokeDasharray).not.toBe(dashed);
    expect(
      await until(() => {
        finishAll(author);
        return getComputedStyle(author).strokeDasharray === dashed;
      }),
    ).toBe(true);
    expect(attributesOf(author)).toEqual(attributes);
  });

  it('M5: with non-scaling-stroke the dash is recorded for the browser, not asserted', async () => {
    const el = shape('path', {
      ...PATH,
      'vector-effect': 'non-scaling-stroke',
    });
    attached(attach(el, { presence: 'trace' }));
    expect(await until(() => el.getAnimations().length > 0)).toBe(true);
    // The dash and the offset are two animations: both are sought to the same instant, so that the offset recorded is that instant's.
    seekAll(el, DEFAULT_EFFECTS_MS / 2);
    const style = getComputedStyle(el);
    console.info(
      JSON.stringify({
        case: 'M5 non-scaling-stroke at 50 %',
        dasharray: style.strokeDasharray,
        dashoffset: style.strokeDashoffset,
      }),
    );
  });

  it('a hover that draws a shape with no dash from rest starts on its whole stroke, and draws down with no full stroke in between (ruling 15)', async () => {
    defineMotion('no-dash-draw-in', { keyframes: { draw: 0.5 } });
    const path = shape('path', SQUARE);
    attached(attach(path, { hover: 'no-dash-draw-in' }));
    expect(await until(() => getBinding(path, 'hover') !== undefined)).toBe(
      true,
    );
    holdStart(path, 'pointerenter');
    await userEvent.hover(path);
    expect(await until(() => path.getAnimations().length > 0)).toBe(true);
    const duration = durationOf(path, 'stroke-dashoffset');
    const drawn = [0, 0.25, 0.45, 0.55, 0.75, 1].map((share) => {
      seekAll(path, share * duration);
      // A whole stroke is a dash of `none`, which WAAPI would flip to a length at half-way: no instant of the transition shows it.
      expect(getComputedStyle(path).strokeDasharray).not.toBe('none');
      return drawnOf(path);
    });
    expect(drawn[0]).toBeCloseTo(1, 3);
    expect(drawn[drawn.length - 1]).toBeCloseTo(0.5, 2);
    for (let i = 1; i < drawn.length; i++)
      expect(drawn[i]).toBeLessThanOrEqual(drawn[i - 1] + 1e-6);
  });

  it('released half-way, a shape with no dash returns to its whole stroke with no jump, and no full stroke on the way (ruling 15)', async () => {
    defineMotion('no-dash-draw-out', { keyframes: { draw: 0.5 } });
    const path = shape('path', SQUARE);
    attached(attach(path, { hover: 'no-dash-draw-out' }));
    expect(await until(() => getBinding(path, 'hover') !== undefined)).toBe(
      true,
    );
    holdStart(path, 'pointerenter');
    await userEvent.hover(path);
    expect(await until(() => path.getAnimations().length > 0)).toBe(true);
    seekAll(path, durationOf(path, 'stroke-dashoffset') / 2);
    const shown = drawnOf(path);
    holdStart(path, 'pointerleave');
    await userEvent.unhover(path);
    expect(await until(() => path.getAnimations().length > 0)).toBe(true);
    const back = durationOf(path, 'stroke-dashoffset');
    const returned = [0, 0.25, 0.5, 0.75, 1].map((share) => {
      seekAll(path, share * back);
      expect(getComputedStyle(path).strokeDasharray).not.toBe('none');
      return drawnOf(path);
    });
    expect(returned[0]).toBeCloseTo(shown, 2);
    expect(returned[returned.length - 1]).toBeCloseTo(1, 3);
    for (let i = 1; i < returned.length; i++)
      expect(returned[i]).toBeGreaterThanOrEqual(returned[i - 1] - 1e-6);
  });

  it('M5: on a div, trace keeps the stroke it has, and development warns once', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const div = element();
    const stroke = getComputedStyle(div).strokeDasharray;
    attached(attach(div, { presence: 'trace' }));
    expect(await until(() => warn.mock.calls.length > 0)).toBe(true);
    await frames(3);
    const shapeWarnings = warn.mock.calls.filter(([message]) =>
      String(message).includes('draw applies to a path or a basic shape'),
    );
    expect(shapeWarnings.length).toBe(1);
    expect(getComputedStyle(div).strokeDasharray).toBe(stroke);
    expect(div.style.strokeDasharray).toBe('');
  });

  it('M6: along from 0 to 1 on an element with an offset-path: offset-distance goes from 0 % to 100 % on the spatial spring', () => {
    const el = element();
    el.style.offsetPath = "path('M 0 0 L 180 0')";
    attached(attach(el, {})).play(
      { keyframes: [{ along: 0 }, { along: 1 }] },
      { atEnd: 'release' },
    );
    expectDuration(el, 'offset-distance', DEFAULT_SPATIAL_MS);
    expectFollows(
      el,
      'offset-distance',
      springOracle(DEFAULT_SPATIAL, { from: 0, to: 100 }),
      instantsOf(DEFAULT_SPATIAL_MS),
      SPRING_EASING_TOLERANCE * 100 + READ_MARGIN,
    );
  });

  it('M7: scroll on trace draws the dash as the progress goes: 100 × (1 − progress) of its length, at 0, 25, 50, 75 and 100 %', async () => {
    const path = shape('path', { ...PATH, pathLength: '100' });
    attached(attach(path, { scroll: { motion: trace, range: 'cover' } }));
    expect(await until(() => driversModule() !== undefined)).toBe(true);
    expect(await until(() => path.getAnimations().length > 0)).toBe(true);
    expect(path.getAnimations()).toHaveLength(1);
    const [driver] = path.getAnimations();
    driver.pause();
    for (const share of [0, 0.25, 0.5, 0.75, 1]) {
      seekProgress(driver, share);
      expect(offsetOf(path)).toBeCloseTo(100 * (1 - share), 1);
    }
  });

  it('M7: a hover above a scroll on trace holds the stroke drawn; its release starts from that stroke; the mix follows the progress, and the return ends on it', async () => {
    defineMotion('trace-hover', { keyframes: { draw: 1 } });
    const circle = shape('circle', { ...CIRCLE, pathLength: '100' });
    attached(
      attach(circle, {
        scroll: { motion: trace, range: 'cover' },
        hover: 'trace-hover',
      }),
    );
    expect(await until(() => driversModule() !== undefined)).toBe(true);
    expect(await until(() => circle.getAnimations().length > 0)).toBe(true);
    const [driver] = circle.getAnimations();
    driver.pause();
    seekProgress(driver, 0.5);
    expect(offsetOf(circle)).toBeCloseTo(50, 1);
    expect(await until(() => getBinding(circle, 'hover') !== undefined)).toBe(
      true,
    );
    await userEvent.hover(circle);
    expect(await until(() => circle.getAnimations().length > 1)).toBe(true);
    finishOthers(circle, driver);
    expect(offsetOf(circle)).toBeCloseTo(0, 1);
    // The stroke drawn holds above the scroll: the progress moves, the stroke does not.
    seekProgress(driver, 0.25);
    expect(offsetOf(circle)).toBeCloseTo(0, 1);
    let released: number | undefined;
    holdStart(circle, 'pointerleave', () => {
      released = offsetOf(circle);
    });
    await userEvent.unhover(circle);
    // The release starts from the stroke drawn, not from what is under it.
    expect(released).toBeCloseTo(0, 1);
    // Half-way, the stroke is a mix of the stroke drawn and the progress at that read (S 3/10).
    const [ret] = circle
      .getAnimations()
      .filter(
        (animation) =>
          animation !== driver &&
          keysWritten(animation).includes('strokeDashoffset'),
      );
    ret.pause();
    ret.currentTime = Number(ret.effect?.getComputedTiming().duration) / 2;
    const half = offsetOf(circle);
    expect(half).toBeGreaterThan(0.5);
    expect(half).toBeLessThan(74.5);
    // The progress moves while the return runs: the mix takes the progress as it is at that read, 25 here.
    seekProgress(driver, 0.75);
    const mixed = offsetOf(circle);
    expect(mixed).toBeGreaterThan(-0.05);
    expect(mixed).toBeLessThan(25.05);
    finishOthers(circle, driver);
    expect(offsetOf(circle)).toBeCloseTo(25, 1);
    for (const animation of circle.getAnimations())
      if (animation !== driver) animation.cancel();
    expect(offsetOf(circle)).toBeCloseTo(25, 1);
  });
});

describe('a play that repeats over what it interrupts (ruling 14)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  /** A first play that shows opacity 0.6 when the play under test starts: linear from 1 to 0.2, paused at its middle. */
  function interrupted(el: HTMLElement, attachment: Attachment): void {
    const first = attachment.play(
      {
        keyframes: [{ opacity: 1 }, { opacity: 0.2 }],
        timing: { duration: 400, easing: 'linear' },
      },
      { atEnd: 'release' },
    );
    first.pause();
    first.seek(200);
    expect(Number(getComputedStyle(el).opacity)).toBeCloseTo(0.6, 3);
  }

  /** Pauses the play at `ms` and reads a computed property of the element there, as a number. */
  function shownAt(
    el: HTMLElement,
    handle: MotionHandle,
    ms: number,
    property: 'opacity' | 'scale',
  ): number {
    handle.pause();
    handle.seek(ms);
    return Number.parseFloat(getComputedStyle(el)[property]);
  }

  it('a play that alternates back ends a channel its first keyframe leaves out on what is under it', async () => {
    const el = element();
    const attachment = attached(attach(el, {}));
    interrupted(el, attachment);
    const handle = attachment.play(
      {
        keyframes: [{ scale: 1 }, { scale: 1.1, opacity: 0.4 }],
        timing: { duration: 400, easing: 'linear' },
        iterations: 2,
        alternate: true,
      },
      { atEnd: 'release' },
    );
    expect(shownAt(el, handle, 0, 'opacity')).toBeCloseTo(0.6, 2);
    expect(shownAt(el, handle, 400, 'opacity')).toBeCloseTo(0.4, 2);
    // The second pass comes back to what is under the play: the element's own opacity, since the first play was released.
    expect(shownAt(el, handle, 800, 'opacity')).toBeCloseTo(1, 2);
    handle.play();
    finishAll(el);
    expect(await handle.finished).toBe('finished');
    expect(Number(getComputedStyle(el).opacity)).toBeCloseTo(1, 2);
  });

  it('a play that interrupts and alternates back ends on its first keyframe as written, which keep keeps', async () => {
    const el = element();
    const attachment = attached(attach(el, {}));
    interrupted(el, attachment);
    const handle = attachment.play(
      {
        keyframes: [{ opacity: 1 }, { opacity: 0.4 }],
        timing: { duration: 400, easing: 'linear' },
        iterations: 2,
        alternate: true,
      },
      { atEnd: 'keep' },
    );
    expect(shownAt(el, handle, 0, 'opacity')).toBeCloseTo(0.6, 2);
    expect(shownAt(el, handle, 800, 'opacity')).toBeCloseTo(1, 2);
    handle.play();
    finishAll(el);
    expect(await handle.finished).toBe('finished');
    expect(Number(getComputedStyle(el).opacity)).toBeCloseTo(1, 2);
  });

  it('one keyframe that alternates back over what it interrupts comes back to what is under it', async () => {
    const el = element();
    const attachment = attached(attach(el, {}));
    interrupted(el, attachment);
    const handle = attachment.play(
      {
        keyframes: { opacity: 0.4 },
        timing: { duration: 400, easing: 'linear' },
        iterations: 2,
        alternate: true,
      },
      { atEnd: 'keep' },
    );
    expect(shownAt(el, handle, 0, 'opacity')).toBeCloseTo(0.6, 2);
    expect(shownAt(el, handle, 800, 'opacity')).toBeCloseTo(1, 2);
    handle.play();
    finishAll(el);
    expect(await handle.finished).toBe('finished');
    expect(Number(getComputedStyle(el).opacity)).toBeCloseTo(1, 2);
  });

  it('a play that repeats without alternating starts its second iteration on its first keyframe as written', () => {
    const el = element();
    const attachment = attached(attach(el, {}));
    interrupted(el, attachment);
    const handle = attachment.play(
      {
        keyframes: [{ opacity: 1 }, { opacity: 0.4 }],
        timing: { duration: 400, easing: 'linear' },
        iterations: 3,
      },
      { atEnd: 'release' },
    );
    expect(shownAt(el, handle, 0, 'opacity')).toBeCloseTo(0.6, 2);
    expect(shownAt(el, handle, 400, 'opacity')).toBeCloseTo(1, 2);
  });

  it("over a held state, a play that comes back ends on the state's frame for what its first keyframe leaves out", async () => {
    defineMotion('complete-held-opacity', { keyframes: { opacity: 0.8 } });
    const el = element();
    const hover = attached(attach(el, { hover: 'complete-held-opacity' }));
    expect(await until(() => getBinding(el, 'hover') !== undefined)).toBe(true);
    await userEvent.hover(el);
    expect(await until(() => el.getAnimations().length > 0)).toBe(true);
    // The hover ends, and holds its frame: 0.8 is what is under the play.
    finishAll(el);
    await frames(1);
    const handle = hover.play(
      {
        keyframes: [{ scale: 1 }, { scale: 1.1, opacity: 0.4 }],
        timing: { duration: 400, easing: 'linear' },
        iterations: 2,
        alternate: true,
      },
      { atEnd: 'release' },
    );
    expect(shownAt(el, handle, 0, 'opacity')).toBeCloseTo(0.8, 2);
    expect(shownAt(el, handle, 400, 'opacity')).toBeCloseTo(0.4, 2);
    expect(shownAt(el, handle, 800, 'opacity')).toBeCloseTo(0.8, 2);
    handle.play();
    finishAll(el);
    expect(await handle.finished).toBe('finished');
    expect(Number(getComputedStyle(el).opacity)).toBeCloseTo(0.8, 2);
  });

  it("over a held state, one keyframe that alternates back comes back to the state's frame", async () => {
    defineMotion('complete-held-scale', { keyframes: { scale: 1.05 } });
    const el = element();
    const hover = attached(attach(el, { hover: 'complete-held-scale' }));
    expect(await until(() => getBinding(el, 'hover') !== undefined)).toBe(true);
    await userEvent.hover(el);
    expect(await until(() => el.getAnimations().length > 0)).toBe(true);
    finishAll(el);
    await frames(1);
    const handle = hover.play(
      {
        keyframes: { scale: 1.1 },
        timing: { duration: 400, easing: 'linear' },
        iterations: 2,
        alternate: true,
      },
      { atEnd: 'release' },
    );
    expect(shownAt(el, handle, 800, 'scale')).toBeCloseTo(1.05, 2);
    handle.play();
    finishAll(el);
    expect(await handle.finished).toBe('finished');
    expect(Number(getComputedStyle(el).scale)).toBeCloseTo(1.05, 2);
  });

  it('a play on an idle property with a whole first keyframe is one animation per property, and one that interrupts is two', () => {
    const el = element();
    const attachment = attached(attach(el, {}));
    const motion = {
      timing: { duration: 400, easing: 'linear' as const },
      iterations: 2,
      alternate: true,
    };
    attachment.play(
      {
        keyframes: [
          { opacity: 0, y: 0 },
          { opacity: 1, y: 24 },
        ],
        ...motion,
      },
      { atEnd: 'keep' },
    );
    expect(el.getAnimations().length).toBe(2);
    attachment.play(
      {
        keyframes: [
          { opacity: 1, y: 0 },
          { opacity: 0, y: 24 },
        ],
        ...motion,
      },
      { atEnd: 'keep' },
    );
    expect(el.getAnimations().length).toBe(4);
  });

  it('pause, seek and cancel reach both animations of a group', () => {
    const el = element();
    const attachment = attached(attach(el, {}));
    interrupted(el, attachment);
    const handle = attachment.play(
      {
        keyframes: [{ opacity: 1 }, { opacity: 0.2 }],
        timing: { duration: 400, easing: 'linear' },
        iterations: 2,
      },
      { atEnd: 'release' },
    );
    handle.pause();
    handle.seek(600);
    // The middle of the second pass, which plays from 1 to 0.2 again: 0.6.
    expect(Number(getComputedStyle(el).opacity)).toBeCloseTo(0.6, 2);
    handle.cancel();
    expect(el.getAnimations().length).toBe(0);
  });

  it('a command after the first pass reaches the passes that follow it', () => {
    const el = element();
    const attachment = attached(attach(el, {}));
    interrupted(el, attachment);
    const handle = attachment.play(
      {
        keyframes: [{ opacity: 1 }, { opacity: 0.2 }],
        timing: { duration: 400, easing: 'linear' },
        iterations: 2,
      },
      { atEnd: 'release' },
    );
    // Seeking the running play past its first pass ends that pass: the second one is what the play still runs.
    handle.seek(450);
    handle.pause();
    expect(
      el.getAnimations().every((animation) => animation.playState === 'paused'),
    ).toBe(true);
    // 50 ms into the second pass, which plays from 1 to 0.2 over 400 ms: 1 - 0.8 × 50 / 400.
    expect(Number(getComputedStyle(el).opacity)).toBeCloseTo(0.9, 2);
  });

  it('a paused pair resumes where it was sought: no pass starts again, and finished resolves on time', async () => {
    const el = element();
    const attachment = attached(attach(el, {}));
    interrupted(el, attachment);
    const handle = attachment.play(
      {
        keyframes: [{ opacity: 1 }, { opacity: 0.2 }],
        timing: { duration: 400, easing: 'linear' },
        iterations: 2,
      },
      { atEnd: 'release' },
    );
    handle.pause();
    // 200 ms into the second pass: the first pass is paused past its own end.
    handle.seek(600);
    handle.play();
    // The first pass is finished, not played again: the second one alone is left, and it is 200 ms in.
    expect(el.getAnimations().length).toBe(1);
    expect(
      el
        .getAnimations()
        .every((animation) => Number(animation.currentTime) > 0),
    ).toBe(true);
    const sought = performance.now();
    await handle.finished;
    // 200 ms are left of the second pass; a replay of the first one would take 400 ms.
    expect(performance.now() - sought).toBeLessThan(300);
  });
});

describe('the end of a play: its handle, a seek past its first pass, and a reduced jump (spec §3.1, ruling 14 (2))', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    document.documentElement.removeAttribute('data-motion-policy');
  });

  it('a handle ends after every iteration, and a seek past the first one lands in the second', () => {
    const el = element();
    const handle = attached(attach(el, {})).play(
      {
        keyframes: [{ opacity: 0 }, { opacity: 1 }],
        timing: { duration: 400, easing: 'linear' },
        iterations: 2,
        alternate: true,
      },
      { atEnd: 'keep' },
    );
    // Two passes of 400 ms: the duration of the handle is one of them, and its end is both.
    expect(handle.duration).toBe(400);
    expect(handle.end).toBe(800);
    handle.pause();
    // 600 ms is the middle of the second pass, which plays back from 1 to 0: the middle of a linear curve, 0.5.
    handle.seek(600);
    expect(Number(getComputedStyle(el).opacity)).toBeCloseTo(0.5, 2);
  });

  it('the policy turning reduced ends a play that alternates on its end frame: the element shows the first keyframe, and the play is over', async () => {
    defineMotion('complete-pulse-entry', {
      keyframes: [{ opacity: 1 }, { opacity: 0.2 }],
      iterations: 2,
      alternate: true,
    });
    const el = element();
    attached(attach(el, { presence: 'complete-pulse-entry' }));
    const entry = getBinding(el, 'presence')?.handle;
    expect(entry).toBeDefined();
    await frames(2);
    expect(Number(getComputedStyle(el).opacity)).toBeLessThan(1);
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    await frames(1);
    // The end frame is the first keyframe, which is the element's own opacity once the entry releases.
    expect(Number(getComputedStyle(el).opacity)).toBeCloseTo(1, 3);
    expect(await entry?.finished).toBe('finished');
  });
});

describe('a play that ends away from rest is reported, and a list that ends at offset 0 is not (spec §3.1, ruling 14 (3c))', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('a play that comes back to a first keyframe written at offset 0 is reported when that keyframe is away from rest', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const el = element();
    const handle = attached(attach(el, {})).play(
      {
        keyframes: [{ opacity: 0.5, offset: 0 }, { opacity: 1 }],
        iterations: 2,
        alternate: true,
      },
      { atEnd: 'release' },
    );
    finishAll(el);
    await handle.finished;
    expect(warn.mock.calls.flat().join(' ')).toContain('ends away from rest');
  });

  it('a list that ends at offset 0 and plays forward is not reported', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const el = element();
    const handle = attached(attach(el, {})).play(
      { keyframes: [{ opacity: 0, offset: 0 }] },
      { atEnd: 'release' },
    );
    finishAll(el);
    await handle.finished;
    expect(warn.mock.calls.flat().join(' ')).not.toContain(
      'ends away from rest',
    );
  });
});

/** Lets `count` animation frames pass, so that the browser has run what it had to. */
async function frames(count: number): Promise<void> {
  for (let frame = 0; frame < count; frame++)
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => resolve()),
    );
}

/** Frames until `done` holds, at most `cap` of them; resolves whether it holds. */
async function until(done: () => boolean, cap = 300): Promise<boolean> {
  for (let frame = 0; frame < cap && !done(); frame++)
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => resolve()),
    );
  return done();
}

describe('connectMotion, the layout and the split on SVG', () => {
  defineMotion('svg-fade', {
    keyframes: [{ opacity: 0 }, { opacity: 1 }],
  });

  it('binds the presence named by data-motion-presence on an SVG element', async () => {
    const circle = shape('circle', {
      ...CIRCLE,
      'data-motion-presence': 'svg-fade',
    });
    const disconnect = connectMotion({ root });
    try {
      expect(
        await until(() => getBinding(circle, 'presence') !== undefined),
      ).toBe(true);
    } finally {
      disconnect();
    }
  });

  it('skips a layout named on an SVG element, with one development warning', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const circle = shape('circle', { ...CIRCLE, 'data-motion-layout': '' });
    const disconnect = connectMotion({ root, development: true });
    try {
      await frames(3);
      expect(getBinding(circle, 'layout')?.active).toBe(false);
      expect(getBinding(circle, 'layout')?.handle).toBeNull();
      expect(circle.getAnimations()).toHaveLength(0);
      expect(warn).toHaveBeenCalledTimes(1);
    } finally {
      disconnect();
    }
  });

  it('attaching a layout to an SVG element binds nothing, warns once, and does not throw', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const circle = shape('circle', CIRCLE);
    expect(() =>
      attached(attach(circle, { layout: true }, { development: true })),
    ).not.toThrow();
    expect(getBinding(circle, 'layout')?.active).toBe(false);
    expect(getBinding(circle, 'layout')?.handle).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('plays a split on an SVG text whole, with no piece and one development warning', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('width', '200');
    svg.setAttribute('height', '200');
    svg.setAttribute('viewBox', '0 0 200 200');
    const text = document.createElementNS(SVG_NS, 'text');
    text.setAttribute('x', '10');
    text.setAttribute('y', '50');
    text.textContent = 'Hello';
    svg.append(text);
    root.append(svg);
    attached(
      attach(
        text,
        { presence: 'svg-fade', split: 'chars' },
        { development: true },
      ),
    );
    expect(await until(() => getComputedStyle(text).opacity === '1')).toBe(
      true,
    );
    expect(text.querySelector('[data-udx-piece]')).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("under reduced motion, a trace sets its stroke at once: no animation writes the dash, and the stroke is the shape's", async () => {
    document.documentElement.dataset.motionPolicy = 'reduce';
    try {
      const path = shape('path', PATH);
      attached(attach(path, { presence: 'trace' }));
      expect(await until(() => path.getAnimations().length > 0)).toBe(true);
      for (const animation of path.getAnimations())
        expect(keysWritten(animation)).not.toContain('stroke-dashoffset');
      expect(getComputedStyle(path).strokeDashoffset).toBe('0px');
    } finally {
      delete document.documentElement.dataset.motionPolicy;
    }
  });
});
