import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { animateStyle } from './animate.js';
import { attach, getBinding, type Attachment } from './attach.js';
import { isMotionHandle, MotionHandle } from './contract.js';
import { defineMotion } from './define-motion.js';
import { driversModule } from './feature-loader.js';
import './index.js';
import { dip, parallax, rise } from './presets.js';
import type { SpringParams } from './spring.js';
import {
  animationOf,
  curveOracle,
  expectFollows,
  springOracle,
} from './test-utils/oracle.js';
import { holdStart } from './test-utils/hold-start.js';

// The params and the durations are literals, never read from the code under test. The params are those of
// scripts/spring-source.json: a spring token is a row of its scheme (expressive for spatial, effects for effects) at the index of its
// speed (fast 0, default 1, slow 2).
/** spring.fast.spatial: expressive, index 0. */
const FAST_SPATIAL: SpringParams = { dampingRatio: 0.6, stiffness: 800 };
/** spring.default.spatial: expressive, index 1. */
const DEFAULT_SPATIAL: SpringParams = { dampingRatio: 0.8, stiffness: 380 };
/** spring.default.effects: effects, index 1. */
const DEFAULT_EFFECTS: SpringParams = { dampingRatio: 1, stiffness: 1600 };

// The durations are what each trigger plays, as literals that the animation must show (`expectDuration`). A token route (a presence
// entry or exit, animateStyle) plays the token's settle time, the `linear.duration` of spring-data.generated.ts, which a browser that
// supports linear() takes (tokens.spec.ts pins the same values). The fallbacks of spring-source.json, 350, 500 and 200 ms, are the
// cubic-bezier of a browser without linear(), which none of the three engines of this suite plays.
/** spring.default.spatial, a token route: its settle time, 435 ms at a scale of 1. */
const DEFAULT_SPATIAL_MS = 435;
/** spring.default.effects, a token route: its settle time, 231 ms at a scale of 1. */
const DEFAULT_EFFECTS_MS = 231;
// A state (the hover and the press) does not play its token: its tween sizes a free spring by its travel (state-tween.ts, `springSettleTime`
// over the 0.04 of the scale, read to 0.001). The ratio of radius to epsilon is 1.25 × 0.04 / 0.001 = 50, so the settle time is
// ln(50) / (0.6 × √800) s: 230.518 ms at a scale of 1, not the 360 ms of the token.
/** spring.fast.spatial over the 0.04 of a hover or a press, a state: 230.518 ms at a scale of 1. */
const FAST_TRAVEL_MS = 230.518;

/**
 * The error a spring's linear() easing may have, as a share of the span it moves (spec §3.2). A literal, on purpose: the oracle owes
 * nothing to the code under test, so a change of the constant there must not move the bound the oracle checks it against.
 */
const SPRING_EASING_TOLERANCE = 0.002;
/** What a value loses when the browser reads it back, rounded to a few decimals: added to the easing error of a case. */
const READ_MARGIN = 5e-4;

/**
 * Whether this browser has a native scroll timeline, which a scroll driver is. Firefox has none in this build (claims.browser.spec.ts): there
 * the driver is an animation of its own length, the 1 s of DRIVER_TIMING, which the progress seeks in milliseconds.
 */
const HAS_SCROLL_TIMELINE = 'ScrollTimeline' in window;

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

/** Frames until the trigger of `name` on the element has a handle: the play it started, or played last. */
const playing = (el: Element, name: string): Promise<boolean> =>
  until(() => {
    const binding = getBinding(el, name);
    return binding !== undefined && binding.handle !== null;
  });

/** The handle of the trigger of `name` on the element. Throws when there is none: a test reads it once `playing` has resolved true. */
function handleOf(el: Element, name: string): MotionHandle {
  const handle = getBinding(el, name)?.handle;
  if (handle === undefined || handle === null || !isMotionHandle(handle))
    throw new Error(`The trigger ${name} has no play on the element`);
  return handle;
}

/** The instants of a case: the shares of a duration, in milliseconds of the animation's own time. */
const instantsOf = (duration: number): number[] =>
  SHARES.map((share) => share * duration);

/**
 * The one animation of `property` on the element lasts `duration` ms: the literal, times the scale of the case. The literal is rounded
 * (a state's settle time to 0.001 ms), so the check allows 0.005 ms.
 */
function expectDuration(el: Element, property: string, duration: number): void {
  expect(
    Number(animationOf(el, property).effect?.getComputedTiming().duration),
  ).toBeCloseTo(duration, 2);
}

/**
 * The tolerance of a case: the easing error of its spring over the span it moves, and the read margin. NO_JUMP's reference is not
 * added: it bounds the frames of a twin, and on an analytic oracle it would hide the overshoot of the spring itself (0.0038 on the
 * 0.04 of a hover). A linear curve has no easing error: its case passes 0 as the easing error.
 */
function toleranceOf(
  span: { from: number; to: number },
  easingError = SPRING_EASING_TOLERANCE,
): number {
  return easingError * Math.abs(span.to - span.from) + READ_MARGIN;
}

/** The x and the y of a computed translate: `none`, and a missing component, are 0. */
function axesOf(computed: string): { x: number; y: number } {
  const [x = '0', y = '0'] =
    computed.trim() === 'none' ? [] : computed.trim().split(/\s+/);
  return { x: Number.parseFloat(x), y: Number.parseFloat(y) };
}

/** The y of a computed translate (see axesOf). */
const yOf = (computed: string): number => axesOf(computed).y;
const xOf = (computed: string): number => axesOf(computed).x;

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
      holdStart(el, 'pointerenter');
      await userEvent.hover(el);
      expect(await until(() => el.getAnimations().length > 0)).toBe(true);
      const span = { from: 1, to: HOVER_SCALE };
      expectDuration(el, 'scale', FAST_TRAVEL_MS * scale);
      expectFollows(
        el,
        'scale',
        springOracle(FAST_SPATIAL, span, scale),
        instantsOf(FAST_TRAVEL_MS * scale),
        toleranceOf(span),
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
    expectDuration(el, 'scale', FAST_TRAVEL_MS);
    expectFollows(
      el,
      'scale',
      springOracle(FAST_SPATIAL, span),
      instantsOf(FAST_TRAVEL_MS),
      toleranceOf(span),
    );
    await pressing;
  });

  it('O3: the entry of rise, y follows spring.default.spatial and opacity follows spring.default.effects', async () => {
    const el = element();
    attached(attach(el, { presence: rise }));
    expect(await until(() => el.getAnimations().length >= 2)).toBe(true);
    const ySpan = { from: 24, to: 0 };
    expectDuration(el, 'translate', DEFAULT_SPATIAL_MS);
    expectFollows(
      el,
      'translate',
      springOracle(DEFAULT_SPATIAL, ySpan),
      instantsOf(DEFAULT_SPATIAL_MS),
      toleranceOf(ySpan),
      yOf,
    );
    const opacitySpan = { from: 0, to: 1 };
    expectDuration(el, 'opacity', DEFAULT_EFFECTS_MS);
    expectFollows(
      el,
      'opacity',
      springOracle(DEFAULT_EFFECTS, opacitySpan),
      instantsOf(DEFAULT_EFFECTS_MS),
      toleranceOf(opacitySpan),
    );
  });

  it('O4: the exit of presence rise, backwards: both properties follow spring.default.effects', async () => {
    const el = element();
    const att = attached(attach(el, { presence: rise }));
    // The exit starts from rest, so the entry is over first.
    expect(await playing(el, 'presence')).toBe(true);
    await handleOf(el, 'presence').finished;
    // The exit is not awaited: it is paused at each instant of the case, and the detach after the test ends it.
    void att.setPresent(false);
    expect(await until(() => el.getAnimations().length > 0)).toBe(true);
    const ySpan = { from: 0, to: 24 };
    expectDuration(el, 'translate', DEFAULT_EFFECTS_MS);
    expectFollows(
      el,
      'translate',
      springOracle(DEFAULT_EFFECTS, ySpan),
      instantsOf(DEFAULT_EFFECTS_MS),
      toleranceOf(ySpan),
      yOf,
    );
    const opacitySpan = { from: 1, to: 0 };
    expectDuration(el, 'opacity', DEFAULT_EFFECTS_MS);
    expectFollows(
      el,
      'opacity',
      springOracle(DEFAULT_EFFECTS, opacitySpan),
      instantsOf(DEFAULT_EFFECTS_MS),
      toleranceOf(opacitySpan),
    );
  });

  it('O5: a scroll on parallax, sought: y is linear in the progress, 48 to -48 px, at 0, 25, 50, 75 and 100 %', async () => {
    const el = element();
    attached(attach(el, { scroll: { motion: parallax, range: 'cover' } }));
    expect(await until(() => driversModule() !== undefined)).toBe(true);
    expect(await until(() => el.getAnimations().length > 0)).toBe(true);
    // The drift is the one animation of the element: the progress seeks it.
    expect(el.getAnimations()).toHaveLength(1);
    const [animation] = el.getAnimations();
    animation.pause();
    const span = { from: 48, to: -48 };
    const linear = curveOracle({ duration: 1000, points: [0, 0, 1, 1] }, span);
    const tolerance = toleranceOf(span, 0);
    // The progress seeks the animation to its own 0, 25, 50, 75 and 100 %: as a percentage of the native timeline, or in the 1 s of the
    // driver where there is none. A progress has no duration, so it is not sought in the milliseconds of expectFollows.
    for (const share of [0, 0.25, 0.5, 0.75, 1]) {
      animation.currentTime = HAS_SCROLL_TIMELINE
        ? CSS.percent(share * 100)
        : share * 1000;
      expect(
        Math.abs(yOf(getComputedStyle(el).translate) - linear(share * 1000)),
      ).toBeLessThanOrEqual(tolerance);
    }
  });

  it('O6: animateStyle on x follows the oracle of its curve, then the oracle of spring.default.spatial with no timing', async () => {
    const span = { from: 0, to: 100 };
    const curved = element();
    animateStyle(
      curved,
      { x: 100 },
      { timing: { duration: 400, easing: 'cubic-bezier(0.3, 0, 0.2, 1)' } },
    );
    expect(await until(() => curved.getAnimations().length > 0)).toBe(true);
    expectDuration(curved, 'translate', 400);
    expectFollows(
      curved,
      'translate',
      curveOracle({ duration: 400, points: [0.3, 0, 0.2, 1] }, span),
      instantsOf(400),
      toleranceOf(span, 0),
      xOf,
    );
    const springed = element();
    animateStyle(springed, { x: 100 });
    expect(await until(() => springed.getAnimations().length > 0)).toBe(true);
    expectDuration(springed, 'translate', DEFAULT_SPATIAL_MS);
    expectFollows(
      springed,
      'translate',
      springOracle(DEFAULT_SPATIAL, span),
      instantsOf(DEFAULT_SPATIAL_MS),
      toleranceOf(span),
      xOf,
    );
  });

  it('O7: a delay of 100 ms at a scale of 2 holds the first keyframe until 200 ms, then follows the oracle shifted by 200 ms', async () => {
    root.style.setProperty('--udx-motion-scale', '2');
    const el = element();
    animateStyle(el, { scale: 0.5 }, { delay: 100 });
    expect(await until(() => el.getAnimations().length > 0)).toBe(true);
    const span = { from: 1, to: 0.5 };
    const oracle = springOracle(DEFAULT_SPATIAL, span, 2);
    // The delay is multiplied by the scale: 100 ms at a scale of 2 is 200 ms of the animation's own time.
    const delay = 100 * 2;
    const shifted = (ms: number) =>
      ms < delay ? span.from : oracle(ms - delay);
    const duration = DEFAULT_SPATIAL_MS * 2;
    expectDuration(el, 'scale', duration);
    expectFollows(
      el,
      'scale',
      shifted,
      [0, 100, 199, ...instantsOf(duration).map((ms) => ms + delay)],
      toleranceOf(span),
      scaleOf,
    );
  });
});
