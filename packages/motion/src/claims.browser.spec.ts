import { afterEach, describe, expect, it, vi } from 'vitest';
import { animateStyle } from './animate.js';
import { AXIS_PROPERTIES } from './channel-split.js';
import {
  CLAIM_LEVELS,
  claimsOf,
  settleClaims,
  type ClaimRegistry,
  type ClaimSource,
  channelsOfProperty,
} from './claims.js';
import { readKeyframes, type StyleKeyframe } from './keyframes.js';
import {
  planTiming,
  resolveWaapiTiming,
  type TimingPlan,
} from './timing-plan.js';
import {
  expectNoJump,
  sampleFrames,
  sampleWithTwin,
} from './test-utils/no-jump.js';
import {
  animationOf,
  curveOracle,
  expectFollows,
} from './test-utils/oracle.js';
import type { MotionElement, MotionHandle } from './contract.js';
import { setStateTween, type StateTween } from './player.js';
import { springStateTween } from './state-tween.js';
import { springVelocity } from './spring.js';
import type { SpringRef } from './motion-spec.js';
import { springParams } from './tokens.js';
// The split per axis is warm in this file: its entry is loaded before the first call.
import './axis-split-entry.js';

/** An external claim on the element's properties, made as the registry makes it: `claimsOf(element).external`. */
function claimExternally(
  element: MotionElement,
  source: ClaimSource,
  properties: Iterable<string>,
  animations?: () => readonly Animation[],
): () => void {
  const channels = [...properties].flatMap((property) =>
    channelsOfProperty(property),
  );
  return claimsOf(element).external(source, channels, animations);
}

/** The length of a frame, which sizes the sampling of a test; the reads themselves follow requestAnimationFrame. */
const FRAME_MS = 16;
/** The gap a renewed driver keeps to its twin, in px: a renewed run keeps the phase of the one it replaces, so the gap is none. */
const PHASE_TOLERANCE_PX = 0.01;
/** Frames read after a transition's duration, so that its value has settled. */
const TAIL_FRAMES = 10;
/** The hover and the press of spec §7, as the registry sees them. */
const HOVER: ClaimSource = { level: CLAIM_LEVELS.hover, name: 'hover' };
const PRESS: ClaimSource = { level: CLAIM_LEVELS.press, name: 'press' };
const EVENT: ClaimSource = { level: CLAIM_LEVELS.event, name: 'event' };
const PRESENCE: ClaimSource = {
  level: CLAIM_LEVELS.presence,
  name: 'presence',
};
/** The scroll timeline constructor: the DOM typings of this build do not declare it. */
type ScrollTimelineConstructor = new (options: {
  source: Element;
  axis: 'block' | 'inline';
}) => AnimationTimeline;
const ScrollTimelineOf = window as unknown as {
  ScrollTimeline: ScrollTimelineConstructor;
};

/**
 * Whether this browser has scroll timelines. Firefox has none in this build: there a driver is only sought by its progress, which
 * the first driver case covers in every engine.
 */
const HAS_SCROLL_TIMELINE = 'ScrollTimeline' in window;
/** A driver of the scroll: the registry sees it at the level of a driver. */
const SCROLL: ClaimSource = { level: CLAIM_LEVELS.driver, name: 'scroll' };
/** A legacy binding that loops, at the level of a driver. */
const LOOP: ClaimSource = { level: CLAIM_LEVELS.driver, name: 'legacy:loop' };
/** A loop of the model, at the level of a driver: its period is a timing plan (spec §3.8). */
const LOOPING: ClaimSource = { level: CLAIM_LEVELS.driver, name: 'loop' };
/** A legacy binding that emphasises, at the level of an event. */
const EMPHASIS: ClaimSource = {
  level: CLAIM_LEVELS.event,
  name: 'legacy:emphasize',
};

/** The scale an element shows now: `none` is the neutral 1. */
function scaleOf(element: Element): number {
  const value = getComputedStyle(element).scale;
  return value === 'none' ? 1 : parseFloat(value);
}

/** The vertical translation of an element now, in px: the second value of its computed `translate`; `none` is 0. */
function translateYOf(element: Element): number {
  const value = getComputedStyle(element).translate;
  return value === 'none' ? 0 : parseFloat(value.split(' ')[1] ?? '0');
}

/** The horizontal translation of an element now, in px: the first value of its computed `translate`; `none` is 0. */
function translateXOf(element: Element): number {
  const value = getComputedStyle(element).translate;
  return value === 'none' ? 0 : parseFloat(value.split(' ')[0]);
}

/** The rotation of an element now, in degrees: `none` is 0. */
function rotationOf(element: Element): number {
  const value = getComputedStyle(element).rotate;
  return value === 'none' ? 0 : parseFloat(value);
}

/** The sources of the claims that are the top on their channels, one entry per channel. */
function topSourcesOf(claims: ClaimRegistry): string[] {
  return claims
    .claims()
    .filter((view) => view.top)
    .map((view) => view.source);
}

/** The timing plan a state plays its frames with, at the given scale. */
function planOf(frames: readonly StyleKeyframe[], scale = 1) {
  return planTiming(readKeyframes(frames), { contract: 'state', scale });
}

/** The timing plan an event plays its frames with, at the given scale. */
function eventPlanOf(frames: readonly StyleKeyframe[], scale = 1) {
  return planTiming(readKeyframes(frames), { contract: 'event', scale });
}

/** The timing plan of a driver's period, as a loop plans it: the driver's linear timing, at the given scale. */
function periodOf(frames: readonly StyleKeyframe[], scale = 1) {
  return planTiming(readKeyframes(frames), { contract: 'driver', scale });
}

/** The WAAPI timing of a state's spatial spring at the given scale: the one the registry plays a `scale` transition with. */
function timingOf(element: HTMLElement, scale: number): KeyframeEffectOptions {
  const route = resolveWaapiTiming(
    element,
    'spring.fast.spatial',
    'expressive',
  );
  if (route === null)
    throw new Error('spring.fast.spatial has no route in this browser');
  return {
    duration: route.duration * scale,
    easing: route.easing,
    fill: 'both',
  };
}

/** The frames to read for a transition: its length, and a tail. */
const framesFor = (duration: number): number =>
  Math.ceil(duration / FRAME_MS) + TAIL_FRAMES;

describe('the registry of claims, in the browser', () => {
  let mounted: Element[] = [];

  afterEach(() => {
    for (const element of mounted) {
      for (const animation of element.getAnimations()) animation.cancel();
      element.remove();
    }
    mounted = [];
    for (const style of document.head.querySelectorAll(
      'style[data-claims-test]',
    ))
      style.remove();
  });

  /** A 200 by 120 px element in the document, with the given inline style and class. */
  function mount(style = '', className = ''): HTMLElement {
    const element = document.createElement('div');
    element.setAttribute('style', `width: 200px; height: 120px; ${style}`);
    element.className = className;
    document.body.append(element);
    mounted.push(element);
    return element;
  }

  /** Adds a stylesheet rule, removed after the test. */
  function rule(css: string): void {
    const style = document.createElement('style');
    style.dataset.claimsTest = '';
    style.textContent = css;
    document.head.append(style);
  }

  /** Reads an element's horizontal translation at each frame, and a twin's in the same frames: the reference of `expectNoJump`. */
  function readXWithTwin(
    element: HTMLElement,
    twin: HTMLElement,
    frames: number,
  ) {
    return sampleWithTwin(
      () => translateXOf(element),
      () => translateXOf(twin),
      frames,
    );
  }

  /** Reads a value at each frame, with the number of animations on the element at that frame. */
  async function readFrames(
    element: HTMLElement,
    frames: number,
    read: () => number = () => scaleOf(element),
  ) {
    const counts: number[] = [];
    const samples = await sampleFrames(() => {
      counts.push(element.getAnimations().length);
      return read();
    }, frames);
    return { samples, counts };
  }

  /** Reads an element's scale at each frame, with its animation count, and its reference's scale in the same frames. */
  async function readWithTwin(
    element: HTMLElement,
    twin: HTMLElement,
    frames: number,
  ) {
    const counts: number[] = [];
    const { samples, reference } = await sampleWithTwin(
      () => scaleOf(element),
      () => scaleOf(twin),
      frames,
      () => counts.push(element.getAnimations().length),
    );
    return { samples, counts, reference };
  }

  for (const [label, style] of [
    ['on a plain element', ''],
    ['under an author transition on scale', 'transition: scale 200ms'],
  ] as const) {
    it(`a hold reaches its frame and leaves it as HOLD_MODE says, ${label}`, async () => {
      const element = mount(style);
      let transitions = 0;
      element.addEventListener('transitionrun', () => {
        transitions += 1;
      });
      const held = claimsOf(element).hold(
        HOVER,
        [{ scale: 1.04 }],
        planOf([{ scale: 1.04 }]),
      );
      expect(await held.handle.finished).toBe('finished');

      const { samples } = await readFrames(element, 20);
      for (const sample of samples) expect(sample.value).toBeCloseTo(1.04, 3);
      expect(element.style.getPropertyValue('scale')).toBe('');
      const animations = element.getAnimations();
      expect(animations).toHaveLength(1);
      expect(animations[0].playState).toBe('finished');
      expect(animations[0].replaceState).toBe('persisted');
      expect(transitions).toBe(0);
    });
  }

  it('a finished transition is swapped for a persisted hold in the same task, with no jump and no author transition', async () => {
    const element = mount('transition: scale 200ms');
    const twin = mount('transition: scale 200ms');
    let transitions = 0;
    element.addEventListener('transitionrun', () => {
      transitions += 1;
    });
    const held = claimsOf(element).hold(
      HOVER,
      [{ scale: 1.04 }],
      planOf([{ scale: 1.04 }]),
    );
    twin.animate([{ scale: '1' }, { scale: '1.04' }], timingOf(twin, 1));

    const { samples, counts, reference } = await readWithTwin(
      element,
      twin,
      framesFor(held.handle.duration),
    );
    expectNoJump(samples, 'scale', reference);
    // One animation at every frame: the transition, then its hold, never both and never none.
    expect(counts.every((count) => count === 1)).toBe(true);
    expect(transitions).toBe(0);
    expect(await held.handle.finished).toBe('finished');
    const animations = element.getAnimations();
    expect(animations).toHaveLength(1);
    expect(animations[0].replaceState).toBe('persisted');
  });

  it('a release returns to rest with no end keyframe', async () => {
    rule('.claims-rest { scale: 1.1; }');
    const element = mount('', 'claims-rest');
    const held = claimsOf(element).hold(
      HOVER,
      [{ scale: 1.04 }],
      planOf([{ scale: 1.04 }]),
    );
    expect(await held.handle.finished).toBe('finished');

    const twin = mount('', 'claims-rest');
    twin.animate([{ scale: '1.04', offset: 0 }], timingOf(twin, 1));
    const back = held.release();
    const { samples, reference } = await readWithTwin(
      element,
      twin,
      framesFor(back.duration),
    );

    expect(await back.finished).toBe('finished');
    expect(scaleOf(element)).toBeCloseTo(1.1, 3);
    expect(element.style.getPropertyValue('scale')).toBe('');
    expect(element.getAnimations()).toHaveLength(0);
    expectNoJump(samples, 'scale', reference);
  });

  it('a lower state that starts under a higher one is covered', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const press = claims.hold(
      PRESS,
      [{ scale: 0.96 }],
      planOf([{ scale: 0.96 }]),
    );
    expect(await press.handle.finished).toBe('finished');
    const before = element.getAnimations().length;
    expect(before).toBe(1);

    const hover = claims.hold(
      HOVER,
      [{ scale: 1.04 }],
      planOf([{ scale: 1.04 }]),
    );
    expect(await hover.handle.finished).toBe('cancelled');
    const { samples, counts } = await readFrames(element, 10);
    expect(counts.every((count) => count === before)).toBe(true);
    for (const sample of samples) expect(sample.value).toBeCloseTo(0.96, 3);

    const views = claims.claims();
    expect(
      views
        .filter((view) => view.level === CLAIM_LEVELS.hover)
        .every((view) => !view.top),
    ).toBe(true);
    expect(
      views
        .filter((view) => view.level === CLAIM_LEVELS.press)
        .every((view) => view.top),
    ).toBe(true);
  });

  it('a higher claim stops a lower transition', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const hover = claims.hold(
      HOVER,
      [{ scale: 1.04 }],
      planOf([{ scale: 1.04 }], 4),
    );
    hover.handle.pause();
    hover.handle.seek(hover.handle.duration * 0.4);
    const press = claims.hold(
      PRESS,
      [{ scale: 0.96 }],
      planOf([{ scale: 0.96 }], 4),
    );
    expect(await hover.handle.finished).toBe('cancelled');

    const { counts } = await readFrames(element, 20);
    expect(Math.max(...counts)).toBeLessThanOrEqual(1);
    expect(await press.handle.finished).toBe('finished');
    const { samples } = await readFrames(element, 20);
    for (const sample of samples) expect(sample.value).toBeCloseTo(0.96, 3);
  });

  it('a higher claim cancels a lower hold', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const hover = claims.hold(
      HOVER,
      [{ scale: 1.04 }],
      planOf([{ scale: 1.04 }]),
    );
    expect(await hover.handle.finished).toBe('finished');

    const twin = mount();
    const press = claims.hold(
      PRESS,
      [{ scale: 0.96 }],
      planOf([{ scale: 0.96 }]),
    );
    twin.animate([{ scale: '1.04' }, { scale: '0.96' }], timingOf(twin, 1));
    const down = await readWithTwin(
      element,
      twin,
      framesFor(press.handle.duration),
    );
    expectNoJump(down.samples, 'scale', down.reference);
    expect(Math.max(...down.counts)).toBeLessThanOrEqual(1);
    expect(await press.handle.finished).toBe('finished');

    // Released, the press hands the scale back to the hover's frame with a transition, then holds it.
    const other = mount();
    other.animate([{ scale: '0.96' }, { scale: '1.04' }], timingOf(other, 1));
    const back = press.release();
    const up = await readWithTwin(element, other, framesFor(back.duration));
    expectNoJump(up.samples, 'scale', up.reference);
    expect(Math.max(...up.counts)).toBeLessThanOrEqual(1);
    expect(await back.finished).toBe('finished');
    expect(element.getAnimations()).toHaveLength(1);
    expect(scaleOf(element)).toBeCloseTo(1.04, 3);
  });

  it('a hover on x beside a press held on y runs: each axis shows its claim', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const press = claims.hold(PRESS, [{ y: 10 }], planOf([{ y: 10 }]));
    expect(await press.handle.finished).toBe('finished');

    const hover = claims.hold(HOVER, [{ x: 8 }], planOf([{ x: 8 }]));
    const xs: number[] = [];
    const { samples } = await readFrames(element, 10, () => {
      xs.push(translateXOf(element));
      return translateYOf(element);
    });
    for (const sample of samples) expect(sample.value).toBeCloseTo(10, 3);
    expect(Math.max(...xs)).toBeGreaterThan(0);
    expect(await hover.handle.finished).toBe('finished');
    expect(translateXOf(element)).toBeCloseTo(8, 3);
    expect(translateYOf(element)).toBeCloseTo(10, 3);
    expect(topSourcesOf(claims).sort()).toEqual(['hover', 'press']);

    expect(await hover.release().finished).toBe('finished');
    expect(await press.release().finished).toBe('finished');
    expect(translateXOf(element)).toBeCloseTo(0, 3);
    expect(translateYOf(element)).toBeCloseTo(0, 3);
    expect(element.getAnimations()).toHaveLength(0);
  });

  it('a hold at once is seen in the calling task, and a release at once leaves nothing', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const atOnce = ['scaleX', 'scaleY'];
    const held = claims.hold(
      HOVER,
      [{ scale: 1.04 }],
      planOf([{ scale: 1.04 }]),
      { atOnce },
    );
    expect(scaleOf(element)).toBeCloseTo(1.04, 3);
    expect(element.getAnimations()).toHaveLength(1);
    expect(await held.handle.finished).toBe('finished');

    const back = held.release({ atOnce });
    expect(scaleOf(element)).toBeCloseTo(1, 3);
    expect(element.getAnimations()).toHaveLength(0);
    expect(await back.finished).toBe('finished');
  });

  it('A12: a hold released with atOnce on x, on a split property, sets x at rest at once and animates y back', async () => {
    // Two timings on the two axes of the hold split its property while its transitions run (spec §4.1 (b)): the release comes in that window.
    const element = mount();
    const claims = claimsOf(element);
    const frames = [{ x: 8, y: 4 }];
    const held = claims.hold(
      HOVER,
      frames,
      planTiming(readKeyframes(frames), {
        contract: 'state',
        scale: 1,
        timingBy: {
          x: { duration: 100, easing: 'cubic-bezier(0.2, 0, 0, 1)' },
          y: { duration: 400, easing: 'cubic-bezier(0.2, 0, 0, 1)' },
        },
      }),
    );
    const nextFrame = () =>
      new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    await nextFrame();
    await nextFrame();
    const onAxes = element
      .getAnimations()
      .some(
        (animation) =>
          animation.effect instanceof KeyframeEffect &&
          animation.effect
            .getKeyframes()
            .some((frame) => AXIS_PROPERTIES.y.name in frame),
      );
    expect(onAxes).toBe(true);
    expect(translateXOf(element)).toBeGreaterThan(0);
    expect(translateYOf(element)).toBeGreaterThan(0);

    const back = held.release({ atOnce: ['x'] });
    // x is at rest in the task of the release, and y animates back from where it is.
    expect(translateXOf(element)).toBeCloseTo(0, 3);
    const y = translateYOf(element);
    expect(y).toBeGreaterThan(0);
    await nextFrame();
    expect(translateXOf(element)).toBeCloseTo(0, 3);
    expect(translateYOf(element)).toBeLessThan(y);
    expect(await back.finished).toBe('finished');
    expect(translateYOf(element)).toBeCloseTo(0, 3);
  });

  it('without WAAPI, the holds are written inline, and a release takes its own value away', () => {
    const animate = Element.prototype.animate;
    Reflect.deleteProperty(Element.prototype, 'animate');
    try {
      const element = mount();
      const claims = claimsOf(element);
      const hover = claims.hold(
        HOVER,
        [{ scale: 1.04 }],
        planOf([{ scale: 1.04 }]),
      );
      expect(element.style.getPropertyValue('scale')).toBe('1.04');
      const press = claims.hold(
        PRESS,
        [{ scale: 0.96 }],
        planOf([{ scale: 0.96 }]),
      );
      expect(element.style.getPropertyValue('scale')).toBe('0.96');
      press.release();
      expect(element.style.getPropertyValue('scale')).toBe('1.04');
      hover.release();
      expect(element.style.getPropertyValue('scale')).toBe('');
    } finally {
      Element.prototype.animate = animate;
    }
  });

  it('a state animates the properties of its last keyframe only, and reports the others in development', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      const element = mount();
      const claims = claimsOf(element);
      const frames: StyleKeyframe[] = [{ opacity: 0.2, x: 4 }, { x: 10 }];
      const held = claims.hold(HOVER, frames, planOf(frames));
      const opacities: string[] = [];
      await sampleFrames(() => {
        opacities.push(getComputedStyle(element).opacity);
        return 0;
      }, framesFor(held.handle.duration));
      expect(await held.handle.finished).toBe('finished');
      expect(translateXOf(element)).toBeCloseTo(10, 3);
      expect(opacities.every((opacity) => opacity === '1')).toBe(true);
      expect(claims.claims().map((view) => view.channel)).toEqual(['x']);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledWith(
        '[@udixio/motion] under hover: opacity is not in the last keyframe, so the state never shows it.',
      );
      claims.hold(HOVER, frames, planOf(frames));
      expect(warn).toHaveBeenCalledTimes(1);
    } finally {
      warn.mockRestore();
    }
  });

  it('a claim of a higher rank is above, whatever started first', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const lower: ClaimSource = {
      level: CLAIM_LEVELS.state,
      name: 'lower',
      order: 0,
    };
    const ranked: ClaimSource = {
      level: CLAIM_LEVELS.state,
      name: 'ranked',
      order: 1,
    };
    const high = claims.hold(
      ranked,
      [{ scale: 1.1 }],
      planOf([{ scale: 1.1 }]),
    );
    expect(await high.handle.finished).toBe('finished');
    const low = claims.hold(lower, [{ scale: 0.9 }], planOf([{ scale: 0.9 }]));
    expect(topSourcesOf(claims)).toEqual(['ranked', 'ranked']);
    expect(await low.handle.finished).toBe('cancelled');
    const { samples } = await readFrames(element, 20);
    for (const sample of samples) expect(sample.value).toBeCloseTo(1.1, 3);
  });

  it('a claim of a higher rank that starts later takes the top, and cancels the lower transition', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const lower: ClaimSource = {
      level: CLAIM_LEVELS.state,
      name: 'lower',
      order: 0,
    };
    const ranked: ClaimSource = {
      level: CLAIM_LEVELS.state,
      name: 'ranked',
      order: 1,
    };
    const first = claims.hold(
      lower,
      [{ scale: 0.9 }],
      planOf([{ scale: 0.9 }]),
    );
    const second = claims.hold(
      ranked,
      [{ scale: 1.1 }],
      planOf([{ scale: 1.1 }]),
    );
    expect(topSourcesOf(claims)).toEqual(['ranked', 'ranked']);
    expect(await first.handle.finished).toBe('cancelled');
    expect(await second.handle.finished).toBe('finished');
    const { samples } = await readFrames(element, 20);
    for (const sample of samples) expect(sample.value).toBeCloseTo(1.1, 3);
  });

  it('cancel leaves nothing: during the transition, the covered state is held at once', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const hover = claims.hold(
      HOVER,
      [{ scale: 1.04 }],
      planOf([{ scale: 1.04 }]),
    );
    expect(await hover.handle.finished).toBe('finished');
    const press = claims.hold(
      PRESS,
      [{ scale: 0.96 }],
      planOf([{ scale: 0.96 }], 4),
    );
    // Part-way through its transition, so that the value the cancel leaves is not the hover's.
    press.handle.seek(press.handle.duration * 0.4);
    press.handle.pause();
    expect(scaleOf(element)).toBeLessThan(1.03);
    press.handle.cancel();
    expect(scaleOf(element)).toBeCloseTo(1.04, 3);
    expect(element.getAnimations()).toHaveLength(1);
    expect(await press.handle.finished).toBe('cancelled');

    const { samples, counts } = await readFrames(element, 10);
    for (const sample of samples) expect(sample.value).toBeCloseTo(1.04, 3);
    expect(counts.every((count) => count === 1)).toBe(true);
    expect(claims.claims().some((view) => view.source === 'press')).toBe(false);
    expect(topSourcesOf(claims)).toEqual(['hover', 'hover']);
  });

  it('cancel leaves nothing: during the hold, the covered state stays held and no return is made', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const hover = claims.hold(
      HOVER,
      [{ scale: 1.04 }],
      planOf([{ scale: 1.04 }]),
    );
    expect(await hover.handle.finished).toBe('finished');
    const press = claims.hold(
      PRESS,
      [{ scale: 0.96 }],
      planOf([{ scale: 0.96 }]),
    );
    expect(await press.handle.finished).toBe('finished');
    press.handle.cancel();
    expect(element.getAnimations()).toHaveLength(1);
    expect(element.getAnimations()[0].replaceState).toBe('persisted');
    expect(scaleOf(element)).toBeCloseTo(1.04, 3);
    expect(topSourcesOf(claims)).toEqual(['hover', 'hover']);
  });

  it('cancel leaves nothing over rest, even when the hold was at once', () => {
    const element = mount();
    const held = claimsOf(element).hold(
      HOVER,
      [{ scale: 1.04 }],
      planOf([{ scale: 1.04 }]),
      { atOnce: ['scaleX', 'scaleY'] },
    );
    expect(scaleOf(element)).toBeCloseTo(1.04, 3);
    held.handle.cancel();
    expect(element.getAnimations()).toHaveLength(0);
    expect(scaleOf(element)).toBeCloseTo(1, 3);
    expect(element.style.getPropertyValue('scale')).toBe('');
  });

  it('cancel after a release leaves the return alone', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const hover = claims.hold(
      HOVER,
      [{ scale: 1.04 }],
      planOf([{ scale: 1.04 }]),
    );
    expect(await hover.handle.finished).toBe('finished');
    const press = claims.hold(
      PRESS,
      [{ scale: 0.96 }],
      planOf([{ scale: 0.96 }]),
    );
    expect(await press.handle.finished).toBe('finished');
    const back = press.release();
    press.handle.cancel();

    const { counts } = await readFrames(element, framesFor(back.duration));
    expect(Math.max(...counts)).toBeLessThanOrEqual(1);
    expect(await back.finished).toBe('finished');
    expect(scaleOf(element)).toBeCloseTo(1.04, 3);
    expect(element.getAnimations()).toHaveLength(1);
  });

  it('a release while the transition runs ends cancelled, and returns to the live rest from the value reached', async () => {
    rule('.claims-rest { scale: 1.1; }');
    const element = mount('', 'claims-rest');
    const held = claimsOf(element).hold(
      HOVER,
      [{ scale: 1.04 }],
      planOf([{ scale: 1.04 }], 4),
    );
    held.handle.seek(held.handle.duration * 0.4);
    held.handle.pause();
    const mid = scaleOf(element);
    expect(mid).toBeGreaterThan(1);
    expect(mid).toBeLessThanOrEqual(1.04);

    const back = held.release();
    expect(await held.handle.finished).toBe('cancelled');
    const { samples } = await readFrames(element, framesFor(back.duration));
    expect(Math.abs(samples[0].value - mid)).toBeLessThan(0.01);
    expect(await back.finished).toBe('finished');
    expect(scaleOf(element)).toBeCloseTo(1.1, 3);
    expect(element.style.getPropertyValue('scale')).toBe('');
    expect(element.getAnimations()).toHaveLength(0);
  });

  it('a release of a covered claim removes its record and shows nothing', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const hover = claims.hold(
      HOVER,
      [{ scale: 1.04 }],
      planOf([{ scale: 1.04 }]),
    );
    expect(await hover.handle.finished).toBe('finished');
    const press = claims.hold(
      PRESS,
      [{ scale: 0.96 }],
      planOf([{ scale: 0.96 }]),
    );
    expect(await press.handle.finished).toBe('finished');
    const before = element.getAnimations().length;

    const back = hover.release();
    expect(claims.claims().some((view) => view.source === 'hover')).toBe(false);
    expect(element.getAnimations()).toHaveLength(before);
    expect(element.style.getPropertyValue('scale')).toBe('');
    expect(await back.finished).toBe('finished');
    const { samples } = await readFrames(element, 5);
    for (const sample of samples) expect(sample.value).toBeCloseTo(0.96, 3);
    expect(topSourcesOf(claims)).toEqual(['press', 'press']);
  });

  it('a claim on two properties finishes once both have reached their holds', async () => {
    const element = mount();
    const plan: TimingPlan = {
      groups: [
        {
          channels: new Set(['opacity']),
          timing: { duration: 100, easing: 'linear' },
        },
        {
          channels: new Set(['scaleX', 'scaleY']),
          timing: { duration: 600, easing: 'linear' },
        },
      ],
      delay: 0,
      scale: 1,
    };
    const held = claimsOf(element).hold(
      HOVER,
      [{ opacity: 0.5, scale: 1.04 }],
      plan,
    );
    let finished = false;
    void held.handle.finished.then(() => {
      finished = true;
    });
    const reads: { opacity: number; scale: number; finished: boolean }[] = [];
    await sampleFrames(() => {
      reads.push({
        opacity: parseFloat(getComputedStyle(element).opacity),
        scale: scaleOf(element),
        finished,
      });
      return 0;
    }, 60);

    // The opacity holds long before the scale does: the claim is not finished in that window.
    expect(
      reads.some(
        (read) => Math.abs(read.opacity - 0.5) < 1e-3 && !read.finished,
      ),
    ).toBe(true);
    const done = reads.find((read) => read.finished);
    expect(done).toBeDefined();
    expect(done?.scale).toBeCloseTo(1.04, 3);
    expect(await held.handle.finished).toBe('finished');
  });

  it('a covered property does not hold back the outcome of its claim', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const press = claims.hold(
      PRESS,
      [{ scale: 0.96 }],
      planOf([{ scale: 0.96 }]),
    );
    expect(await press.handle.finished).toBe('finished');
    const hover = claims.hold(
      HOVER,
      [{ opacity: 0.5, scale: 1.04 }],
      planOf([{ opacity: 0.5, scale: 1.04 }]),
    );
    expect(await hover.handle.finished).toBe('finished');
    expect(scaleOf(element)).toBeCloseTo(0.96, 3);
    expect(parseFloat(getComputedStyle(element).opacity)).toBeCloseTo(0.5, 3);
    expect(
      claims
        .claims()
        .filter((view) => view.source === 'hover' && view.channel === 'scaleX')
        .every((view) => !view.top),
    ).toBe(true);
  });

  it('claims() after a release shows the claim under it as the top', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const hover = claims.hold(
      HOVER,
      [{ scale: 1.04 }],
      planOf([{ scale: 1.04 }]),
    );
    expect(await hover.handle.finished).toBe('finished');
    const press = claims.hold(
      PRESS,
      [{ scale: 0.96 }],
      planOf([{ scale: 0.96 }]),
    );
    expect(await press.handle.finished).toBe('finished');
    expect(topSourcesOf(claims)).toEqual(['press', 'press']);

    press.release();
    expect(claims.claims().map((view) => view.source)).toEqual([
      'hover',
      'hover',
    ]);
    expect(topSourcesOf(claims)).toEqual(['hover', 'hover']);
  });

  it('pause and play reach the running transition', async () => {
    const element = mount();
    const held = claimsOf(element).hold(
      HOVER,
      [{ scale: 1.04 }],
      planOf([{ scale: 1.04 }], 2),
    );
    held.handle.seek(held.handle.duration * 0.4);
    held.handle.pause();
    const frozen = scaleOf(element);
    const { samples } = await readFrames(element, 5);
    for (const sample of samples) expect(sample.value).toBeCloseTo(frozen, 6);

    held.handle.play();
    expect(await held.handle.finished).toBe('finished');
    expect(scaleOf(element)).toBeCloseTo(1.04, 3);
  });

  it('reverse does nothing to the running transition', async () => {
    const element = mount();
    const held = claimsOf(element).hold(
      HOVER,
      [{ scale: 1.04 }],
      planOf([{ scale: 1.04 }], 4),
    );
    held.handle.seek(held.handle.duration * 0.4);
    held.handle.reverse();
    // The engine applies a change of direction at the next frame.
    await readFrames(element, 2);
    expect(element.getAnimations()[0].playbackRate).toBe(1);
  });

  it('an event covered while it plays backwards keeps its first keyframe', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const frames = [{ scale: 1.2 }, { scale: 1.1 }];
    const played = claims.play(EVENT, frames, eventPlanOf(frames), 'keep');
    played.handle.pause();
    played.handle.seek(played.handle.duration * 0.4);
    played.handle.reverse();
    const press = claims.hold(
      PRESENCE,
      [{ scale: 0.96 }],
      planOf([{ scale: 0.96 }]),
      { atOnce: ['scaleX', 'scaleY'] },
    );
    expect(scaleOf(element)).toBeCloseTo(0.96, 3);
    expect(await played.handle.finished).toBe('cancelled');

    press.handle.cancel();
    expect(scaleOf(element)).toBeCloseTo(1.2, 3);
    expect(
      claims.claims().some((view) => view.level === CLAIM_LEVELS.kept),
    ).toBe(true);
  });

  it('after the hold, no command restarts the transition', async () => {
    const element = mount();
    const held = claimsOf(element).hold(
      HOVER,
      [{ scale: 1.04 }],
      planOf([{ scale: 1.04 }]),
    );
    expect(await held.handle.finished).toBe('finished');
    held.handle.play();
    held.handle.pause();
    held.handle.seek(0);
    held.handle.reverse();
    held.handle.play();

    expect(element.getAnimations()).toHaveLength(1);
    expect(element.getAnimations()[0].replaceState).toBe('persisted');
    const { samples, counts } = await readFrames(element, 10);
    for (const sample of samples) expect(sample.value).toBeCloseTo(1.04, 3);
    expect(counts.every((count) => count === 1)).toBe(true);
  });

  it('after a cancel, no command restarts the transition', () => {
    const element = mount();
    const held = claimsOf(element).hold(
      HOVER,
      [{ scale: 1.04 }],
      planOf([{ scale: 1.04 }], 4),
    );
    held.handle.cancel();
    held.handle.play();
    held.handle.seek(0);
    expect(element.getAnimations()).toHaveLength(0);
    expect(scaleOf(element)).toBeCloseTo(1, 3);
  });

  it('in development, a component that animates the same property is reported', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      const element = mount();
      const component = animateStyle(
        element,
        { scale: 1.2 },
        { timing: { duration: 1000, easing: 'linear' } },
      );
      claimsOf(element).hold(
        HOVER,
        [{ scale: 1.04 }],
        planOf([{ scale: 1.04 }]),
      );
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining(
          'scale is animated by two sources: animateStyle and hover',
        ),
        element,
      );
      component.cancel();
    } finally {
      warn.mockRestore();
    }
  });

  it('an event told to start from its first keyframe does, over a property that shows something', async () => {
    const frames = [{ scale: 1.2 }, { scale: 1 }];
    const linear = planTiming(readKeyframes(frames), {
      contract: 'event',
      timing: { duration: 1000, easing: 'linear' },
      scale: 1,
    });
    const started = async (from?: 'first' | 'current') => {
      const element = mount();
      const hover = claimsOf(element).hold(
        HOVER,
        [{ scale: 1.04 }],
        planOf([{ scale: 1.04 }]),
      );
      expect(await hover.handle.finished).toBe('finished');
      const played = claimsOf(element).play(
        EVENT,
        frames,
        linear,
        'release',
        from === undefined ? undefined : { from },
      );
      played.handle.pause();
      return { element, handle: played.handle };
    };
    const told = await started('first');
    told.handle.seek(0);
    expect(scaleOf(told.element)).toBeCloseTo(1.2, 3);
    told.handle.seek(500);
    expect(scaleOf(told.element)).toBeCloseTo(1.1, 3);
    const plain = await started();
    plain.handle.seek(0);
    expect(scaleOf(plain.element)).toBeCloseTo(1.04, 3);
  });

  it('an event told to start from the values shown does, over an idle property', () => {
    const opacityOf = (element: Element) =>
      parseFloat(getComputedStyle(element).opacity);
    const frames = [{ opacity: 1 }, { opacity: 0.6 }];
    const linear = planTiming(readKeyframes(frames), {
      contract: 'event',
      timing: { duration: 1000, easing: 'linear' },
      scale: 1,
    });
    const told = mount('opacity: 0.2');
    const toldPlay = claimsOf(told).play(EVENT, frames, linear, 'release', {
      from: 'current',
    });
    toldPlay.handle.pause();
    toldPlay.handle.seek(0);
    expect(opacityOf(told)).toBeCloseTo(0.2, 3);
    toldPlay.handle.seek(500);
    expect(opacityOf(told)).toBeCloseTo(0.4, 3);
    const plain = mount('opacity: 0.2');
    const plainPlay = claimsOf(plain).play(EVENT, frames, linear, 'release');
    plainPlay.handle.pause();
    plainPlay.handle.seek(0);
    expect(opacityOf(plain)).toBeCloseTo(1, 3);
  });

  it('in development, a component that animates a property a state shows is reported', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      const element = mount();
      const hover = claimsOf(element).hold(
        HOVER,
        [{ scale: 1.04 }],
        planOf([{ scale: 1.04 }]),
      );
      expect(await hover.handle.finished).toBe('finished');
      const component = animateStyle(
        element,
        { scale: 1.2 },
        { timing: { duration: 1000, easing: 'linear' } },
      );
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining(
          'scale is animated by two sources: animateStyle and hover',
        ),
        element,
      );
      component.cancel();
    } finally {
      warn.mockRestore();
    }
  });

  it('a kept frame, a return and a second call are not a second source', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      // A kept frame, then a second call of animateStyle that is cancelled at once.
      const first = mount();
      animateStyle(first, { scale: 1.2 }, { atOnce: true });
      animateStyle(
        first,
        { scale: 1 },
        { timing: { duration: 1000, easing: 'linear' } },
      ).cancel();
      // A play awaited to its end, which keeps its frame, then a hover held on it and released.
      const second = mount();
      expect(
        await animateStyle(
          second,
          { scale: 1.2 },
          { timing: { duration: 40, easing: 'linear' } },
        ).finished,
      ).toBe('finished');
      claimsOf(second)
        .hold(HOVER, [{ scale: 1.04 }], planOf([{ scale: 1.04 }]))
        .release();
      // A hover held, finished and released, then a call of animateStyle while its return runs.
      const third = mount();
      const hover = claimsOf(third).hold(
        HOVER,
        [{ scale: 1.04 }],
        planOf([{ scale: 1.04 }]),
      );
      expect(await hover.handle.finished).toBe('finished');
      hover.release();
      animateStyle(
        third,
        { scale: 1.2 },
        { timing: { duration: 1000, easing: 'linear' } },
      );
      expect(
        warn.mock.calls.some(([message]) =>
          String(message).includes('two sources'),
        ),
      ).toBe(false);
    } finally {
      warn.mockRestore();
    }
  });

  it('the report is made once for an element', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      const element = mount();
      const component = animateStyle(
        element,
        { scale: 1.2 },
        { timing: { duration: 1000, easing: 'linear' } },
      );
      claimsOf(element).hold(
        HOVER,
        [{ scale: 1.04 }],
        planOf([{ scale: 1.04 }]),
      );
      claimsOf(element).hold(
        HOVER,
        [{ scale: 1.03 }],
        planOf([{ scale: 1.03 }]),
      );
      expect(
        warn.mock.calls.filter(([message]) =>
          String(message).includes('two sources'),
        ),
      ).toHaveLength(1);
      component.cancel();
    } finally {
      warn.mockRestore();
    }
  });

  it('a single keyframe told to start from its first keyframe starts from the kept frame that a covered keeping play leaves under it', () => {
    const element = mount();
    const runningFrames = [{ opacity: 0 }, { opacity: 0.4 }];
    const running = claimsOf(element).play(
      EVENT,
      runningFrames,
      planTiming(readKeyframes(runningFrames), {
        contract: 'event',
        timing: { duration: 1000, easing: 'linear' },
        scale: 1,
      }),
      'keep',
    );
    running.handle.pause();
    running.handle.seek(500);
    const singleFrames = [{ opacity: 0.6 }];
    const single = claimsOf(element).play(
      EVENT,
      singleFrames,
      planTiming(readKeyframes(singleFrames), {
        contract: 'event',
        timing: { duration: 1000, easing: 'linear' },
        scale: 1,
      }),
      'keep',
      { from: 'first' },
    );
    single.handle.pause();
    single.handle.seek(0);
    // The covered play keeps its last keyframe under the new one (spec §5.1): 0.4, not the 0.2 shown nor the rest.
    expect(parseFloat(getComputedStyle(element).opacity)).toBeCloseTo(0.4, 3);
    single.handle.cancel();
    running.handle.cancel();
  });

  it('release writes nothing at the end', async () => {
    const element = mount();
    const frames = [{ scale: 1.1 }, { scale: 1 }];
    const played = claimsOf(element).play(
      EVENT,
      frames,
      eventPlanOf(frames),
      'release',
    );
    expect(await played.handle.finished).toBe('finished');
    expect(element.style.getPropertyValue('scale')).toBe('');
    expect(element.getAnimations()).toHaveLength(0);
    expect(scaleOf(element)).toBeCloseTo(1, 3);
    expect(claimsOf(element).claims()).toEqual([]);
  });

  it('keep leaves the last keyframe as a kept frame, which a hold covers and a release returns to', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const played = claims.play(
      EVENT,
      [{ x: 100 }],
      eventPlanOf([{ x: 100 }]),
      'keep',
    );
    expect(await played.handle.finished).toBe('finished');
    expect(translateXOf(element)).toBeCloseTo(100, 3);
    expect(element.style.getPropertyValue('translate')).toBe('');
    const kept = element.getAnimations();
    expect(kept).toHaveLength(1);
    expect(kept[0].playState).toBe('finished');
    expect(kept[0].replaceState).toBe('persisted');
    expect(claims.claims()).toEqual([
      { channel: 'x', level: CLAIM_LEVELS.kept, source: 'event', top: true },
    ]);

    const hover = claims.hold(HOVER, [{ x: 8 }], planOf([{ x: 8 }]));
    expect(await hover.handle.finished).toBe('finished');
    expect(translateXOf(element)).toBeCloseTo(8, 3);
    expect(element.getAnimations()).toHaveLength(1);

    const back = hover.release();
    const { samples, counts } = await readFrames(
      element,
      framesFor(back.duration),
      () => translateXOf(element),
    );
    expect(Math.max(...counts)).toBeLessThanOrEqual(1);
    expect(
      samples.some((sample) => sample.value > 8.5 && sample.value < 99.5),
    ).toBe(true);
    expect(await back.finished).toBe('finished');
    expect(translateXOf(element)).toBeCloseTo(100, 3);
    expect(element.getAnimations()).toHaveLength(1);
    expect(element.style.getPropertyValue('translate')).toBe('');
  });

  it('a null value keeps nothing', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const kept = claims.play(
      EVENT,
      [{ x: 50 }],
      eventPlanOf([{ x: 50 }]),
      'keep',
    );
    expect(await kept.handle.finished).toBe('finished');
    const frames = [{ x: 100 }, { x: null }];
    const played = claims.play(EVENT, frames, eventPlanOf(frames), 'keep');
    expect(await played.handle.finished).toBe('finished');
    expect(translateXOf(element)).toBeCloseTo(0, 3);
    expect(element.getAnimations()).toHaveLength(0);
    expect(claims.claims()).toEqual([]);
  });

  it('a kept frame survives a release and is replaced by a new keep', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const kept = claims.play(
      EVENT,
      [{ x: 100 }],
      eventPlanOf([{ x: 100 }]),
      'keep',
    );
    expect(await kept.handle.finished).toBe('finished');

    const released = claims.play(
      EVENT,
      [{ x: 20 }],
      eventPlanOf([{ x: 20 }]),
      'release',
    );
    expect(await released.handle.finished).toBe('finished');
    expect(translateXOf(element)).toBeCloseTo(100, 3);
    expect(element.getAnimations()).toHaveLength(1);

    const replaced = claims.play(
      EVENT,
      [{ x: 20 }],
      eventPlanOf([{ x: 20 }]),
      'keep',
    );
    expect(await replaced.handle.finished).toBe('finished');
    expect(translateXOf(element)).toBeCloseTo(20, 3);
    expect(element.getAnimations()).toHaveLength(1);
    expect(claims.claims()).toEqual([
      { channel: 'x', level: CLAIM_LEVELS.kept, source: 'event', top: true },
    ]);
  });

  it("hold keeps the exit's last keyframe at level 9", async () => {
    const element = mount();
    const claims = claimsOf(element);
    const frames = [{ opacity: 0.2 }];
    const exit = claims.play(PRESENCE, frames, eventPlanOf(frames), 'hold');
    expect(await exit.handle.finished).toBe('finished');
    const { samples } = await readFrames(element, 20, () =>
      parseFloat(getComputedStyle(element).opacity),
    );
    for (const sample of samples) expect(sample.value).toBeCloseTo(0.2, 3);
    expect(element.style.getPropertyValue('opacity')).toBe('');
    expect(element.getAnimations()).toHaveLength(1);
    expect(element.getAnimations()[0].replaceState).toBe('persisted');
    expect(claims.claims()).toEqual([
      {
        channel: 'opacity',
        level: CLAIM_LEVELS.presence,
        source: 'presence',
        top: true,
      },
    ]);
  });

  it('an exit cancels a manual play under it and keeps its frame as data', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const manual = claims.play(
      EVENT,
      [{ scale: 0.5 }],
      eventPlanOf([{ scale: 0.5 }], 4),
      'keep',
    );
    manual.handle.pause();
    manual.handle.seek(manual.handle.duration * 0.4);
    const frames = [{ scale: 0.9 }];
    const exit = claims.play(PRESENCE, frames, eventPlanOf(frames), 'hold');
    expect(await manual.handle.finished).toBe('cancelled');
    expect(
      claims
        .claims()
        .filter((view) => view.level === CLAIM_LEVELS.kept)
        .map((view) => view.channel),
    ).toEqual(['scaleX', 'scaleY']);

    expect(await exit.handle.finished).toBe('finished');
    const { samples, counts } = await readFrames(element, 20, () =>
      scaleOf(element),
    );
    for (const sample of samples) expect(sample.value).toBeCloseTo(0.9, 3);
    expect(Math.max(...counts)).toBeLessThanOrEqual(1);
    expect(element.style.getPropertyValue('scale')).toBe('');
  });

  it('the later started event wins at level 8', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const first = claims.play(
      EVENT,
      [{ x: 100 }],
      eventPlanOf([{ x: 100 }], 4),
      'release',
    );
    first.handle.pause();
    first.handle.seek(first.handle.duration * 0.4);
    const frames = [{ x: 30 }];
    const second = claims.play(EVENT, frames, eventPlanOf(frames), 'keep');
    expect(await first.handle.finished).toBe('cancelled');
    expect(claims.claims()).toEqual([
      { channel: 'x', level: CLAIM_LEVELS.event, source: 'event', top: true },
    ]);
    expect(await second.handle.finished).toBe('finished');
    expect(translateXOf(element)).toBeCloseTo(30, 3);
    expect(claims.claims()).toEqual([
      { channel: 'x', level: CLAIM_LEVELS.kept, source: 'event', top: true },
    ]);
  });

  it('a play starts from its first keyframe when nothing shows its channel', async () => {
    const element = mount();
    const frames = [{ x: -40 }, { x: 100 }];
    const played = claimsOf(element).play(
      EVENT,
      frames,
      eventPlanOf(frames),
      'keep',
    );
    played.handle.pause();
    played.handle.seek(0);
    expect(translateXOf(element)).toBeCloseTo(-40, 3);
    played.handle.play();
    expect(await played.handle.finished).toBe('finished');
    expect(translateXOf(element)).toBeCloseTo(100, 3);
  });
  it('a play that interrupts a channel starts from the value shown', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const hover = claims.hold(HOVER, [{ x: 50 }], planOf([{ x: 50 }]));
    expect(await hover.handle.finished).toBe('finished');
    const frames = [{ x: -40 }, { x: 100 }];
    const played = claims.play(EVENT, frames, eventPlanOf(frames), 'keep');
    played.handle.pause();
    played.handle.seek(0);
    expect(translateXOf(element)).toBeCloseTo(50, 3);
    played.handle.play();
    expect(await played.handle.finished).toBe('finished');
    // The hover still holds above the kept frame, so its value shows until it is released.
    expect(translateXOf(element)).toBeCloseTo(50, 3);
    expect(await hover.release().finished).toBe('finished');
    expect(translateXOf(element)).toBeCloseTo(100, 3);
  });
  it('a release shows what is under it at once', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const hover = claims.hold(
      HOVER,
      [{ scale: 1.04 }],
      planOf([{ scale: 1.04 }]),
    );
    expect(await hover.handle.finished).toBe('finished');
    const frames = [{ scale: 0.9 }];
    const played = claims.play(EVENT, frames, eventPlanOf(frames), 'release');
    expect(await played.handle.finished).toBe('finished');
    const { samples, counts } = await readFrames(element, 3);
    for (const sample of samples) expect(sample.value).toBeCloseTo(1.04, 3);
    expect(counts.every((count) => count === 1)).toBe(true);
    expect(element.style.getPropertyValue('scale')).toBe('');
    expect(topSourcesOf(claims)).toEqual(['hover', 'hover']);
  });

  it('cancel leaves an event nothing, and a cancelled keep keeps nothing', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const hover = claims.hold(HOVER, [{ x: 8 }], planOf([{ x: 8 }]));
    expect(await hover.handle.finished).toBe('finished');
    const frames = [{ x: 60 }];
    const played = claims.play(EVENT, frames, eventPlanOf(frames, 4), 'keep');
    played.handle.pause();
    played.handle.seek(played.handle.duration * 0.4);
    played.handle.cancel();
    expect(await played.handle.finished).toBe('cancelled');
    expect(translateXOf(element)).toBeCloseTo(8, 3);
    expect(element.getAnimations()).toHaveLength(1);
    expect(
      claims.claims().every((view) => view.level === CLAIM_LEVELS.hover),
    ).toBe(true);
  });

  it('an exit gives back a channel its last keyframe does not write', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const frames: StyleKeyframe[] = [{ x: 40 }, { opacity: 0.5 }];
    const exit = claims.play(PRESENCE, frames, eventPlanOf(frames), 'hold');
    expect(await exit.handle.finished).toBe('finished');
    expect(translateXOf(element)).toBeCloseTo(0, 3);
    expect(element.getAnimations()).toHaveLength(1);
    expect(claims.claims()).toEqual([
      {
        channel: 'opacity',
        level: CLAIM_LEVELS.presence,
        source: 'presence',
        top: true,
      },
    ]);
  });

  it('a kept frame holds only what its last keyframe names: a hover over the other axis releases to both', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const first = [{ y: 20 }];
    expect(
      await claims.play(EVENT, first, eventPlanOf(first), 'keep').handle
        .finished,
    ).toBe('finished');
    const hover = claims.hold(HOVER, [{ y: 30 }], planOf([{ y: 30 }]));
    expect(await hover.handle.finished).toBe('finished');
    expect(translateYOf(element)).toBeCloseTo(30, 3);

    const second = [{ x: 100 }];
    expect(
      await claims.play(EVENT, second, eventPlanOf(second), 'keep').handle
        .finished,
    ).toBe('finished');
    expect(await hover.release().finished).toBe('finished');
    expect(translateXOf(element)).toBeCloseTo(100, 3);
    expect(translateYOf(element)).toBeCloseTo(20, 3);
    expect(element.getAnimations()).toHaveLength(1);
  });

  it('a play that a release interrupts keeps its keep as data, and the release gives the channel back to it', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const frames = [{ x: 100 }];
    const kept = claims.play(EVENT, frames, eventPlanOf(frames, 4), 'keep');
    kept.handle.pause();
    kept.handle.seek(kept.handle.duration * 0.4);
    const other = [{ x: 20 }];
    const released = claims.play(EVENT, other, eventPlanOf(other), 'release');
    expect(await kept.handle.finished).toBe('cancelled');
    expect(await released.handle.finished).toBe('finished');
    const { samples, counts } = await readFrames(element, 10, () =>
      translateXOf(element),
    );
    for (const sample of samples) expect(sample.value).toBeCloseTo(100, 3);
    expect(Math.max(...counts)).toBeLessThanOrEqual(1);
    expect(claims.claims()).toEqual([
      { channel: 'x', level: CLAIM_LEVELS.kept, source: 'event', top: true },
    ]);
  });

  it('a partial cover does not settle a play: the property it still plays runs to its end, and the covered keep is data', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const plan: TimingPlan = {
      groups: [
        {
          channels: new Set(['opacity']),
          timing: { duration: 600, easing: 'linear' },
        },
        {
          channels: new Set(['x']),
          timing: { duration: 600, easing: 'linear' },
        },
      ],
      delay: 0,
      scale: 1,
    };
    const frames = [{ opacity: 0.5, x: 40 }];
    const played = claims.play(EVENT, frames, plan, 'keep');
    let settled = false;
    void played.handle.finished.then(() => {
      settled = true;
    });
    const exitFrames = [{ x: 0 }];
    const exit = claims.play(
      PRESENCE,
      exitFrames,
      eventPlanOf(exitFrames),
      'hold',
    );
    await sampleFrames(() => 0, 3);
    expect(settled).toBe(false);
    expect(await played.handle.finished).toBe('finished');
    expect(parseFloat(getComputedStyle(element).opacity)).toBeCloseTo(0.5, 3);
    expect(translateXOf(element)).toBeCloseTo(0, 3);

    // The covered keep was data: when the exit lets go, the channel shows the value it kept.
    exit.handle.cancel();
    expect(translateXOf(element)).toBeCloseTo(40, 3);
    expect(await exit.handle.finished).toBe('finished');
  });

  it('an exit over a kept frame keeps the kept value at every frame, with no jump', async () => {
    const element = mount();
    const twin = mount();
    const kept = [{ x: 100 }];
    for (const target of [element, twin])
      await claimsOf(target).play(EVENT, kept, eventPlanOf(kept), 'keep').handle
        .finished;
    const frames = [{ opacity: 0 }];
    const exit = claimsOf(element).play(
      PRESENCE,
      frames,
      eventPlanOf(frames),
      'hold',
    );
    const { samples, reference } = await readXWithTwin(
      element,
      twin,
      framesFor(exit.handle.duration),
    );
    expectNoJump(samples, 'px', reference);
    expect(await exit.handle.finished).toBe('finished');
    expect(translateXOf(element)).toBeCloseTo(100, 3);
  });

  it('an exit whose earlier keyframe names a channel its last keyframe leaves out ends on the frame under it, with no jump', async () => {
    const element = mount();
    const twin = mount();
    const kept = [{ x: 100 }];
    for (const target of [element, twin])
      await claimsOf(target).play(EVENT, kept, eventPlanOf(kept), 'keep').handle
        .finished;
    const frames: StyleKeyframe[] = [{ x: 100 }, { opacity: 0 }];
    const exit = claimsOf(element).play(
      PRESENCE,
      frames,
      eventPlanOf(frames),
      'hold',
    );
    const { samples, reference } = await readXWithTwin(
      element,
      twin,
      framesFor(exit.handle.duration),
    );
    expectNoJump(samples, 'px', reference);
    expect(await exit.handle.finished).toBe('finished');
    expect(translateXOf(element)).toBeCloseTo(100, 3);
  });

  it('a state on border-radius released half-way returns from the radius shown, with no jump', () => {
    const element = mount();
    const claims = claimsOf(element);
    const frames = [{ borderRadius: '40px' }];
    const hover = claims.hold(HOVER, frames, planOf(frames));
    hover.handle.pause();
    hover.handle.seek(hover.handle.duration * 0.5);
    const shown = parseFloat(getComputedStyle(element).borderRadius);
    expect(shown).toBeGreaterThan(0);
    hover.release();
    // The return starts on the value the transition showed: one that read what is under would start at 0.
    expect(parseFloat(getComputedStyle(element).borderRadius)).toBeCloseTo(
      shown,
      3,
    );
  });

  it('a claim that starts on a shape with no length measures it again when it is released: a zero length is not kept', () => {
    const namespace = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(namespace, 'svg');
    const path = document.createElementNS(namespace, 'path');
    path.setAttribute('d', 'M 10 10');
    svg.append(path);
    document.body.append(svg);
    mounted.push(svg);
    const frames = [{ draw: 0.5 }];
    const hover = claimsOf(path).hold(HOVER, frames, planOf(frames));
    path.setAttribute('d', 'M 10 10 L 290 10');
    hover.release();
    expect(parseFloat(getComputedStyle(path).strokeDasharray)).toBeCloseTo(
      280,
      3,
    );
  });

  it('a property the first keyframe leaves out starts from the value shown, under a hold', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const hover = claims.hold(
      HOVER,
      [{ opacity: 0.5 }],
      planOf([{ opacity: 0.5 }]),
    );
    expect(await hover.handle.finished).toBe('finished');
    const frames: StyleKeyframe[] = [{ x: 50 }, { x: 80, opacity: 0 }];
    const played = claims.play(EVENT, frames, eventPlanOf(frames), 'keep');
    played.handle.pause();
    played.handle.seek(0);
    expect(parseFloat(getComputedStyle(element).opacity)).toBeCloseTo(0.5, 3);
    played.handle.play();
    expect(await played.handle.finished).toBe('finished');
    // The hover is still on top of the kept opacity, which shows once the hover is released.
    expect(parseFloat(getComputedStyle(element).opacity)).toBeCloseTo(0.5, 3);
    expect(await hover.release().finished).toBe('finished');
    expect(parseFloat(getComputedStyle(element).opacity)).toBeCloseTo(0, 3);
  });

  it("forget cancels the claims of an owner and removes its kept frames, and leaves the other owner's", async () => {
    const element = mount();
    const claims = claimsOf(element);
    const ownerY = {};
    const ownerX = {};
    const y = [{ y: 20 }];
    await claims.play({ ...EVENT, owner: ownerY }, y, eventPlanOf(y), 'keep')
      .handle.finished;
    const x = [{ x: 100 }];
    await claims.play({ ...EVENT, owner: ownerX }, x, eventPlanOf(x), 'keep')
      .handle.finished;
    expect(translateXOf(element)).toBeCloseTo(100, 3);

    claims.forget(ownerX);
    expect(translateXOf(element)).toBeCloseTo(0, 3);
    expect(translateYOf(element)).toBeCloseTo(20, 3);
    expect(claims.claims()).toEqual([
      {
        channel: 'y',
        level: CLAIM_LEVELS.kept,
        source: 'event',
        top: true,
        owner: ownerY,
      },
    ]);
  });

  it('a later keep on a channel by another owner takes that kept frame over', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const ownerA = {};
    const ownerB = {};
    const first = [{ x: 100 }];
    await claims.play(
      { ...EVENT, owner: ownerA },
      first,
      eventPlanOf(first),
      'keep',
    ).handle.finished;
    const second = [{ x: 20 }];
    await claims.play(
      { ...EVENT, owner: ownerB },
      second,
      eventPlanOf(second),
      'keep',
    ).handle.finished;
    expect(translateXOf(element)).toBeCloseTo(20, 3);

    claims.forget(ownerA);
    expect(translateXOf(element)).toBeCloseTo(20, 3);
    claims.forget(ownerB);
    expect(translateXOf(element)).toBeCloseTo(0, 3);
    expect(claims.claims()).toEqual([]);
  });

  it("a null in the last keyframe of a keep removes that channel's kept frame at its end, and leaves the others", async () => {
    const element = mount();
    const claims = claimsOf(element);
    const kept = [{ y: 20 }];
    await claims.play(EVENT, kept, eventPlanOf(kept), 'keep').handle.finished;
    const frames = [{ x: 100 }, { x: null }];
    const played = claims.play(EVENT, frames, eventPlanOf(frames), 'keep');
    expect(await played.handle.finished).toBe('finished');
    expect(translateXOf(element)).toBeCloseTo(0, 3);
    expect(translateYOf(element)).toBeCloseTo(20, 3);
    expect(claims.claims()).toEqual([
      { channel: 'y', level: CLAIM_LEVELS.kept, source: 'event', top: true },
    ]);
  });

  it('a play whose only mention of a channel is null removes its kept frame at once, with no transition', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const kept = [{ x: 100 }];
    await claims.play(EVENT, kept, eventPlanOf(kept), 'keep').handle.finished;
    const cleared = [{ x: null }];
    const played = claims.play(EVENT, cleared, eventPlanOf(cleared), 'keep');
    expect(translateXOf(element)).toBeCloseTo(0, 3);
    expect(element.getAnimations()).toHaveLength(0);
    expect(claims.claims()).toEqual([]);
    expect(await played.handle.finished).toBe('finished');
  });

  it('forget rebuilds the hold above the kept frame it removes', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const hover = claims.hold(HOVER, [{ x: 30 }], planOf([{ x: 30 }]));
    expect(await hover.handle.finished).toBe('finished');
    const owner = {};
    const kept = [{ y: 20 }];
    await claims.play({ ...EVENT, owner }, kept, eventPlanOf(kept), 'keep')
      .handle.finished;
    expect(translateXOf(element)).toBeCloseTo(30, 3);
    expect(translateYOf(element)).toBeCloseTo(20, 3);

    claims.forget(owner);
    expect(translateXOf(element)).toBeCloseTo(30, 3);
    expect(translateYOf(element)).toBeCloseTo(0, 3);
    expect(element.getAnimations()).toHaveLength(1);
    expect(topSourcesOf(claims)).toEqual(['hover']);
  });

  it('removing a kept frame reads its axis again: the hold above keeps what is under it at once, with no transition', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const ownerA = {};
    const a = [{ y: 20 }];
    await claims.play({ ...EVENT, owner: ownerA }, a, eventPlanOf(a), 'keep')
      .handle.finished;
    const b = [{ x: 100 }];
    await claims.play(EVENT, b, eventPlanOf(b), 'keep').handle.finished;
    expect(translateXOf(element)).toBeCloseTo(100, 3);
    expect(translateYOf(element)).toBeCloseTo(20, 3);

    claims.forget(ownerA);
    expect(translateXOf(element)).toBeCloseTo(100, 3);
    expect(translateYOf(element)).toBeCloseTo(0, 3);
    expect(element.getAnimations()).toHaveLength(1);
    expect(element.style.translate).toBe('');
  });

  it('a null that removes a kept frame rebuilds the hold above it the same way', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const a = [{ y: 20 }];
    await claims.play(EVENT, a, eventPlanOf(a), 'keep').handle.finished;
    const b = [{ x: 100 }];
    await claims.play(EVENT, b, eventPlanOf(b), 'keep').handle.finished;
    expect(translateYOf(element)).toBeCloseTo(20, 3);

    const cleared = [{ y: null }];
    const played = claims.play(EVENT, cleared, eventPlanOf(cleared), 'keep');
    expect(await played.handle.finished).toBe('finished');
    expect(translateXOf(element)).toBeCloseTo(100, 3);
    expect(translateYOf(element)).toBeCloseTo(0, 3);
    expect(element.getAnimations()).toHaveLength(1);
    expect(element.style.translate).toBe('');
  });

  it('a hover over both kept frames returns to what is under it, once the removed axis is read again', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const ownerA = {};
    const a = [{ y: 20 }];
    await claims.play({ ...EVENT, owner: ownerA }, a, eventPlanOf(a), 'keep')
      .handle.finished;
    const b = [{ x: 100 }];
    await claims.play(EVENT, b, eventPlanOf(b), 'keep').handle.finished;
    const hover = claims.hold(HOVER, [{ x: 30 }], planOf([{ x: 30 }]));
    expect(await hover.handle.finished).toBe('finished');
    expect(translateYOf(element)).toBeCloseTo(20, 3);

    claims.forget(ownerA);
    expect(translateXOf(element)).toBeCloseTo(30, 3);
    expect(translateYOf(element)).toBeCloseTo(0, 3);

    expect(await hover.release().finished).toBe('finished');
    expect(translateXOf(element)).toBeCloseTo(100, 3);
    expect(translateYOf(element)).toBeCloseTo(0, 3);
  });

  it('a transition that runs while its kept frame is removed finishes, and its hold reads the axis again', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const ownerA = {};
    const a = [{ y: 20 }];
    await claims.play({ ...EVENT, owner: ownerA }, a, eventPlanOf(a), 'keep')
      .handle.finished;
    const hover = claims.hold(HOVER, [{ x: 30 }], planOf([{ x: 30 }]));

    claims.forget(ownerA);
    expect(await hover.handle.finished).toBe('finished');
    expect(translateXOf(element)).toBeCloseTo(30, 3);
    expect(translateYOf(element)).toBeCloseTo(0, 3);
    expect(element.getAnimations()).toHaveLength(1);
  });

  it('an event playing over a kept frame that is removed reads the axis again at its end, and keeps its own value', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const ownerA = {};
    const a = [{ y: 20 }];
    await claims.play({ ...EVENT, owner: ownerA }, a, eventPlanOf(a), 'keep')
      .handle.finished;
    const b = [{ x: 100 }];
    const playing = claims.play(EVENT, b, eventPlanOf(b), 'keep');

    claims.forget(ownerA);
    expect(await playing.handle.finished).toBe('finished');
    expect(translateXOf(element)).toBeCloseTo(100, 3);
    expect(translateYOf(element)).toBeCloseTo(0, 3);
    expect(element.getAnimations()).toHaveLength(1);
  });

  it('a hold at once over a stale transition reads the axis first, and holds what is under it in the same task', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const ownerA = {};
    const a = [{ y: 20 }];
    await claims.play({ ...EVENT, owner: ownerA }, a, eventPlanOf(a), 'keep')
      .handle.finished;
    const hover = claims.hold(HOVER, [{ x: 30 }], planOf([{ x: 30 }]));

    claims.forget(ownerA);
    const press = claims.hold(PRESS, [{ x: 50 }], planOf([{ x: 50 }]), {
      atOnce: ['x'],
    });
    expect(translateXOf(element)).toBeCloseTo(50, 3);
    expect(translateYOf(element)).toBeCloseTo(0, 3);
    expect(element.getAnimations()).toHaveLength(1);
    expect(await hover.handle.finished).toBe('cancelled');
    expect(await press.handle.finished).toBe('finished');
  });

  it('removing a kept frame under an author transition on every property replays nothing', async () => {
    rule('.claims-author-transition { transition: all 400ms linear; }');
    const element = mount('', 'claims-author-transition');
    const claims = claimsOf(element);
    const ownerA = {};
    const a = [{ y: 20 }];
    await claims.play({ ...EVENT, owner: ownerA }, a, eventPlanOf(a), 'keep')
      .handle.finished;
    const b = [{ x: 100 }];
    await claims.play(EVENT, b, eventPlanOf(b), 'keep').handle.finished;
    expect(translateYOf(element)).toBeCloseTo(20, 3);

    claims.forget(ownerA);
    const samples = await sampleFrames(() => translateYOf(element), 20);
    for (const sample of samples) expect(sample.value).toBeCloseTo(0, 3);
    expect(translateXOf(element)).toBeCloseTo(100, 3);
  });

  it('a driver is sought by its progress, with nothing inline, and stops with its claim', () => {
    const element = mount();
    const claims = claimsOf(element);
    const driver = claims.drive(SCROLL, [{ x: 0 }, { x: 100 }], null);
    driver.seek(0.5);
    expect(translateXOf(element)).toBeCloseTo(50, 0);
    driver.seek(0.25);
    expect(translateXOf(element)).toBeCloseTo(25, 0);
    expect(element.style.getPropertyValue('translate')).toBe('');
    const animations = element.getAnimations();
    expect(animations).toHaveLength(1);
    expect(animations[0].playState).toBe('paused');

    driver.stop();
    expect(element.getAnimations()).toHaveLength(0);
    driver.seek(0.5);
    expect(element.getAnimations()).toHaveLength(0);
  });

  it.runIf(HAS_SCROLL_TIMELINE)(
    'a driver on a scroll timeline moves with the scroll of its container',
    async () => {
      const scroller = document.createElement('div');
      scroller.setAttribute(
        'style',
        'position: fixed; top: 0; left: 0; width: 300px; height: 100px; overflow: auto;',
      );
      const element = document.createElement('div');
      element.setAttribute('style', 'width: 200px; height: 120px;');
      const spacer = document.createElement('div');
      spacer.setAttribute('style', 'height: 1000px;');
      scroller.append(element, spacer);
      document.body.append(scroller);
      mounted.push(scroller, element);

      const timeline = new ScrollTimelineOf.ScrollTimeline({
        source: scroller,
        axis: 'block',
      });
      const driver = claimsOf(element).drive(
        SCROLL,
        [{ y: 0 }, { y: 100 }],
        timeline,
      );
      expect(element.getAnimations()[0].timeline).toBe(timeline);

      const max = scroller.scrollHeight - scroller.clientHeight;
      scroller.scrollTop = max / 2;
      await sampleFrames(() => 0, 2);
      expect(translateYOf(element)).toBeCloseTo(50, 0);
      scroller.scrollTop = max;
      await sampleFrames(() => 0, 2);
      expect(translateYOf(element)).toBeCloseTo(100, 0);

      driver.stop();
      expect(element.getAnimations()).toHaveLength(0);
    },
  );

  it.runIf(HAS_SCROLL_TIMELINE)(
    'a driver on a timeline plays over the range it is given, as its animation range',
    async () => {
      const scroller = document.createElement('div');
      scroller.setAttribute(
        'style',
        'position: fixed; top: 0; left: 0; width: 300px; height: 100px; overflow: auto;',
      );
      const element = document.createElement('div');
      element.setAttribute('style', 'width: 200px; height: 120px;');
      const spacer = document.createElement('div');
      spacer.setAttribute('style', 'height: 1000px;');
      scroller.append(element, spacer);
      document.body.append(scroller);
      mounted.push(scroller, element);

      const timeline = new ScrollTimelineOf.ScrollTimeline({
        source: scroller,
        axis: 'block',
      });
      const driver = claimsOf(element).drive(
        SCROLL,
        [{ y: 0 }, { y: 100 }],
        timeline,
        ['0%', '50%'],
      );

      // Half the scroll is the end of the range: the driver is at its last keyframe there, not at its middle.
      const max = scroller.scrollHeight - scroller.clientHeight;
      scroller.scrollTop = max / 2;
      await sampleFrames(() => 0, 2);
      expect(translateYOf(element)).toBeCloseTo(100, 0);

      driver.stop();
      expect(element.getAnimations()).toHaveLength(0);
    },
  );

  it('a hold above a driver is created again, in the same task, when a driver animation is created under it', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const first = claims.drive(SCROLL, [{ scale: 1 }, { scale: 2 }], null);
    first.seek(0.5);
    const held = claims.hold(
      HOVER,
      [{ scale: 1.04 }],
      planOf([{ scale: 1.04 }]),
    );
    expect(await held.handle.finished).toBe('finished');
    expect(scaleOf(element)).toBeCloseTo(1.04, 3);

    const second = claims.drive(SCROLL, [{ scale: 1 }, { scale: 3 }], null);
    expect(scaleOf(element)).toBeCloseTo(1.04, 3);
    second.seek(0.5);
    const { samples } = await readFrames(element, 20);
    for (const sample of samples) expect(sample.value).toBeCloseTo(1.04, 3);
    expect(
      element
        .getAnimations()
        .filter((animation) => animation.replaceState === 'persisted'),
    ).toHaveLength(1);

    second.stop();
    first.stop();
    await held.release().finished;
    expect(element.getAnimations()).toHaveLength(0);
  });

  it('a driver that stops shows the kept frame under it at once', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const kept = [{ x: 100 }];
    await claims.play(EVENT, kept, eventPlanOf(kept), 'keep').handle.finished;
    const driver = claims.drive(SCROLL, [{ x: 0 }, { x: 40 }], null);
    driver.seek(0.5);
    expect(translateXOf(element)).toBeCloseTo(20, 0);

    driver.stop();
    expect(translateXOf(element)).toBeCloseTo(100, 3);
    const { samples } = await readFrames(element, 10, () =>
      translateXOf(element),
    );
    for (const sample of samples) expect(sample.value).toBeCloseTo(100, 3);
    const animations = element.getAnimations();
    expect(animations).toHaveLength(1);
    expect(animations[0].replaceState).toBe('persisted');
    expect(element.style.getPropertyValue('translate')).toBe('');
  });

  it('a hand-back to a driver ends on its live value, and the driver goes on', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const driver = claims.drive(SCROLL, [{ y: 0 }, { y: 40 }], null);
    driver.seek(0.5);
    const hover = claims.hold(HOVER, [{ y: -10 }], planOf([{ y: -10 }]));
    expect(await hover.handle.finished).toBe('finished');
    expect(translateYOf(element)).toBeCloseTo(-10, 3);

    expect(await hover.release().finished).toBe('finished');
    expect(translateYOf(element)).toBeCloseTo(20, 0);
    expect(element.getAnimations()).toHaveLength(1);
    driver.seek(0.75);
    expect(translateYOf(element)).toBeCloseTo(30, 0);

    driver.stop();
    expect(element.getAnimations()).toHaveLength(0);
  });

  it('a driver with a period of 1000 ms shows 90 degrees at 250 ms, by the oracle', () => {
    const element = mount();
    const frames = [{ rotate: 0 }, { rotate: 360 }];
    claimsOf(element).drive(LOOPING, frames, null, undefined, periodOf(frames));
    // The linear easing is the straight line of the cubic-bezier points 1/3, 1/3, 2/3, 2/3: its progress is the time.
    const linear = curveOracle(
      { duration: 1000, points: [1 / 3, 1 / 3, 2 / 3, 2 / 3] },
      { from: 0, to: 360 },
    );
    // The period repeats: the second one shows the angles of the first, at the same instants.
    expectFollows(
      element,
      'rotate',
      (ms) => linear(ms % 1000),
      [250, 500, 750, 1250, 2250],
      0.01,
    );
  });

  it('pause stops a driver over a period where it is, and resume goes on from there', async () => {
    const element = mount();
    const frames = [{ rotate: 0 }, { rotate: 360 }];
    const driver = claimsOf(element).drive(
      LOOPING,
      frames,
      null,
      undefined,
      periodOf(frames),
    );
    const animation = animationOf(element, 'rotate');
    animation.currentTime = 250;
    driver.pause();
    expect(animation.playState).toBe('paused');
    const { samples } = await readFrames(element, 4, () => rotationOf(element));
    for (const sample of samples) expect(sample.value).toBeCloseTo(90, 3);

    driver.resume();
    expect(animation.playState).toBe('running');
    const later = await sampleFrames(() => rotationOf(element), 3);
    expect(later[later.length - 1].value).toBeGreaterThan(90);
    driver.stop();
  });

  it('a hold above a periodic driver covers it, and its release returns to the live value with no jump', async () => {
    const element = mount();
    const twin = mount();
    const frames = [{ x: 0 }, { x: 100 }];
    const claims = claimsOf(element);
    const driver = claims.drive(
      LOOPING,
      frames,
      null,
      undefined,
      periodOf(frames),
    );
    const twinDriver = claimsOf(twin).drive(
      LOOPING,
      frames,
      null,
      undefined,
      periodOf(frames),
    );
    // The driver runs on its own: the twin moves, where a driver sought by its progress would not.
    const moving = await sampleFrames(() => translateXOf(twin), 5);
    expect(moving[4].value).not.toBeCloseTo(moving[0].value, 1);

    const hover = claims.hold(HOVER, [{ x: 40 }], planOf([{ x: 40 }]));
    expect(await hover.handle.finished).toBe('finished');
    expect(translateXOf(element)).toBeCloseTo(40, 3);

    // The return held at its end shows the live value of the driver: the twin, which runs in step, shows it in the same frame.
    const back = hover.release();
    back.seek(back.duration);
    back.pause();
    expect(translateXOf(element)).toBeCloseTo(translateXOf(twin), 3);

    back.play();
    expect(await back.finished).toBe('finished');
    const { samples, reference } = await readXWithTwin(element, twin, 10);
    expectNoJump(samples, 'px', reference);

    driver.stop();
    twinDriver.stop();
  });

  it('stop removes the animation of a driver over a period, and seek does nothing to it', () => {
    const element = mount();
    const frames = [{ rotate: 0 }, { rotate: 360 }];
    const driver = claimsOf(element).drive(
      LOOPING,
      frames,
      null,
      undefined,
      periodOf(frames),
    );
    const animation = animationOf(element, 'rotate');
    animation.pause();
    animation.currentTime = 250;
    driver.seek(0.8);
    expect(animation.currentTime).toBe(250);

    driver.stop();
    expect(element.getAnimations()).toHaveLength(0);
    driver.seek(0.5);
    expect(element.getAnimations()).toHaveLength(0);
  });

  it('pause and resume do nothing to a driver that is sought', () => {
    const element = mount();
    const driver = claimsOf(element).drive(
      SCROLL,
      [{ x: 0 }, { x: 100 }],
      null,
    );
    driver.seek(0.5);
    driver.resume();
    expect(element.getAnimations()[0].playState).toBe('paused');
    driver.pause();
    driver.seek(0.25);
    expect(translateXOf(element)).toBeCloseTo(25, 0);
    driver.stop();
  });

  it('a periodic driver keeps its phase when its property splits, and goes on in step with its twin after the merge', async () => {
    const element = mount();
    const twin = mount();
    const frames = [{ x: 0 }, { x: 100 }];
    const claims = claimsOf(element);
    const driver = claims.drive(
      LOOPING,
      frames,
      null,
      undefined,
      periodOf(frames),
    );
    const twinDriver = claimsOf(twin).drive(
      LOOPING,
      frames,
      null,
      undefined,
      periodOf(frames),
    );
    animationOf(element, 'translate').currentTime = 250;
    animationOf(twin, 'translate').currentTime = 250;
    const before = translateXOf(element);
    expect(before).toBeCloseTo(25, 0);

    // A hover on y splits the property: the driver is made again on x, in the same task and at the same phase.
    const hover = claims.hold(HOVER, [{ y: 10 }], planOf([{ y: 10 }]));
    expect(translateXOf(element)).toBeCloseTo(before, 3);
    expect(await hover.handle.finished).toBe('finished');

    // The merge, at the end of the return of the hover: the driver goes on in step with its twin.
    expect(await hover.release().finished).toBe('finished');
    const { samples, reference } = await readXWithTwin(element, twin, 10);
    expectNoJump(samples, 'px', reference, PHASE_TOLERANCE_PX);

    driver.stop();
    twinDriver.stop();
  });

  it('a paused periodic driver stays where it is through a split and through the merge that follows', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const frames = [{ x: 0 }, { x: 100 }];
    const driver = claims.drive(
      LOOPING,
      frames,
      null,
      undefined,
      periodOf(frames),
    );
    animationOf(element, 'translate').currentTime = 250;
    driver.pause();
    const paused = translateXOf(element);
    expect(paused).toBeCloseTo(25, 0);

    // A hover on y splits the property: the paused driver is made again on x, and is still paused.
    const hover = claims.hold(HOVER, [{ y: 10 }], planOf([{ y: 10 }]));
    expect(translateXOf(element)).toBeCloseTo(paused, 3);
    const during = await readFrames(element, 4, () => translateXOf(element));
    for (const sample of during.samples)
      expect(sample.value).toBeCloseTo(paused, 3);

    // The merge, at the end of the return of the hover, keeps it paused as well.
    expect(await hover.release().finished).toBe('finished');
    const after = await readFrames(element, 4, () => translateXOf(element));
    for (const sample of after.samples)
      expect(sample.value).toBeCloseTo(paused, 3);

    driver.stop();
    expect(element.getAnimations()).toHaveLength(0);
  });

  it('a periodic driver paused, split and resumed during the split, then merged, goes on in step with its twin', async () => {
    const element = mount();
    const twin = mount();
    const frames = [{ x: 0 }, { x: 100 }];
    const claims = claimsOf(element);
    const driver = claims.drive(
      LOOPING,
      frames,
      null,
      undefined,
      periodOf(frames),
    );
    const twinDriver = claimsOf(twin).drive(
      LOOPING,
      frames,
      null,
      undefined,
      periodOf(frames),
    );
    animationOf(element, 'translate').currentTime = 250;
    animationOf(twin, 'translate').currentTime = 250;
    driver.pause();
    twinDriver.pause();
    const paused = translateXOf(element);
    expect(paused).toBeCloseTo(25, 0);

    // A hover on y splits the property while the driver is paused; the driver is resumed inside the split, with its twin in the same task.
    const hover = claims.hold(HOVER, [{ y: 10 }], planOf([{ y: 10 }]));
    expect(translateXOf(element)).toBeCloseTo(paused, 3);
    driver.resume();
    twinDriver.resume();
    const during = await readXWithTwin(element, twin, 6);
    expectNoJump(during.samples, 'px', during.reference, PHASE_TOLERANCE_PX);

    // The merge, at the end of the return of the hover: the driver goes on in step with its twin.
    expect(await hover.release().finished).toBe('finished');
    const after = await readXWithTwin(element, twin, 10);
    expectNoJump(after.samples, 'px', after.reference, PHASE_TOLERANCE_PX);

    driver.stop();
    twinDriver.stop();
  });

  it('pause and resume after stop leave nothing on the element, for a driver over a period and a sought one', () => {
    const element = mount();
    const other = mount();
    const frames = [{ rotate: 0 }, { rotate: 360 }];
    const periodic = claimsOf(element).drive(
      LOOPING,
      frames,
      null,
      undefined,
      periodOf(frames),
    );
    const sought = claimsOf(other).drive(SCROLL, [{ x: 0 }, { x: 100 }], null);
    sought.seek(0.5);
    periodic.stop();
    sought.stop();
    periodic.pause();
    periodic.resume();
    sought.pause();
    sought.resume();
    expect(element.getAnimations()).toHaveLength(0);
    expect(other.getAnimations()).toHaveLength(0);
  });

  it('an external claim above a hold cancels nothing, and the hold shows again when the external ends', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const held = claims.hold(
      HOVER,
      [{ scale: 1.04 }],
      planOf([{ scale: 1.04 }]),
    );
    expect(await held.handle.finished).toBe('finished');
    const [hold] = element.getAnimations();
    expect(hold.replaceState).toBe('persisted');

    const legacy = element.animate([{ scale: 1 }, { scale: 2 }], {
      duration: 10000,
      fill: 'both',
    });
    const release = claimExternally(element, EMPHASIS, ['scale'], () => [
      legacy,
    ]);
    expect(element.getAnimations()).toContain(hold);
    expect(hold.replaceState).toBe('persisted');
    expect(
      claims.claims().find((view) => view.source === 'legacy:emphasize')?.top,
    ).toBe(true);

    legacy.cancel();
    const { samples } = await readFrames(element, 20);
    for (const sample of samples) expect(sample.value).toBeCloseTo(1.04, 3);
    expect(element.getAnimations()).toContain(hold);
    release();
  });

  it('a hold above a running legacy animation is created again, in the same task, when that animation is created again', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const first = element.animate([{ scale: 1 }, { scale: 2 }], {
      duration: 10000,
      fill: 'both',
    });
    const releaseFirst = claimExternally(element, LOOP, ['scale'], () => [
      first,
    ]);
    const held = claims.hold(
      HOVER,
      [{ scale: 1.04 }],
      planOf([{ scale: 1.04 }]),
    );
    expect(await held.handle.finished).toBe('finished');
    const before = await readFrames(element, 20);
    for (const sample of before.samples)
      expect(sample.value).toBeCloseTo(1.04, 3);

    first.cancel();
    releaseFirst();
    const second = element.animate([{ scale: 1 }, { scale: 3 }], {
      duration: 10000,
      fill: 'both',
    });
    const releaseSecond = claimExternally(element, LOOP, ['scale'], () => [
      second,
    ]);
    expect(scaleOf(element)).toBeCloseTo(1.04, 3);
    expect(
      element
        .getAnimations()
        .filter((animation) => animation.replaceState === 'persisted'),
    ).toHaveLength(1);
    const after = await readFrames(element, 20);
    for (const sample of after.samples)
      expect(sample.value).toBeCloseTo(1.04, 3);

    releaseSecond();
    second.cancel();
  });

  it('a legacy claim covers both axes of its property, and a covered state shows when the claim ends', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const release = claimExternally(element, EMPHASIS, ['translate']);
    const hover = claims.hold(HOVER, [{ x: 30 }], planOf([{ x: 30 }]));
    const covered = await readFrames(element, 10, () => translateXOf(element));
    expect(covered.counts.every((count) => count === 0)).toBe(true);
    for (const sample of covered.samples)
      expect(sample.value).toBeCloseTo(0, 3);
    expect(claims.claims().find((view) => view.source === 'hover')?.top).toBe(
      false,
    );

    release();
    const shown = await readFrames(element, framesFor(1000), () =>
      translateXOf(element),
    );
    expect(shown.samples[shown.samples.length - 1].value).toBeCloseTo(30, 3);
    expect(element.getAnimations()).toHaveLength(1);
    expect(element.getAnimations()[0].replaceState).toBe('persisted');
    await hover.release().finished;
  });

  it('settle finishes the transitions of the given channels, and leaves the others running', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const scale = claims.hold(
      HOVER,
      [{ scale: 1.04 }],
      planOf([{ scale: 1.04 }]),
    );
    const opacity = claims.hold(
      PRESS,
      [{ opacity: 0.5 }],
      planOf([{ opacity: 0.5 }]),
    );
    claims.settle(['scaleX', 'scaleY']);
    expect(scaleOf(element)).toBeCloseTo(1.04, 3);
    expect(
      element
        .getAnimations()
        .some((animation) => animation.playState === 'running'),
    ).toBe(true);

    expect(await scale.handle.finished).toBe('finished');
    expect(await opacity.handle.finished).toBe('finished');
    expect(
      element
        .getAnimations()
        .filter((animation) => animation.replaceState === 'persisted'),
    ).toHaveLength(2);
  });

  it('a hold cancelled from outside cancels its claim, and nothing is created again', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      const element = mount();
      const claims = claimsOf(element);
      const held = claims.hold(
        HOVER,
        [{ scale: 1.04 }],
        planOf([{ scale: 1.04 }]),
      );
      expect(await held.handle.finished).toBe('finished');
      const [hold] = element.getAnimations();
      hold.cancel();

      const { samples, counts } = await readFrames(element, 5);
      for (const sample of samples) expect(sample.value).toBeCloseTo(1, 3);
      expect(counts.every((count) => count === 0)).toBe(true);
      expect(
        claims.claims().filter((view) => view.source === 'hover'),
      ).toHaveLength(0);
      held.release();
      expect(element.getAnimations()).toHaveLength(0);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining(
          'an animation of hover was cancelled from outside the registry',
        ),
      );
    } finally {
      warn.mockRestore();
    }
  });

  it('a transition cancelled from outside cancels its claim, and is reported once per element', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      const element = mount();
      const claims = claimsOf(element);
      const held = claims.hold(
        HOVER,
        [{ scale: 1.04 }],
        planOf([{ scale: 1.04 }]),
      );
      const [transition] = element.getAnimations();
      expect(transition.playState).toBe('running');
      transition.cancel();
      expect(await held.handle.finished).toBe('cancelled');
      expect(claims.claims()).toHaveLength(0);
      await readFrames(element, 3);
      expect(element.getAnimations()).toHaveLength(0);
      held.release();

      const again = claims.hold(
        HOVER,
        [{ scale: 1.04 }],
        planOf([{ scale: 1.04 }]),
      );
      const [second] = element.getAnimations();
      second.cancel();
      expect(await again.handle.finished).toBe('cancelled');
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining('was cancelled from outside the registry'),
      );
    } finally {
      warn.mockRestore();
    }
  });

  it('a hand-back to a legacy inline value ends on that value, with its end keyframe left out', async () => {
    const element = mount('scale: 1.1;');
    const claims = claimsOf(element);
    const held = claims.hold(
      HOVER,
      [{ scale: 1.04 }],
      planOf([{ scale: 1.04 }]),
    );
    expect(await held.handle.finished).toBe('finished');
    expect(scaleOf(element)).toBeCloseTo(1.04, 3);

    expect(await held.release().finished).toBe('finished');
    expect(scaleOf(element)).toBeCloseTo(1.1, 3);
    expect(element.style.getPropertyValue('scale')).toBe('1.1');
    expect(element.getAnimations()).toHaveLength(0);
  });
  it('a hold released while an external claim covers it is cancelled, with no return, and leaves nothing', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const held = claims.hold(
      HOVER,
      [{ scale: 1.04 }],
      planOf([{ scale: 1.04 }]),
    );
    expect(await held.handle.finished).toBe('finished');
    const legacy = element.animate([{ scale: 1 }, { scale: 2 }], {
      duration: 10000,
      fill: 'both',
    });
    const release = claimExternally(element, EMPHASIS, ['scale'], () => [
      legacy,
    ]);

    held.release();
    expect(element.getAnimations()).toHaveLength(1);
    expect(element.getAnimations()[0]).toBe(legacy);
    expect(
      claims.claims().filter((view) => view.source === 'hover'),
    ).toHaveLength(0);

    legacy.cancel();
    release();
    const { samples } = await readFrames(element, 5);
    for (const sample of samples) expect(sample.value).toBeCloseTo(1, 3);
    expect(element.getAnimations()).toHaveLength(0);
  });

  it('a transition released under an external claim is cancelled too, and its claim ends cancelled', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const held = claims.hold(
      HOVER,
      [{ scale: 1.04 }],
      planOf([{ scale: 1.04 }]),
    );
    const [transition] = element.getAnimations();
    const legacy = element.animate([{ scale: 1 }, { scale: 2 }], {
      duration: 10000,
      fill: 'both',
    });
    const release = claimExternally(element, EMPHASIS, ['scale'], () => [
      legacy,
    ]);

    held.release();
    expect(transition.playState).toBe('idle');
    expect(element.getAnimations()).toHaveLength(1);
    expect(element.getAnimations()[0]).toBe(legacy);
    expect(await held.handle.finished).toBe('cancelled');

    legacy.cancel();
    release();
    await readFrames(element, 3);
    expect(element.getAnimations()).toHaveLength(0);
  });

  it('handle.cancel of a covered hold leaves nothing, with no return', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const held = claims.hold(
      HOVER,
      [{ scale: 1.04 }],
      planOf([{ scale: 1.04 }]),
    );
    expect(await held.handle.finished).toBe('finished');
    const legacy = element.animate([{ scale: 1 }, { scale: 2 }], {
      duration: 10000,
      fill: 'both',
    });
    const release = claimExternally(element, EMPHASIS, ['scale'], () => [
      legacy,
    ]);

    held.handle.cancel();
    expect(element.getAnimations()).toHaveLength(1);
    expect(element.getAnimations()[0]).toBe(legacy);
    expect(
      claims.claims().filter((view) => view.source === 'hover'),
    ).toHaveLength(0);

    legacy.cancel();
    release();
    const { samples } = await readFrames(element, 5);
    for (const sample of samples) expect(sample.value).toBeCloseTo(1, 3);
    expect(element.getAnimations()).toHaveLength(0);
  });

  it('forget of a covered owner cancels its hold, with no return', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const owner = {};
    const held = claims.hold(
      { ...HOVER, owner },
      [{ scale: 1.04 }],
      planOf([{ scale: 1.04 }]),
    );
    expect(await held.handle.finished).toBe('finished');
    const legacy = element.animate([{ scale: 1 }, { scale: 2 }], {
      duration: 10000,
      fill: 'both',
    });
    const release = claimExternally(element, EMPHASIS, ['scale'], () => [
      legacy,
    ]);

    claims.forget(owner);
    expect(element.getAnimations()).toHaveLength(1);
    expect(element.getAnimations()[0]).toBe(legacy);

    legacy.cancel();
    release();
    const { samples } = await readFrames(element, 5);
    for (const sample of samples) expect(sample.value).toBeCloseTo(1, 3);
    expect(element.getAnimations()).toHaveLength(0);
  });

  it('an event that ends with release holds a covered state shown before at once', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const held = claims.hold(
      HOVER,
      [{ scale: 1.04 }],
      planOf([{ scale: 1.04 }]),
    );
    expect(await held.handle.finished).toBe('finished');
    const frames = [{ scale: 1.5 }];
    const played = claims.play(EVENT, frames, eventPlanOf(frames), 'release');
    expect(await played.handle.finished).toBe('finished');

    expect(scaleOf(element)).toBeCloseTo(1.04, 3);
    expect(
      element
        .getAnimations()
        .filter((animation) => animation.playState === 'running'),
    ).toHaveLength(0);
    expect(
      element
        .getAnimations()
        .filter((animation) => animation.replaceState === 'persisted'),
    ).toHaveLength(1);
  });

  it('an event that ends with release gives a covered state that never showed its own transition', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const frames = [{ scale: 1.5 }];
    const played = claims.play(EVENT, frames, eventPlanOf(frames), 'release');
    claims.hold(HOVER, [{ scale: 1.04 }], planOf([{ scale: 1.04 }]));
    expect(
      element
        .getAnimations()
        .filter((animation) => animation.replaceState === 'persisted'),
    ).toHaveLength(0);
    expect(await played.handle.finished).toBe('finished');

    expect(
      element
        .getAnimations()
        .some((animation) => animation.playState === 'running'),
    ).toBe(true);
    expect(scaleOf(element)).not.toBeCloseTo(1.04, 2);
    const { samples } = await readFrames(element, framesFor(1000));
    expect(samples[samples.length - 1].value).toBeCloseTo(1.04, 3);
    expect(element.getAnimations()).toHaveLength(1);
    expect(element.getAnimations()[0].replaceState).toBe('persisted');
  });

  it('a hold recorded under a half-way play reads its base once the play is gone, so the axis the play moved is at rest', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const nextFrame = () =>
      new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    const frames = [{ y: 40 }];
    const played = claims.play(EVENT, frames, eventPlanOf(frames), 'release');
    // Half-way: y has moved 20 px, and the hold on x is recorded under the play, which covers translate.
    for (let frame = 0; frame < 300 && translateYOf(element) < 20; frame++)
      await nextFrame();
    expect(translateYOf(element)).toBeGreaterThanOrEqual(20);
    claims.hold(HOVER, [{ x: 8 }], planOf([{ x: 8 }]));
    expect(await played.handle.finished).toBe('finished');
    // The play is gone: the hold arrives, and its base is what y is then, at rest.
    for (let frame = 0; frame < 300; frame++) {
      const settled = element
        .getAnimations()
        .every((animation) => animation.playState === 'finished');
      if (settled && Math.abs(translateXOf(element) - 8) < 0.01) break;
      await nextFrame();
    }
    expect(translateXOf(element)).toBeCloseTo(8, 2);
    expect(translateYOf(element)).toBeCloseTo(0, 2);
  });

  it('a legacy claim released over a covered state shown before holds it at once', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const held = claims.hold(
      HOVER,
      [{ scale: 1.04 }],
      planOf([{ scale: 1.04 }]),
    );
    expect(await held.handle.finished).toBe('finished');
    const frames = [{ scale: 1.5 }];
    const played = claims.play(EVENT, frames, eventPlanOf(frames), 'release');
    const legacy = element.animate([{ scale: 1 }, { scale: 2 }], {
      duration: 10000,
      fill: 'both',
    });
    const release = claimExternally(element, EMPHASIS, ['scale'], () => [
      legacy,
    ]);
    expect(await played.handle.finished).toBe('finished');

    legacy.cancel();
    release();
    expect(scaleOf(element)).toBeCloseTo(1.04, 3);
    expect(
      element
        .getAnimations()
        .filter((animation) => animation.playState === 'running'),
    ).toHaveLength(0);
  });

  it('a legacy claim released over a covered state that never showed arrives with a transition of its own', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const legacy = element.animate([{ scale: 1 }, { scale: 2 }], {
      duration: 10000,
      fill: 'both',
    });
    const release = claimExternally(element, EMPHASIS, ['scale'], () => [
      legacy,
    ]);
    claims.hold(HOVER, [{ scale: 1.04 }], planOf([{ scale: 1.04 }]));

    legacy.cancel();
    release();
    expect(
      element
        .getAnimations()
        .some((animation) => animation.playState === 'running'),
    ).toBe(true);
    const { samples } = await readFrames(element, framesFor(1000));
    expect(samples[0].value).toBeLessThan(1.04);
    expect(samples[samples.length - 1].value).toBeCloseTo(1.04, 3);
    expect(element.getAnimations()).toHaveLength(1);
    expect(element.getAnimations()[0].replaceState).toBe('persisted');
  });

  it('a transition that ends under an external claim is kept as the hold, and swapped when that claim releases', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const held = claims.hold(
      HOVER,
      [{ scale: 1.04 }],
      planOf([{ scale: 1.04 }]),
    );
    const [transition] = element.getAnimations();
    expect(transition.replaceState).toBe('persisted');
    const legacy = element.animate([{ scale: 1 }, { scale: 2 }], {
      duration: 10000,
      fill: 'both',
    });
    const release = claimExternally(element, EMPHASIS, ['scale'], () => [
      legacy,
    ]);

    expect(await held.handle.finished).toBe('finished');
    expect(element.getAnimations()).toContain(transition);
    expect(transition.playState).toBe('finished');

    legacy.cancel();
    release();
    expect(element.getAnimations()).not.toContain(transition);
    const { samples } = await readFrames(element, 5);
    for (const sample of samples) expect(sample.value).toBeCloseTo(1.04, 3);
    expect(element.getAnimations()).toHaveLength(1);
    expect(element.getAnimations()[0].replaceState).toBe('persisted');
  });

  it('a transition running above an animation created again is settled in that task, and its hold is created above it', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const held = claims.hold(
      HOVER,
      [{ scale: 1.04 }],
      planOf([{ scale: 1.04 }]),
    );
    const loop = element.animate([{ scale: 1 }, { scale: 2 }], {
      duration: 10000,
      fill: 'both',
    });
    const release = claimExternally(element, LOOP, ['scale'], () => [loop]);

    expect(scaleOf(element)).toBeCloseTo(1.04, 3);
    expect(
      element
        .getAnimations()
        .filter((animation) => animation.replaceState === 'persisted'),
    ).toHaveLength(1);
    expect(await held.handle.finished).toBe('finished');
    const { samples } = await readFrames(element, 5);
    for (const sample of samples) expect(sample.value).toBeCloseTo(1.04, 3);

    loop.cancel();
    release();
  });

  it('settleClaims, through the bridge, settles the registry of its element, and does nothing for an element with none', async () => {
    const element = mount();
    settleClaims(mount(), ['scaleX', 'scaleY']);
    const scale = claimsOf(element).hold(
      HOVER,
      [{ scale: 1.04 }],
      planOf([{ scale: 1.04 }]),
    );
    settleClaims(element, ['scaleX', 'scaleY']);
    expect(scaleOf(element)).toBeCloseTo(1.04, 3);
    expect(await scale.handle.finished).toBe('finished');
  });

  it('settle swaps the transition of a state for its hold before it returns, and its motion-end has fired', () => {
    const element = mount();
    const claims = claimsOf(element);
    const outcomes: string[] = [];
    claims.hold(HOVER, [{ scale: 1.04 }], planOf([{ scale: 1.04 }]), {
      onSettle: (outcome) => outcomes.push(outcome),
    });
    expect(outcomes).toEqual([]);
    claims.settle(['scaleX', 'scaleY']);
    expect(outcomes).toEqual(['finished']);
    const holds = element
      .getAnimations()
      .filter((animation) => animation.replaceState === 'persisted');
    expect(holds).toHaveLength(1);
    expect(scaleOf(element)).toBeCloseTo(1.04, 3);
  });

  it('settle leaves an entry running, and applies its atEnd only when it ends', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const frames = [{ x: 0 }, { x: 30 }];
    const played = claims.play(PRESENCE, frames, eventPlanOf(frames), 'hold');

    claims.settle(['x']);
    expect(
      element
        .getAnimations()
        .some((animation) => animation.playState === 'running'),
    ).toBe(true);
    expect(
      element
        .getAnimations()
        .filter((animation) => animation.replaceState === 'persisted'),
    ).toHaveLength(0);
    expect(
      claims.claims().some((view) => view.source === 'presence' && view.top),
    ).toBe(true);

    expect(await played.handle.finished).toBe('finished');
    expect(translateXOf(element)).toBeCloseTo(30, 0);
    expect(
      element
        .getAnimations()
        .filter((animation) => animation.replaceState === 'persisted'),
    ).toHaveLength(1);
  });

  it('a hold cancelled from outside after it was reached keeps that outcome, and claims() no longer lists it', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      const element = mount();
      const claims = claimsOf(element);
      const held = claims.hold(
        HOVER,
        [{ scale: 1.04 }],
        planOf([{ scale: 1.04 }]),
      );
      expect(await held.handle.finished).toBe('finished');
      element.getAnimations()[0].cancel();
      await readFrames(element, 2);

      expect(await held.handle.finished).toBe('finished');
      expect(
        claims.claims().filter((view) => view.source === 'hover'),
      ).toHaveLength(0);
      expect(warn).toHaveBeenCalledTimes(1);
    } finally {
      warn.mockRestore();
    }
  });

  it('a kept hold cancelled from outside takes the kept frames of both channels, and nothing is built again', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      const element = mount();
      const claims = claimsOf(element);
      const first = [{ x: 100 }];
      await claims.play(EVENT, first, eventPlanOf(first), 'keep').handle
        .finished;
      const second = [{ y: 20 }];
      await claims.play(EVENT, second, eventPlanOf(second), 'keep').handle
        .finished;
      expect(translateXOf(element)).toBeCloseTo(100, 0);
      expect(translateYOf(element)).toBeCloseTo(20, 0);
      const [hold] = element.getAnimations();
      expect(hold.replaceState).toBe('persisted');

      hold.cancel();
      const { samples } = await readFrames(element, 5, () =>
        translateXOf(element),
      );
      for (const sample of samples) expect(sample.value).toBeCloseTo(0, 3);
      expect(translateYOf(element)).toBeCloseTo(0, 3);
      expect(
        claims.claims().filter((view) => view.level === CLAIM_LEVELS.kept),
      ).toHaveLength(0);
      expect(element.getAnimations()).toHaveLength(0);
      expect(warn).toHaveBeenCalledTimes(1);
    } finally {
      warn.mockRestore();
    }
  });

  it('a driver on x that starts under a shown hold of y reads its base without that hold, and each axis shows its claim', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const held = claims.hold(HOVER, [{ y: 10 }], planOf([{ y: 10 }]));
    expect(await held.handle.finished).toBe('finished');
    expect(translateYOf(element)).toBeCloseTo(10, 3);

    const driver = claims.drive(SCROLL, [{ x: 0 }, { x: 100 }], null);
    driver.seek(0.5);
    expect(translateXOf(element)).toBeCloseTo(50, 0);
    expect(translateYOf(element)).toBeCloseTo(10, 3);

    expect(await held.release().finished).toBe('finished');
    expect(translateXOf(element)).toBeCloseTo(50, 0);
    expect(translateYOf(element)).toBeCloseTo(0, 1);
    driver.stop();
    expect(translateXOf(element)).toBeCloseTo(0, 3);
    expect(element.getAnimations()).toHaveLength(0);
  });

  it('a driver cancelled from outside cancels its claim, and is reported once in development', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      const element = mount();
      const claims = claimsOf(element);
      const driver = claims.drive(SCROLL, [{ x: 0 }, { x: 100 }], null);
      driver.seek(0.5);
      expect(translateXOf(element)).toBeCloseTo(50, 0);

      element.getAnimations()[0].cancel();
      const { samples } = await readFrames(element, 3, () =>
        translateXOf(element),
      );
      for (const sample of samples) expect(sample.value).toBeCloseTo(0, 3);
      expect(
        claims.claims().filter((view) => view.source === 'scroll'),
      ).toHaveLength(0);
      expect(element.getAnimations()).toHaveLength(0);

      driver.seek(0.25);
      driver.stop();
      expect(translateXOf(element)).toBeCloseTo(0, 3);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining(
          'an animation of scroll was cancelled from outside the registry',
        ),
      );
    } finally {
      warn.mockRestore();
    }
  });

  it('removing a kept frame under a running driver builds no hold over it', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const owner = {};
    const kept = [{ x: 100 }];
    await claims.play({ ...EVENT, owner }, kept, eventPlanOf(kept), 'keep')
      .handle.finished;
    const driver = claims.drive(SCROLL, [{ x: 0 }, { x: 40 }], null);
    driver.seek(0.5);
    expect(translateXOf(element)).toBeCloseTo(20, 0);

    claims.forget(owner);
    expect(translateXOf(element)).toBeCloseTo(20, 0);
    expect(
      element
        .getAnimations()
        .filter((animation) => animation.replaceState === 'persisted'),
    ).toHaveLength(0);
    driver.seek(1);
    expect(translateXOf(element)).toBeCloseTo(40, 0);
    driver.stop();
    expect(element.getAnimations()).toHaveLength(0);
  });

  it('a covered claim re-creates no hold above the claim that covers it, when an animation under it is claimed', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const loop = element.animate([{ scale: 1 }, { scale: 3 }], {
      duration: 10000,
      fill: 'both',
    });
    const held = claims.hold(
      HOVER,
      [{ scale: 1.04 }],
      planOf([{ scale: 1.04 }]),
    );
    expect(await held.handle.finished).toBe('finished');
    const cover = element.animate([{ scale: 1 }, { scale: 2 }], {
      duration: 10000,
      fill: 'both',
    });
    cover.currentTime = 5000;
    const releaseCover = claimExternally(element, EMPHASIS, ['scale'], () => [
      cover,
    ]);
    const releaseLoop = claimExternally(element, LOOP, ['scale'], () => [loop]);

    expect(scaleOf(element)).toBeCloseTo(1.5, 2);
    expect(
      element
        .getAnimations()
        .filter((animation) => animation.replaceState === 'persisted'),
    ).toHaveLength(1);

    cover.cancel();
    releaseCover();
    loop.cancel();
    releaseLoop();
  });
});

/** A request of the state tween, as the registry makes it. */
type TweenRequest = Parameters<StateTween>[0];

/**
 * A state tween that plays each request with WAAPI, and records the requests and the handles it gave: the registry's contract for a
 * tween, in the browser.
 */
function recordingTween(): {
  tween: StateTween;
  requests: TweenRequest[];
  handles: MotionHandle[];
} {
  const requests: TweenRequest[] = [];
  const handles: MotionHandle[] = [];
  const tween: StateTween = (request) => {
    requests.push(request);
    const route = resolveWaapiTiming(
      request.element,
      request.timing,
      'expressive',
    );
    if (route === null) throw new Error('the timing has no route here');
    const delay = request.delay * request.scale;
    const duration = route.duration * request.scale;
    const animation = request.element.animate(request.keyframes, {
      duration,
      easing: route.easing,
      delay,
      fill: 'both',
    });
    animation.persist();
    const handle: MotionHandle = {
      backend: 'waapi',
      delay,
      duration,
      get currentTime() {
        return Number(animation.currentTime);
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
        animation.currentTime = Math.min(timeMs, delay + duration);
      },
      cancel: () => animation.cancel(),
    };
    handles.push(handle);
    return handle;
  };
  return { tween, requests, handles };
}

describe('the state tween, in the browser', () => {
  let mounted: HTMLElement[] = [];

  afterEach(() => {
    setStateTween(null);
    for (const element of mounted) {
      for (const animation of element.getAnimations()) animation.cancel();
      element.remove();
    }
    mounted = [];
  });

  /** A 200 by 120 px element in the document. */
  function mount(): HTMLElement {
    const element = document.createElement('div');
    element.setAttribute('style', 'width: 200px; height: 120px;');
    document.body.append(element);
    mounted.push(element);
    return element;
  }

  it('a hold and its release go through an installed tween, once per timing group: the start with [current, target], the release with [current]', async () => {
    const { tween, requests } = recordingTween();
    setStateTween(tween);
    const element = mount();
    const held = claimsOf(element).hold(
      HOVER,
      [{ scale: 1.04 }],
      planOf([{ scale: 1.04 }]),
    );
    expect(requests).toHaveLength(1);
    expect(requests[0].keyframes).toHaveLength(2);
    expect(Number(requests[0].keyframes[1].scale)).toBe(1.04);
    expect(await held.handle.finished).toBe('finished');
    held.release();
    expect(requests).toHaveLength(2);
    expect(requests[1].keyframes).toHaveLength(1);
  });

  it("settle returns the velocity of each channel of the state transition it finishes, the spring's velocity at that instant; the registry's own path returns none", async () => {
    const nextFrame = () =>
      new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    setStateTween(springStateTween);
    const element = mount();
    const claims = claimsOf(element);
    const plan = planOf([{ scale: 1.04 }]);
    const params = springParams(
      plan.groups[0].timing as SpringRef,
      'expressive',
    );
    claims.hold(HOVER, [{ scale: 1.04 }], plan);
    for (let frame = 0; frame < 3; frame++) await nextFrame();
    // Read at the instant the settle reads it, the transition is the element's only animation.
    const [transition] = element.getAnimations();
    const at = Number(transition.currentTime) / 1000;
    const expected = springVelocity(params, 1 - 1.04, 0, at);
    expect(Math.abs(expected)).toBeGreaterThan(0.01);
    const velocities = claims.settle(['scaleX', 'scaleY']);
    expect(velocities.scaleX).toBeCloseTo(expected, 6);
    expect(velocities.scaleY).toBeCloseTo(expected, 6);
    expect(velocities.x).toBeUndefined();

    setStateTween(null);
    const plain = mount();
    claimsOf(plain).hold(HOVER, [{ scale: 1.04 }], planOf([{ scale: 1.04 }]));
    for (let frame = 0; frame < 3; frame++) await nextFrame();
    expect(claimsOf(plain).settle(['scaleX', 'scaleY'])).toEqual({});
  });

  it('with no tween installed, a hold is played by the registry itself', () => {
    setStateTween(null);
    const element = mount();
    claimsOf(element).hold(HOVER, [{ scale: 1.04 }], planOf([{ scale: 1.04 }]));
    const animations = element.getAnimations();
    expect(animations).toHaveLength(1);
    expect((animations[0].effect as KeyframeEffect).getTiming().duration).toBe(
      timingOf(element, 1).duration,
    );
  });

  it('an event never goes through the tween', () => {
    const { tween, requests } = recordingTween();
    setStateTween(tween);
    const element = mount();
    claimsOf(element).play(
      EVENT,
      [{ scale: 1.2 }],
      eventPlanOf([{ scale: 1.2 }]),
      'release',
    );
    expect(requests).toHaveLength(0);
    expect(element.getAnimations().length).toBeGreaterThan(0);
  });

  it('the request carries the delay of the motion, unscaled, with the scale', () => {
    const { tween, requests } = recordingTween();
    setStateTween(tween);
    const element = mount();
    const plan = planTiming(readKeyframes([{ scale: 1.04 }]), {
      contract: 'state',
      delay: 200,
      scale: 2,
    });
    claimsOf(element).hold(HOVER, [{ scale: 1.04 }], plan);
    expect(requests[0]).toMatchObject({ delay: 200, scale: 2 });
  });

  it('a return during a tween transition carries the transition it replaces as interrupted', () => {
    const { tween, requests, handles } = recordingTween();
    setStateTween(tween);
    const element = mount();
    const held = claimsOf(element).hold(
      HOVER,
      [{ scale: 1.04 }],
      planOf([{ scale: 1.04 }]),
    );
    held.release();
    expect(requests).toHaveLength(2);
    expect(requests[1].interrupted?.handle).toBe(handles[0]);
    expect(requests[1].interrupted?.timing).toEqual(requests[0].timing);
  });

  it('a tween that declines a request plays that transition by the registry itself, and one that answers another element takes its own', () => {
    const { tween: answer, requests } = recordingTween();
    const declined = mount();
    const answered = mount();
    let asked = 0;
    setStateTween((request) => {
      if (request.element !== declined) return answer(request);
      asked += 1;
      return undefined;
    });
    claimsOf(declined).hold(
      HOVER,
      [{ scale: 1.04 }],
      planOf([{ scale: 1.04 }]),
    );
    expect(asked).toBe(1);
    expect(requests).toHaveLength(0);
    const animations = declined.getAnimations();
    expect(animations).toHaveLength(1);
    expect((animations[0].effect as KeyframeEffect).getTiming().duration).toBe(
      timingOf(declined, 1).duration,
    );
    claimsOf(answered).hold(
      HOVER,
      [{ scale: 1.04 }],
      planOf([{ scale: 1.04 }]),
    );
    expect(requests).toHaveLength(1);
    expect(requests[0].element).toBe(answered);
  });

  it('a tween that declines one timing group declines the play: the group it took is cancelled, and the registry plays every group', () => {
    const { tween: answer, requests } = recordingTween();
    const element = mount();
    setStateTween((request) =>
      request.keyframes.some((frame) => 'opacity' in frame)
        ? undefined
        : answer(request),
    );
    const plan = planOf([{ scale: 1.04, opacity: 0.5 }]);
    expect(plan.groups).toHaveLength(2);
    claimsOf(element).hold(HOVER, [{ scale: 1.04, opacity: 0.5 }], plan);
    expect(requests).toHaveLength(1);
    expect(element.getAnimations()).toHaveLength(2);
  });
});
