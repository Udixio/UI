import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { animateStyle } from './animate.js';
import { attach, getBinding, type Attachment } from './attach.js';
import { defineMotion } from './define-motion.js';
import { driversModule } from './feature-loader.js';
import './engine-entry.js';
import { dip, parallax, rise } from './presets.js';
import type { SpringParams } from './spring.js';
import { NO_JUMP } from './test-utils/no-jump.js';
import {
  curveOracle,
  expectFollows,
  springOracle,
} from './test-utils/oracle.js';

// The params are literals copied from scripts/spring-source.json, never read from the code under test. A spring token is a row
// of its scheme (expressive for spatial, effects for effects) at the index of its speed (fast 0, default 1, slow 2).
/** spring.fast.spatial: expressive, index 0. */
const FAST_SPATIAL: SpringParams = { dampingRatio: 0.6, stiffness: 800 };
/** spring.default.spatial: expressive, index 1. */
const DEFAULT_SPATIAL: SpringParams = { dampingRatio: 0.8, stiffness: 380 };
/** spring.default.effects: effects, index 1. */
const DEFAULT_EFFECTS: SpringParams = { dampingRatio: 1, stiffness: 1600 };
/** The error a spring's linear() easing may have, as a share of the span it moves (spec §3.2, SPRING_EASING_TOLERANCE). */
const SPRING_EASING_TOLERANCE = 0.002;

/** The scale a hover reaches (O1). */
const HOVER_SCALE = 1.04;
/** The share of the duration at which each case reads its value: 25, 50, 75 and 100 %. */
const SHARES = [0.25, 0.5, 0.75, 1];

defineMotion('oracle-lift', { keyframes: { scale: HOVER_SCALE } });

let root: HTMLElement;
let parking: HTMLElement;
const made: Attachment[] = [];

/** Keeps an attachment the test made, so that it is detached after the test. */
function attached<T extends Attachment>(attachment: T): T {
  made.push(attachment);
  return attachment;
}

/** An element under the root of the test, focusable so that the keyboard reaches it. */
function element(tag = 'article'): HTMLElement {
  const el = document.createElement(tag);
  el.tabIndex = 0;
  el.style.display = 'block';
  el.style.width = '200px';
  el.style.height = '120px';
  root.append(el);
  return el;
}

/** The next animation frame. */
const nextFrame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/** Frames until `done` holds, at most `cap` of them; resolves whether it holds. */
async function until(done: () => boolean, cap = 300): Promise<boolean> {
  for (let frame = 0; frame < cap && !done(); frame++) await nextFrame();
  return done();
}

/** Frames until the trigger of `name` is bound on the element, which waits for the states or presence entry to load. */
const bound = (el: Element, name: string): Promise<boolean> =>
  until(() => getBinding(el, name) !== undefined);

/** The instants of a case: the shares of a duration, in milliseconds of the animation's own time. */
const instantsOf = (duration: number): number[] =>
  SHARES.map((share) => share * duration);

/**
 * The duration of the one animation of `property` on the element, read from its effect. It only chooses where a case reads: the
 * values it reads are the oracle's.
 */
function durationOf(el: Element, property: string): number {
  const found = el.getAnimations().filter((animation) => {
    const effect = animation.effect as KeyframeEffect | null;
    return (effect?.getKeyframes() ?? []).some(
      (frame) => frame[property] !== undefined,
    );
  });
  if (found.length !== 1)
    throw new Error(
      `Expected one animation of ${property}, found ${found.length}`,
    );
  return Number(found[0].effect?.getComputedTiming().duration);
}

/** The tolerance of a case: NO_JUMP's for its unit, plus the easing's own error as a share of the span. */
function toleranceOf(
  unit: 'px' | 'scale',
  span: { from: number; to: number },
): number {
  const base = unit === 'px' ? NO_JUMP.referencePx : NO_JUMP.referenceScale;
  return base + SPRING_EASING_TOLERANCE * Math.abs(span.to - span.from);
}

/** The x and the y of a computed translate: `none`, and a missing component, are 0. */
function axesOf(computed: string): { x: number; y: number } {
  const [x = '0', y = '0'] =
    computed.trim() === 'none' ? [] : computed.trim().split(/\s+/);
  return { x: Number.parseFloat(x), y: Number.parseFloat(y) };
}

/** The scale of a computed value: `none` is the identity, 1. */
const yOf = (computed: string): number => axesOf(computed).y;

/** The scale of a computed value: `none` is the identity, 1. */
const scaleOf = (computed: string): number =>
  computed === 'none' ? 1 : Number.parseFloat(computed);

beforeEach(async () => {
  root = document.createElement('div');
  document.body.append(root);
  // The pointer rests on a corner of the page that no element of a test covers, so that no test starts over a stale hover.
  parking = document.createElement('div');
  parking.style.cssText =
    'position: fixed; right: 40px; bottom: 40px; width: 40px; height: 40px;';
  document.body.append(parking);
  await userEvent.hover(parking);
});

afterEach(async () => {
  await userEvent.hover(parking);
  parking.remove();
  for (const attachment of made.splice(0)) attachment.detach();
  for (const animation of document.getAnimations()) animation.cancel();
  root.remove();
});

describe('the timing of every trigger, against the oracle (spec §7.2, O1 to O7)', () => {
  // O1: the hover is a state, played on the fast spatial spring.
  for (const scale of [1, 0.5, 4]) {
    it(`O1: a hover on { scale: 1.04 } follows the oracle of spring.fast.spatial at a scale of ${scale}`, async () => {
      root.style.setProperty('--udx-motion-scale', String(scale));
      const el = element();
      attached(attach(el, { hover: 'oracle-lift' }));
      expect(await bound(el, 'hover')).toBe(true);
      await userEvent.hover(el);
      expect(await until(() => el.getAnimations().length > 0)).toBe(true);
      const span = { from: 1, to: HOVER_SCALE };
      expectFollows(
        el,
        'scale',
        springOracle(FAST_SPATIAL, span, scale),
        instantsOf(durationOf(el, 'scale')),
        toleranceOf('scale', span),
      );
    });
  }

  it('O2: a press on dip, started at rest, follows the oracle of spring.fast.spatial', async () => {
    const el = element();
    attached(attach(el, { press: dip }));
    expect(await bound(el, 'press')).toBe(true);
    // The press is held for as long as the click lasts: the delay keeps the button down while the value is read.
    const pressing = userEvent.click(el, { delay: 1200 }).then(() => undefined);
    expect(await until(() => el.getAnimations().length > 0)).toBe(true);
    const span = { from: 1, to: 0.96 };
    expectFollows(
      el,
      'scale',
      springOracle(FAST_SPATIAL, span),
      instantsOf(durationOf(el, 'scale')),
      toleranceOf('scale', span),
    );
    await pressing;
  });

  it('O3: the entry of rise, y follows spring.default.spatial and opacity follows spring.default.effects', async () => {
    const el = element();
    attached(attach(el, { presence: rise }));
    expect(await until(() => el.getAnimations().length >= 2)).toBe(true);
    const ySpan = { from: 24, to: 0 };
    expectFollows(
      el,
      'translate',
      springOracle(DEFAULT_SPATIAL, ySpan),
      instantsOf(durationOf(el, 'translate')),
      toleranceOf('px', ySpan),
      yOf,
    );
    const opacitySpan = { from: 0, to: 1 };
    expectFollows(
      el,
      'opacity',
      springOracle(DEFAULT_EFFECTS, opacitySpan),
      instantsOf(durationOf(el, 'opacity')),
      toleranceOf('scale', opacitySpan),
    );
  });

  it('O4: the exit of presence rise, backwards: both properties follow spring.default.effects', async () => {
    const el = element();
    const att = attached(attach(el, { presence: rise }));
    await getBinding(el, 'presence')?.handle?.finished;
    // The exit is not awaited: it is paused at each instant of the case, and the detach after the test ends it.
    void att.setPresent(false);
    expect(await until(() => el.getAnimations().length > 0)).toBe(true);
    const ySpan = { from: 0, to: 24 };
    expectFollows(
      el,
      'translate',
      springOracle(DEFAULT_EFFECTS, ySpan),
      instantsOf(durationOf(el, 'translate')),
      toleranceOf('px', ySpan),
      yOf,
    );
    const opacitySpan = { from: 1, to: 0 };
    expectFollows(
      el,
      'opacity',
      springOracle(DEFAULT_EFFECTS, opacitySpan),
      instantsOf(durationOf(el, 'opacity')),
      toleranceOf('scale', opacitySpan),
    );
  });

  it('O5: a scroll on parallax, sought: y is linear in the progress, 48, 0 and -48 at 0, 50 and 100 %', async () => {
    const el = element();
    attached(attach(el, { scroll: { motion: parallax, range: 'cover' } }));
    expect(await until(() => driversModule() !== undefined)).toBe(true);
    expect(await until(() => el.getAnimations().length > 0)).toBe(true);
    // The timeline is the progress: the case seeks the animation to its own 0, 50 and 100 %. A progress has no duration, so it is
    // sought as a percentage, not in milliseconds as expectFollows does.
    const [animation] = el.getAnimations();
    animation.pause();
    const span = { from: 48, to: -48 };
    const linear = curveOracle({ duration: 1000, points: [0, 0, 1, 1] }, span);
    for (const share of [0, 0.5, 1]) {
      animation.currentTime = CSS.percent(share * 100);
      expect(
        Math.abs(yOf(getComputedStyle(el).translate) - linear(share * 1000)),
      ).toBeLessThanOrEqual(toleranceOf('px', span));
    }
  });

  it('O7: a delay of 100 ms at a scale of 2 holds the first keyframe until 200 ms, then follows the oracle shifted by 200 ms', async () => {
    root.style.setProperty('--udx-motion-scale', '2');
    const el = element();
    animateStyle(el, { scale: 0.5 }, { delay: 100 });
    expect(await until(() => el.getAnimations().length > 0)).toBe(true);
    const span = { from: 1, to: 0.5 };
    const oracle = springOracle(DEFAULT_SPATIAL, span, 2);
    // The delay is multiplied by the scale: 100 ms at a scale of 2 is 200 ms of the animation's own time.
    const delay = 200;
    const shifted = (ms: number) =>
      ms < delay ? span.from : oracle(ms - delay);
    const duration = durationOf(el, 'scale');
    expectFollows(
      el,
      'scale',
      shifted,
      [0, 100, 199, ...instantsOf(duration).map((ms) => ms + delay)],
      toleranceOf('scale', span),
      scaleOf,
    );
  });
});
