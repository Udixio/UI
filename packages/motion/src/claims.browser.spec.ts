import { afterEach, describe, expect, it, vi } from 'vitest';
import { animateStyle } from './animate.js';
import { CLAIM_LEVELS, claimsOf, type ClaimSource } from './claims.js';
import { readKeyframes, type StyleKeyframe } from './keyframes.js';
import { planTiming, resolveWaapiTiming } from './timing-plan.js';
import {
  expectNoJump,
  sampleFrames,
  type Sample,
} from './test-utils/no-jump.js';

/** The length of a frame, which sizes the sampling of a test; the reads themselves follow requestAnimationFrame. */
const FRAME_MS = 16;
/** Frames read after a transition's duration, so that its value has settled. */
const TAIL_FRAMES = 10;
/** The hover and the press of spec §7, as the registry sees them. */
const HOVER: ClaimSource = { level: CLAIM_LEVELS.hover, name: 'hover' };
const PRESS: ClaimSource = { level: CLAIM_LEVELS.press, name: 'press' };

/** The scale an element shows now: `none` is the neutral 1. */
function scaleOf(element: Element): number {
  const value = getComputedStyle(element).scale;
  return value === 'none' ? 1 : parseFloat(value);
}

/** The vertical translation of an element now, in px: the second value of its computed `translate`. */
function translateYOf(element: Element): number {
  return parseFloat(getComputedStyle(element).translate.split(' ')[1]);
}

/** The timing plan a state plays its frames with, at the given scale. */
function planOf(frames: readonly StyleKeyframe[], scale = 1) {
  return planTiming(readKeyframes(frames), { contract: 'state', scale });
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
  let mounted: HTMLElement[] = [];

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
    const twinValues: number[] = [];
    const samples = await sampleFrames(() => {
      counts.push(element.getAnimations().length);
      twinValues.push(scaleOf(twin));
      return scaleOf(element);
    }, frames);
    const reference: Sample[] = samples.map((sample, index) => ({
      t: sample.t,
      value: twinValues[index],
    }));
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
    expect(await hover.handle.finished).toBe('finished');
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

  it('a covered axis waits for its property until step 4/8', async () => {
    const element = mount();
    const claims = claimsOf(element);
    const press = claims.hold(PRESS, [{ y: 10 }], planOf([{ y: 10 }]));
    expect(await press.handle.finished).toBe('finished');
    const before = element.getAnimations().length;
    expect(before).toBe(1);

    const hover = claims.hold(HOVER, [{ x: 8 }], planOf([{ x: 8 }]));
    expect(await hover.handle.finished).toBe('finished');
    const { samples, counts } = await readFrames(element, 10, () =>
      translateYOf(element),
    );
    expect(counts.every((count) => count === before)).toBe(true);
    for (const sample of samples) expect(sample.value).toBeCloseTo(10, 3);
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
});
