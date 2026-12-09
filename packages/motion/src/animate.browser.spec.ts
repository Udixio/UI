import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { animateStyle } from './animate.js';
import { attach, getBinding } from './attach.js';
import { CLAIM_LEVELS, claimsOf } from './claims.js';
import type { MotionHandle } from './contract.js';
import { defineMotion } from './define-motion.js';
import { shake } from './presets.js';
import { resolveWaapiTiming } from './timing-plan.js';
import { SPRING_EASING_TOLERANCE } from './spring-easing.js';
import {
  curveOracle,
  expectFollows,
  springOracle,
} from './test-utils/oracle.js';
import { createSpring, type SpringNumber } from './spring-number.js';
// The split per axis is warm in this file: its entry is loaded before the first call.
import './axis-split-entry.js';

/** A length of the computed style, in px. */
const px = (element: Element, property: string) =>
  parseFloat(getComputedStyle(element).getPropertyValue(property));

/** The next animation frame. */
const nextFrame = (): Promise<number> =>
  new Promise((resolve) => requestAnimationFrame(resolve));

/** Whether an animation writes a CSS property, in one of its keyframes: their keys are camelCase or CSS names. */
const writes = (animation: Animation, property: string): boolean =>
  ((animation.effect as KeyframeEffect | null)?.getKeyframes() ?? []).some(
    (frame) =>
      Object.keys(frame).some(
        (key) =>
          key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`) ===
          property,
      ),
  );

/**
 * Pauses a motion at a share of its duration, delay included: the computed style then shows that moment. The default spring
 * crosses its target near half its duration, so the "between" checks freeze a quarter of the way.
 */
function freeze(handle: MotionHandle, share: number): void {
  handle.pause();
  handle.seek(handle.delay + handle.duration * share);
}

let target: HTMLElement;
let mounted: Element[];
let springs: SpringNumber[];

/** A spring that the afterEach stops, so that no frame outlives its test. */
function track(spring: SpringNumber): SpringNumber {
  springs.push(spring);
  return spring;
}

/** A fresh element in the document, removed after the test. */
function mountElement(): HTMLElement {
  const element = document.createElement('div');
  document.body.append(element);
  mounted.push(element);
  return element;
}

beforeEach(() => {
  target = document.createElement('div');
  document.body.append(target);
  mounted = [target];
  springs = [];
});

afterEach(() => {
  for (const spring of springs.splice(0)) spring.stop();
  for (const node of mounted.splice(0)) node.remove();
  delete document.documentElement.dataset.motionPolicy;
  document.documentElement.style.removeProperty('--udx-motion');
  vi.restoreAllMocks();
});

/** Makes the target an inline box whose content is a block of `width` px: its auto width is that width. */
function inlineBoxOf(width: number): void {
  target.style.display = 'inline-block';
  const content = document.createElement('div');
  content.style.width = `${width}px`;
  content.style.height = '10px';
  target.append(content);
}

/** Frames until `done` holds, at most `cap` of them; returns whether it holds. */
async function until(done: () => boolean, cap = 240): Promise<boolean> {
  for (let frame = 0; frame < cap && !done(); frame++) await nextFrame();
  return done();
}

/** The scale an element shows now: `none` is the neutral 1. */
function scaleOf(element: Element): number {
  const value = getComputedStyle(element).scale;
  return value === 'none' ? 1 : parseFloat(value);
}

/** An element reduced for one cause: the policy, `--udx-motion: none` on an ancestor, or a motion scale of 0. */
function reducedElement(
  cause: 'policy' | 'disabled' | 'zero-scale',
): HTMLElement {
  delete document.documentElement.dataset.motionPolicy;
  if (cause === 'policy')
    document.documentElement.dataset.motionPolicy = 'reduce';
  const holder = document.createElement('section');
  if (cause === 'disabled') holder.style.setProperty('--udx-motion', 'none');
  document.body.append(holder);
  mounted.push(holder);
  const element = document.createElement('div');
  if (cause === 'zero-scale')
    element.style.setProperty('--udx-motion-scale', '0');
  holder.append(element);
  return element;
}

describe('animateStyle', () => {
  it('tweens a border radius from its computed value, and holds its last frame as one finished animation with no inline value', async () => {
    animateStyle(target, { borderRadius: '8px' }, { atOnce: true });
    const handle = animateStyle(target, { borderRadius: '24px' });
    freeze(handle, 0.25);
    const middle = px(target, 'border-top-left-radius');
    expect(middle).toBeGreaterThan(8);
    expect(middle).toBeLessThan(24);
    handle.play();
    expect(await handle.finished).toBe('finished');
    expect(getComputedStyle(target).borderRadius).toBe('24px');
    expect(target.style.borderRadius).toBe('');
    expect(target.getAnimations()).toHaveLength(1);
    expect(target.getAnimations()[0].playState).toBe('finished');
    expect(writes(target.getAnimations()[0], 'border-radius')).toBe(true);
  });

  it('measures an auto width, ends at the content width with no inline width, and then grows with its content', async () => {
    inlineBoxOf(200);
    // The width starts from a held 0px, not from an inline value: the auto end then leaves no inline width behind.
    animateStyle(target, { width: '0px' }, { atOnce: true });
    const handle = animateStyle(target, { width: 'auto' });
    freeze(handle, 0.25);
    const middle = px(target, 'width');
    expect(middle).toBeGreaterThan(0);
    expect(middle).toBeLessThan(200);
    handle.play();
    expect(await handle.finished).toBe('finished');
    expect(target.style.width).toBe('');
    expect(target.getBoundingClientRect().width).toBe(200);
    (target.firstElementChild as HTMLElement).style.width = '320px';
    expect(target.getBoundingClientRect().width).toBe(320);
  });

  it('leaves no inline value for a property whose last frame is null', async () => {
    // The start is a held 0.5, not an inline value: a null end keeps nothing, and the stylesheet's opacity shows again.
    animateStyle(target, { opacity: 0.5 }, { atOnce: true });
    const handle = animateStyle(
      target,
      { opacity: null },
      { timing: { duration: 40, easing: 'linear' } },
    );
    expect(await handle.finished).toBe('finished');
    expect(target.style.opacity).toBe('');
    expect(getComputedStyle(target).opacity).toBe('1');
  });

  it('shows the inline value of the author under a null end: a null keeps nothing, and what is under shows', async () => {
    target.style.opacity = '0.5';
    const handle = animateStyle(target, [{ opacity: 0.2 }, { opacity: null }], {
      timing: { duration: 40, easing: 'linear' },
    });
    expect(await handle.finished).toBe('finished');
    expect(target.style.opacity).toBe('0.5');
    expect(getComputedStyle(target).opacity).toBe('0.5');
  });

  it('measures the content width of a padded box, not its border box', () => {
    inlineBoxOf(200);
    target.style.padding = '10px';
    target.style.width = '0px';
    const handle = animateStyle(target, { width: 'auto' });
    // The last frame of the motion holds the measured width: the content width, without the 20 px of padding.
    freeze(handle, 1);
    expect(px(target, 'width')).toBe(200);
    handle.cancel();
  });

  it('starts an interrupted motion from the size the element has at that moment', async () => {
    target.style.width = '0px';
    const first = animateStyle(target, { width: '200px' });
    freeze(first, 0.25);
    const before = px(target, 'width');
    expect(before).toBeGreaterThan(0);
    expect(before).toBeLessThan(200);
    const second = animateStyle(target, { width: '0px' });
    freeze(second, 0);
    expect(Math.abs(px(target, 'width') - before)).toBeLessThanOrEqual(1);
    expect(await first.finished).toBe('cancelled');
    second.cancel();
    expect(await second.finished).toBe('cancelled');
  });

  it('plays a free spring on its linear() in the browser, and shows the spring of its params at each instant', () => {
    const spring = { dampingRatio: 0.6, stiffness: 300 };
    const handle = animateStyle(
      target,
      [{ translate: '0px 0px' }, { translate: '100px 0px' }],
      { timing: spring },
    );
    expectFollows(
      target,
      'translate',
      springOracle(spring, { from: 0, to: 100 }),
      [0, 100, 200, 300, 400, 500, 600, 700],
      SPRING_EASING_TOLERANCE * 100 + 5e-4,
    );
    handle.cancel();
  });

  it('lasts the duration of a spring token, routed as the verbs route it', () => {
    const route = resolveWaapiTiming(
      target,
      'spring.fast.effects',
      'expressive',
    );
    if (route === null)
      throw new Error('the spring has no route in this browser');
    const handle = animateStyle(
      target,
      { opacity: 0.5 },
      { timing: 'spring.fast.effects' },
    );
    expect(handle.duration).toBe(route.duration);
    expect(target.getAnimations()[0].effect?.getTiming().duration).toBe(
      route.duration,
    );
    handle.cancel();
  });

  it('multiplies its duration by the motion scale of the element, the token and a raw timing alike', () => {
    target.style.setProperty('--udx-motion-scale', '0.5');
    const token = animateStyle(
      target,
      { opacity: 0.5 },
      { timing: 'spring.fast.effects' },
    );
    expect(token.duration).toBeCloseTo(
      resolveWaapiTiming(target, 'spring.fast.effects', 'expressive')!
        .duration * 0.5,
    );
    token.cancel();
    const raw = animateStyle(
      target,
      { opacity: 0.5 },
      { timing: { duration: 1000, easing: 'linear' } },
    );
    expect(raw.duration).toBe(500);
    expect(target.getAnimations()[0].effect?.getTiming().duration).toBe(500);
    raw.cancel();
  });

  it('plays a keyframe easing under a curve timing, and follows the curve of its interval', () => {
    // The easing of the second keyframe applies to the interval after it: 40 % to the end. The first interval is the timing's linear.
    const points = [0.4, 0, 0.2, 1] as const;
    const handle = animateStyle(
      target,
      [
        { opacity: 0 },
        {
          opacity: 1,
          easing: `cubic-bezier(${points.join(', ')})`,
          offset: 0.4,
        },
        { opacity: 0.5 },
      ],
      { timing: { duration: 1000, easing: 'linear' } },
    );
    const curve = curveOracle({ duration: 600, points }, { from: 1, to: 0.5 });
    expectFollows(
      target,
      'opacity',
      (ms) => (ms < 400 ? ms / 400 : curve(ms - 400)),
      [0, 200, 400, 500, 700, 1000],
      0.01,
    );
    handle.cancel();
  });

  it('refuses a keyframe easing under the default spring timing, and reports it once in development', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const handle = animateStyle(target, [
      { opacity: 0 },
      { opacity: 1, easing: 'ease-in', offset: 0.4 },
      { opacity: 0.5 },
    ]);
    expect(target.getAnimations()).toHaveLength(0);
    expect(await handle.finished).toBe('cancelled');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toContain('spring-timing');
  });

  it('takes the one timing grammar: a duration token with a CSS easing, and milliseconds with an easing token', () => {
    const mixed = animateStyle(
      target,
      { opacity: 0.5 },
      {
        timing: {
          duration: 'duration.medium2',
          easing: 'cubic-bezier(0.3, 0, 0, 1)',
        },
      },
    );
    expect(mixed.duration).toBe(300);
    expect(target.getAnimations()[0].effect?.getTiming().easing).toBe(
      'cubic-bezier(0.3, 0, 0, 1)',
    );
    mixed.cancel();
    const ms = animateStyle(
      target,
      { opacity: 0.5 },
      { timing: { duration: 640, easing: 'easing.linear' } },
    );
    expect(ms.duration).toBe(640);
    expect(target.getAnimations()[0].effect?.getTiming().easing).toBe('linear');
    ms.cancel();
  });

  it('shows its end frame at once, as one finished animation with no inline value, when the motion scale is 0', async () => {
    target.style.setProperty('--udx-motion-scale', '0');
    const handle = animateStyle(
      target,
      { opacity: 0.5 },
      { timing: 'spring.fast.effects' },
    );
    expect(target.getAnimations()).toHaveLength(1);
    expect(target.getAnimations()[0].playState).toBe('finished');
    expect(writes(target.getAnimations()[0], 'opacity')).toBe(true);
    expect(target.style.opacity).toBe('');
    expect(getComputedStyle(target).opacity).toBe('0.5');
    expect(await handle.finished).toBe('finished');
  });

  it('plays a raw timing as given, and cancel() stops a loop', async () => {
    const handle = animateStyle(target, [{ opacity: 0 }, { opacity: 1 }], {
      timing: { duration: 1500, easing: 'linear' },
      iterations: Infinity,
    });
    expect(handle.duration).toBe(1500);
    expect(target.getAnimations()).toHaveLength(1);
    expect(
      target.getAnimations()[0].effect?.getComputedTiming().iterations,
    ).toBe(Infinity);
    handle.cancel();
    expect(await handle.finished).toBe('cancelled');
    expect(target.getAnimations()).toHaveLength(0);
  });

  it('holds the first frame of a loop as one finished animation under reduced motion, and runs no motion', async () => {
    document.documentElement.dataset.motionPolicy = 'reduce';
    const handle = animateStyle(target, [{ opacity: 0 }, { opacity: 1 }], {
      timing: { duration: 1500, easing: 'linear' },
      iterations: Infinity,
    });
    expect(handle.duration).toBe(0);
    expect(target.getAnimations()).toHaveLength(1);
    expect(target.getAnimations()[0].playState).toBe('finished');
    expect(writes(target.getAnimations()[0], 'opacity')).toBe(true);
    expect(target.style.opacity).toBe('');
    expect(getComputedStyle(target).opacity).toBe('0');
    expect(await handle.finished).toBe('finished');
  });

  it('holds its last frame as one finished animation, with no inline value, when --udx-motion is none on an ancestor', async () => {
    const parent = document.createElement('section');
    parent.style.setProperty('--udx-motion', 'none');
    document.body.append(parent);
    mounted.push(parent);
    parent.append(target);
    animateStyle(target, { opacity: 0 }, { atOnce: true });
    const handle = animateStyle(target, { opacity: 1 });
    expect(target.getAnimations()).toHaveLength(1);
    expect(target.getAnimations()[0].playState).toBe('finished');
    expect(writes(target.getAnimations()[0], 'opacity')).toBe(true);
    expect(target.style.opacity).toBe('');
    expect(getComputedStyle(target).opacity).toBe('1');
    expect(await handle.finished).toBe('finished');
  });

  it('waits its delay before it moves, and reports the delay in its handle', () => {
    target.style.width = '0px';
    const handle = animateStyle(
      target,
      { width: '200px' },
      { delay: 120, timing: { duration: 1000, easing: 'linear' } },
    );
    expect(handle.delay).toBe(120);
    expect(handle.duration).toBe(1000);
    handle.pause();
    handle.seek(60);
    expect(handle.currentTime).toBeCloseTo(60);
    expect(px(target, 'width')).toBe(0);
    // Half of the 1000 ms motion, after the 120 ms delay: the currentTime includes the delay.
    handle.seek(620);
    expect(handle.currentTime).toBeCloseTo(620);
    expect(Math.abs(px(target, 'width') - 100)).toBeLessThanOrEqual(1);
    handle.cancel();
  });

  it('places each keyframe at its offset along the motion', () => {
    const handle = animateStyle(
      target,
      [
        { offset: 0, width: '0px' },
        { offset: 0.5, width: '100px' },
        { offset: 1, width: '40px' },
      ],
      { timing: { duration: 1000, easing: 'linear' } },
    );
    handle.pause();
    handle.seek(handle.duration / 2);
    expect(Math.abs(px(target, 'width') - 100)).toBeLessThanOrEqual(1);
    handle.cancel();
  });

  it('interpolates a custom property once it is registered', () => {
    CSS.registerProperty({
      name: '--udx-probe',
      syntax: '<length>',
      inherits: false,
      initialValue: '0px',
    });
    target.style.setProperty('--udx-probe', '0px');
    const handle = animateStyle(target, { '--udx-probe': '100px' });
    freeze(handle, 0.25);
    const middle = px(target, '--udx-probe');
    expect(middle).toBeGreaterThan(0);
    expect(middle).toBeLessThan(100);
    handle.cancel();
  });

  it('keeps a scale over a transition on scale: its value for twenty frames, no transitionrun, one finished animation, and the style attribute as it was', async () => {
    target.style.transition = 'scale 200ms';
    const before = target.getAttribute('style');
    let transitions = 0;
    target.addEventListener('transitionrun', () => transitions++);
    const handle = animateStyle(
      target,
      { scale: 1.04 },
      { timing: { duration: 200, easing: 'linear' } },
    );
    target.getAnimations()[0].finish();
    expect(await handle.finished).toBe('finished');
    for (let frame = 0; frame < 20; frame++) {
      await nextFrame();
      expect(getComputedStyle(target).scale).toBe('1.04');
    }
    expect(transitions).toBe(0);
    expect(target.getAnimations()).toHaveLength(1);
    expect(target.getAnimations()[0].playState).toBe('finished');
    expect(target.getAttribute('style')).toBe(before);
  });

  it('releases a play that ends on rest, and one that ends away from rest jumps to rest, reported once in development', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const onRest = animateStyle(target, [{ opacity: 0.5 }, { opacity: 1 }], {
      atEnd: 'release',
      timing: { duration: 40, easing: 'linear' },
    });
    target.getAnimations()[0].finish();
    expect(await onRest.finished).toBe('finished');
    expect(target.getAnimations()).toHaveLength(0);
    expect(warn).not.toHaveBeenCalled();
    const away = animateStyle(target, [{ opacity: 0.5 }, { opacity: 0.2 }], {
      atEnd: 'release',
      timing: { duration: 40, easing: 'linear' },
    });
    target.getAnimations()[0].finish();
    expect(await away.finished).toBe('finished');
    expect(target.getAnimations()).toHaveLength(0);
    expect(getComputedStyle(target).opacity).toBe('1');
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('plays an auto height from a kept 0px to the measured height, and leaves no kept frame behind', async () => {
    const content = document.createElement('div');
    content.style.height = '60px';
    target.append(content);
    // The end frame is set now: the 0px is read in this task, and the handle is settled.
    const held = animateStyle(target, { height: '0px' }, { atOnce: true });
    expect(getComputedStyle(target).height).toBe('0px');
    expect(await held.finished).toBe('finished');
    const handle = animateStyle(
      target,
      { height: 'auto' },
      { timing: { duration: 200, easing: 'linear' } },
    );
    // A quarter of the way from 0px to the 60px the content measures: 15px, and never 0px after the first frame.
    freeze(handle, 0.25);
    expect(px(target, 'height')).toBeCloseTo(15, 0);
    for (const share of [0.01, 0.1, 0.5, 0.9, 1]) {
      handle.seek(handle.delay + handle.duration * share);
      expect(px(target, 'height')).toBeGreaterThan(0);
    }
    handle.play();
    expect(await handle.finished).toBe('finished');
    expect(getComputedStyle(target).height).toBe('60px');
    expect(target.style.height).toBe('');
    expect(target.getAttribute('style') ?? '').not.toContain('height');
    expect(
      claimsOf(target)
        .claims()
        .filter(
          (claim) =>
            claim.channel === 'height' && claim.level === CLAIM_LEVELS.kept,
        ),
    ).toHaveLength(0);
  });

  it('plays a name, a definition and an inline spec alike, plays a name once it is defined, and plays a disappear motion nothing, with one report', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const timing = { duration: 40, easing: 'linear' } as const;
    const fade = defineMotion('s5-fade', {
      keyframes: { opacity: 0.5 },
      timing,
    });
    const [byName, byRef, byInline] = [
      mountElement(),
      mountElement(),
      mountElement(),
    ];
    const plays = [
      animateStyle(byName, 's5-fade'),
      animateStyle(byRef, fade),
      animateStyle(byInline, { keyframes: { opacity: 0.5 }, timing }),
    ];
    for (const element of [byName, byRef, byInline])
      element.getAnimations()[0].finish();
    expect(await Promise.all(plays.map((play) => play.finished))).toEqual([
      'finished',
      'finished',
      'finished',
    ]);
    for (const element of [byName, byRef, byInline])
      expect(getComputedStyle(element).opacity).toBe('0.5');

    // A name defined later waits for its definition: nothing is written until it is defined, and then it plays.
    const later = mountElement();
    const waiting = animateStyle(later, 's5-later');
    await nextFrame();
    expect(later.getAnimations()).toHaveLength(0);
    expect(getComputedStyle(later).opacity).toBe('1');
    defineMotion('s5-later', { keyframes: { opacity: 0.25 }, timing });
    expect(later.getAnimations()).toHaveLength(1);
    later.getAnimations()[0].finish();
    expect(await waiting.finished).toBe('finished');
    expect(getComputedStyle(later).opacity).toBe('0.25');

    // A disappear motion plays nothing: the element stays at rest, and one report names the motion.
    defineMotion('s5-gone', {
      verb: 'disappear',
      keyframes: [{ opacity: 1 }, { opacity: 0 }],
    });
    const gone = mountElement();
    const left = animateStyle(gone, 's5-gone');
    expect(gone.getAnimations()).toHaveLength(0);
    expect(getComputedStyle(gone).opacity).toBe('1');
    expect(await left.finished).toBe('cancelled');
    animateStyle(gone, 's5-gone');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toContain('s5-gone');
  });

  it('plays a name, a definition and an inline spec alike, and a name once it is defined', async () => {
    const timing = { duration: 40, easing: 'linear' } as const;
    const fade = defineMotion('s5-alike-fade', {
      keyframes: { opacity: 0.5 },
      timing,
    });
    const [byName, byRef, byInline] = [
      mountElement(),
      mountElement(),
      mountElement(),
    ];
    const plays = [
      animateStyle(byName, 's5-alike-fade'),
      animateStyle(byRef, fade),
      animateStyle(byInline, { keyframes: { opacity: 0.5 }, timing }),
    ];
    for (const element of [byName, byRef, byInline])
      element.getAnimations()[0].finish();
    expect(await Promise.all(plays.map((play) => play.finished))).toEqual([
      'finished',
      'finished',
      'finished',
    ]);
    for (const element of [byName, byRef, byInline])
      expect(getComputedStyle(element).opacity).toBe('0.5');

    // A name defined later waits for its definition: nothing is written until it is defined, and then it plays.
    const later = mountElement();
    const waiting = animateStyle(later, 's5-alike-later');
    await nextFrame();
    expect(later.getAnimations()).toHaveLength(0);
    expect(getComputedStyle(later).opacity).toBe('1');
    defineMotion('s5-alike-later', { keyframes: { opacity: 0.25 }, timing });
    expect(later.getAnimations()).toHaveLength(1);
    later.getAnimations()[0].finish();
    expect(await waiting.finished).toBe('finished');
    expect(getComputedStyle(later).opacity).toBe('0.25');
  });

  it('a defined motion whose keyframe easing a spring timing of the call refuses is unread: nothing plays, one report, no throw', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    defineMotion('s5-easing-under-spring', {
      keyframes: [{ opacity: 0, easing: 'easing.standard' }, { opacity: 0.5 }],
      timing: { duration: 40, easing: 'linear' },
    });
    const element = mountElement();
    const handle: MotionHandle = animateStyle(
      element,
      's5-easing-under-spring',
      {
        timing: { stiffness: 300, dampingRatio: 0.8 },
      },
    );
    expect(element.getAnimations()).toHaveLength(0);
    expect(getComputedStyle(element).opacity).toBe('1');
    expect(await handle.finished).toBe('cancelled');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toContain('s5-easing-under-spring');
  });

  it('an atOnce play that alternates over an even count ends on its first keyframe, and over an odd one on its last', () => {
    const even = mountElement();
    animateStyle(even, [{ opacity: 0.2 }, { opacity: 0.8 }], {
      atOnce: true,
      alternate: true,
      iterations: 2,
    });
    expect(getComputedStyle(even).opacity).toBe('0.2');
    const odd = mountElement();
    animateStyle(odd, [{ opacity: 0.2 }, { opacity: 0.8 }], {
      atOnce: true,
      alternate: true,
      iterations: 1,
    });
    expect(getComputedStyle(odd).opacity).toBe('0.8');
  });

  it('S13: carry false starts a list from its first keyframe as written, over a value that is shown', async () => {
    const timing = { duration: 1000, easing: 'linear' as const };
    const shown = mountElement();
    animateStyle(shown, { opacity: 0.2 }, { atOnce: true });
    const told = animateStyle(shown, [{ opacity: 1 }, { opacity: 0.5 }], {
      timing,
    });
    freeze(told, 0);
    expect(px(shown, 'opacity')).toBeCloseTo(1, 3);
    freeze(told, 0.5);
    expect(px(shown, 'opacity')).toBeCloseTo(0.75, 3);
    // The same call made again, while it plays, starts again from its first keyframe.
    const again = mountElement();
    const first = animateStyle(again, [{ opacity: 0 }, { opacity: 1 }], {
      timing,
    });
    freeze(first, 0.5);
    expect(px(again, 'opacity')).toBeCloseTo(0.5, 3);
    const second = animateStyle(again, [{ opacity: 0 }, { opacity: 1 }], {
      timing,
    });
    freeze(second, 0);
    expect(px(again, 'opacity')).toBeCloseTo(0, 3);
    expect(await first.finished).toBe('cancelled');
    second.cancel();
  });

  it('S13: carry true starts a list from the values shown', async () => {
    const timing = { duration: 1000, easing: 'linear' as const };
    const shown = mountElement();
    animateStyle(shown, { opacity: 0.2 }, { atOnce: true });
    const told = animateStyle(shown, [{ opacity: 1 }, { opacity: 0.5 }], {
      carry: true,
      timing,
    });
    freeze(told, 0);
    expect(px(shown, 'opacity')).toBeCloseTo(0.2, 3);
    freeze(told, 0.5);
    expect(px(shown, 'opacity')).toBeCloseTo(0.35, 3);
    // On an idle property, the values shown are the inline translate.
    const idle = mountElement();
    idle.style.translate = '40px 0px';
    const moved = animateStyle(idle, [{ x: 0 }, { x: 100 }], {
      carry: true,
      timing,
    });
    freeze(moved, 0);
    expect(px(idle, 'translate')).toBeCloseTo(40, 3);
    freeze(moved, 0.5);
    expect(px(idle, 'translate')).toBeCloseTo(70, 3);
    moved.cancel();
    told.cancel();
  });

  it('S13: a channel the first keyframe leaves out starts from the value shown', async () => {
    const timing = { duration: 1000, easing: 'linear' as const };
    const shown = mountElement();
    animateStyle(shown, { opacity: 0.2 }, { atOnce: true });
    const play = animateStyle(
      shown,
      [{ scale: 1.2 }, { scale: 1, opacity: 1 }],
      { timing },
    );
    freeze(play, 0);
    expect(px(shown, 'scale')).toBeCloseTo(1.2, 3);
    expect(px(shown, 'opacity')).toBeCloseTo(0.2, 3);
    freeze(play, 0.5);
    expect(px(shown, 'opacity')).toBeCloseTo(0.6, 3);
    play.cancel();
  });

  it('S13: a single keyframe with carry false starts from what is under the play', async () => {
    const timing = { duration: 1000, easing: 'linear' as const };
    const element = mountElement();
    const running = animateStyle(element, [{ opacity: 0 }, { opacity: 0.4 }], {
      timing,
    });
    freeze(running, 0.5);
    expect(px(element, 'opacity')).toBeCloseTo(0.2, 3);
    // The new play covers the running one, which keeps its last keyframe under it (spec §5.1): the single keyframe starts from
    // that kept frame, 0.4, not from the 0.2 the element shows nor from the rest.
    const single = animateStyle(
      element,
      { opacity: 0.6 },
      { carry: false, timing },
    );
    freeze(single, 0);
    expect(px(element, 'opacity')).toBeCloseTo(0.4, 3);
    freeze(single, 0.5);
    expect(px(element, 'opacity')).toBeCloseTo(0.5, 3);
    single.cancel();
    running.cancel();
  });

  it('a reduced fade starts where carry says: a single keyframe from the value shown, a list from its first keyframe as written', () => {
    const shown = reducedElement('policy');
    animateStyle(shown, { opacity: 0.5 }, { atOnce: true });
    const fade = animateStyle(shown, { opacity: 1 }, { reduced: 'fade' });
    freeze(fade, 0);
    expect(px(shown, 'opacity')).toBeCloseTo(0.5, 3);
    const listed = reducedElement('policy');
    animateStyle(listed, { opacity: 0.5 }, { atOnce: true });
    const listFade = animateStyle(listed, [{ opacity: 0 }, { opacity: 1 }], {
      reduced: 'fade',
      carry: false,
    });
    freeze(listFade, 0);
    expect(px(listed, 'opacity')).toBeCloseTo(0, 3);
    fade.cancel();
    listFade.cancel();
  });

  it('an atOnce call without events reads no computed style, and still sets its value at once', () => {
    const read = vi.spyOn(window, 'getComputedStyle');
    animateStyle(target, { opacity: 0.3 }, { atOnce: true });
    expect(read).not.toHaveBeenCalled();
    expect(getComputedStyle(target).opacity).toBe('0.3');
  });

  it('an atOnce call with events reports reduced under reduced motion, and not otherwise', () => {
    const seen: string[] = [];
    const listen = (element: HTMLElement) => {
      element.addEventListener('motion-start', (event) =>
        seen.push(`start ${JSON.stringify(event.detail)}`),
      );
      element.addEventListener('motion-end', (event) =>
        seen.push(`end ${JSON.stringify(event.detail)}`),
      );
    };
    document.documentElement.dataset.motionPolicy = 'reduce';
    const reduced = mountElement();
    listen(reduced);
    animateStyle(reduced, { opacity: 0.5 }, { atOnce: true, events: true });
    expect(seen).toEqual([
      `start ${JSON.stringify({ trigger: 'manual', phase: 'enter', reduced: true })}`,
      `end ${JSON.stringify({ trigger: 'manual', phase: 'enter', reduced: true, outcome: 'finished' })}`,
    ]);
    expect(getComputedStyle(reduced).opacity).toBe('0.5');

    delete document.documentElement.dataset.motionPolicy;
    const plain = mountElement();
    listen(plain);
    animateStyle(plain, { opacity: 0.5 }, { atOnce: true, events: true });
    expect(seen.slice(2)).toEqual([
      `start ${JSON.stringify({ trigger: 'manual', phase: 'enter', reduced: false })}`,
      `end ${JSON.stringify({ trigger: 'manual', phase: 'enter', reduced: false, outcome: 'finished' })}`,
    ]);
  });

  it('S6: events true dispatches motion-start and motion-end with the trigger manual, reduced or not; none by default', async () => {
    const seen: string[] = [];
    const listen = (element: HTMLElement) => {
      element.addEventListener('motion-start', (event) =>
        seen.push(`start ${JSON.stringify(event.detail)}`),
      );
      element.addEventListener('motion-end', (event) =>
        seen.push(`end ${JSON.stringify(event.detail)}`),
      );
    };
    const timing = { duration: 40, easing: 'linear' as const };
    const played = mountElement();
    listen(played);
    const handle = animateStyle(
      played,
      { opacity: 0.5 },
      { events: true, timing },
    );
    expect(seen).toEqual([
      `start ${JSON.stringify({ trigger: 'manual', phase: 'enter', reduced: false })}`,
    ]);
    played.getAnimations()[0].finish();
    expect(await handle.finished).toBe('finished');
    expect(seen.at(-1)).toBe(
      `end ${JSON.stringify({ trigger: 'manual', phase: 'enter', reduced: false, outcome: 'finished' })}`,
    );

    // Under the reduced policy the play is reduced: its end frame is shown at once, and both events say so.
    document.documentElement.dataset.motionPolicy = 'reduce';
    const reduced = mountElement();
    listen(reduced);
    animateStyle(reduced, { opacity: 0.5 }, { events: true, timing });
    expect(seen.slice(-2)).toEqual([
      `start ${JSON.stringify({ trigger: 'manual', phase: 'enter', reduced: true })}`,
      `end ${JSON.stringify({ trigger: 'manual', phase: 'enter', reduced: true, outcome: 'finished' })}`,
    ]);

    // Without the option, a play dispatches nothing.
    delete document.documentElement.dataset.motionPolicy;
    const quiet = mountElement();
    listen(quiet);
    const count = seen.length;
    const silent = animateStyle(quiet, { opacity: 0.5 }, { timing });
    quiet.getAnimations()[0].finish();
    expect(await silent.finished).toBe('finished');
    expect(seen).toHaveLength(count);
  });

  it('S7: a manual shake with release ends on the translate a kept play holds', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const element = mountElement();
    const kept = animateStyle(
      element,
      { x: 100 },
      { timing: { duration: 40, easing: 'linear' } },
    );
    element.getAnimations()[0].finish();
    expect(await kept.finished).toBe('finished');
    expect(parseFloat(getComputedStyle(element).translate)).toBe(100);

    const shaking = animateStyle(element, shake, { atEnd: 'release' });
    for (const animation of element.getAnimations())
      if (animation.playState === 'running') animation.finish();
    expect(await shaking.finished).toBe('finished');
    expect(parseFloat(getComputedStyle(element).translate)).toBe(100);
    expect(element.getAnimations()).toHaveLength(1);
    // The shake ends at 0 over a kept 100 px: the release reports that end away from rest, once.
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('S7: a hover on scale is covered while an animateStyle on scale runs, and holds above the kept frame afterwards', async () => {
    defineMotion('animate-s7-hover', {
      keyframes: { scale: 1.04 },
      timing: { duration: 40, easing: 'linear' },
    });
    const element = mountElement();
    element.style.width = '100px';
    element.style.height = '100px';
    const attachment = attach(element, { hover: 'animate-s7-hover' });
    try {
      expect(
        await until(() => getBinding(element, 'hover') !== undefined),
      ).toBe(true);
      const play = animateStyle(
        element,
        { scale: 1.2 },
        { timing: { duration: 1000, easing: 'linear' } },
      );
      freeze(play, 0.5);
      expect(scaleOf(element)).toBeCloseTo(1.1, 3);
      await userEvent.hover(element);
      // The hover is listed under the play, and animates nothing while the play runs.
      expect(
        claimsOf(element)
          .claims()
          .find((view) => view.source === 'hover')?.top,
      ).toBe(false);
      expect(scaleOf(element)).toBeCloseTo(1.1, 3);
      // The play ends: its kept frame stays under, and the hover, still on, shows its own frame above it.
      for (const animation of element.getAnimations()) animation.finish();
      expect(await play.finished).toBe('finished');
      await nextFrame();
      for (const animation of element.getAnimations()) animation.finish();
      await nextFrame();
      expect(scaleOf(element)).toBeCloseTo(1.04, 3);
      expect(
        claimsOf(element)
          .claims()
          .some((view) => view.level === CLAIM_LEVELS.kept),
      ).toBe(true);
    } finally {
      await userEvent.unhover(element);
      attachment.detach();
    }
  });

  it('S8: a later call on width leaves the translate of an earlier call moving, and the earlier call settles finished when translate ends', async () => {
    const element = mountElement();
    const timing = { duration: 1000, easing: 'linear' as const };
    const first = animateStyle(
      element,
      [
        { translate: '0px 0px', width: '100px' },
        { translate: '100px 0px', width: '200px' },
      ],
      { timing },
    );
    freeze(first, 0.5);
    const second = animateStyle(element, { width: '40px' }, { timing });
    freeze(second, 0.5);
    // The second call takes width only: the translate of the first is still its own, at the same instant.
    expect(px(element, 'translate')).toBeCloseTo(50, 0);
    first.seek(first.delay + first.duration);
    expect(px(element, 'translate')).toBeCloseTo(100, 0);
    first.play();
    expect(await first.finished).toBe('finished');
    second.cancel();
  });

  it('S9: under reduced motion, each form is shown at once and kept or released as atEnd says; an infinite play shows start', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const timing = { duration: 1000, easing: 'linear' as const };
    const frames = [{ opacity: 0.2 }, { opacity: 0.6 }];
    for (const cause of ['policy', 'disabled', 'zero-scale'] as const) {
      const kept = reducedElement(cause);
      animateStyle(kept, frames, { reduced: 'end', timing });
      expect(getComputedStyle(kept).opacity, `${cause}: end`).toBe('0.6');
      expect(
        kept.getAnimations(),
        `${cause}: end is one finished hold`,
      ).toHaveLength(1);

      const released = reducedElement(cause);
      animateStyle(released, frames, {
        reduced: 'end',
        atEnd: 'release',
        timing,
      });
      expect(getComputedStyle(released).opacity, `${cause}: release`).toBe('1');
      expect(released.getAnimations()).toHaveLength(0);

      const started = reducedElement(cause);
      animateStyle(started, frames, { reduced: 'start', timing });
      expect(getComputedStyle(started).opacity, `${cause}: start`).toBe('0.2');

      const none = reducedElement(cause);
      animateStyle(none, frames, { reduced: 'none', timing });
      expect(getComputedStyle(none).opacity, `${cause}: none`).toBe('1');
      expect(
        none.getAnimations(),
        `${cause}: none writes nothing`,
      ).toHaveLength(0);

      const framed = reducedElement(cause);
      animateStyle(framed, frames, { reduced: { opacity: 0.4 }, timing });
      expect(getComputedStyle(framed).opacity, `${cause}: keyframe`).toBe(
        '0.4',
      );

      const loop = reducedElement(cause);
      animateStyle(loop, frames, { iterations: Infinity, timing });
      expect(
        getComputedStyle(loop).opacity,
        `${cause}: an infinite play shows start`,
      ).toBe('0.2');
    }
  });

  it('S11: an infinite play cancelled leaves nothing, and its handle ends at Infinity', async () => {
    const handle = animateStyle(target, [{ opacity: 0 }, { opacity: 1 }], {
      timing: { duration: 1500, easing: 'linear' },
      iterations: Infinity,
    });
    expect(handle.end).toBe(Infinity);
    handle.cancel();
    expect(await handle.finished).toBe('cancelled');
    expect(target.getAnimations()).toHaveLength(0);
    expect(claimsOf(target).claims()).toEqual([]);
  });

  it('S11: an iteration count that is not a whole number above 0 throws a RangeError before anything is claimed', () => {
    for (const iterations of [2.5, 0]) {
      expect(() =>
        animateStyle(target, { opacity: 0.5 }, { iterations }),
      ).toThrow(RangeError);
    }
    expect(claimsOf(target).claims()).toEqual([]);
  });

  it('S11: a delay that is negative or not finite throws a RangeError before anything is claimed', () => {
    for (const delay of [-1, NaN, Infinity]) {
      expect(() => animateStyle(target, { opacity: 0.5 }, { delay })).toThrow(
        RangeError,
      );
    }
    expect(claimsOf(target).claims()).toEqual([]);
  });

  it('S11: keyframes whose offsets go down are refused before anything is claimed: nothing plays, one report', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const handle = animateStyle(target, [
      { offset: 0, opacity: 0 },
      { offset: 0.6, opacity: 0.5 },
      { offset: 0.4, opacity: 1 },
    ]);
    expect(await handle.finished).toBe('cancelled');
    expect(claimsOf(target).claims()).toEqual([]);
    expect(target.getAnimations()).toHaveLength(0);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('F5: a keyframe whose value is not finite is refused in development: nothing plays, one report', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const handle = animateStyle(target, [
      { opacity: Infinity },
      { opacity: 1 },
    ]);
    expect(await handle.finished).toBe('cancelled');
    expect(claimsOf(target).claims()).toEqual([]);
    expect(target.getAnimations()).toHaveLength(0);
    expect(warn).toHaveBeenCalledTimes(1);
    const named = animateStyle(target, { keyframes: [{ opacity: NaN }] });
    expect(await named.finished).toBe('cancelled');
    expect(target.getAnimations()).toHaveLength(0);
  });

  it('F7: an element that cannot animate writes the end of a play at once, and development reports it once', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    Object.defineProperty(target, 'animate', { value: undefined });
    const handle = animateStyle(target, { opacity: 0.5 });
    expect(await handle.finished).toBe('finished');
    expect(getComputedStyle(target).opacity).toBe('0.5');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toContain('cannot animate');
    animateStyle(target, { opacity: 0.2 });
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('S11: cancel after the end does nothing, and the kept frame stays', async () => {
    const handle = animateStyle(
      target,
      { opacity: 0.5 },
      { timing: { duration: 40, easing: 'linear' } },
    );
    target.getAnimations()[0].finish();
    expect(await handle.finished).toBe('finished');
    handle.cancel();
    expect(getComputedStyle(target).opacity).toBe('0.5');
    expect(target.getAnimations()).toHaveLength(1);
    expect(await handle.finished).toBe('finished');
  });

  it('S11: cancel after the animation has ended, before the handle has settled, does nothing: the kept end stays over the covered one', async () => {
    const element = mountElement();
    animateStyle(element, { borderRadius: '40px' }, { atOnce: true });
    const pressed = animateStyle(element, { borderRadius: '16px' });
    expect(await pressed.finished).toBe('finished');
    const handle = animateStyle(element, { borderRadius: '40px' });
    const [animation] = element
      .getAnimations()
      .filter((running) => running.playState === 'running');
    // The animation's own finished, not the handle's: the registry has not been told of the end yet.
    await animation.finished;
    handle.cancel();
    expect(px(element, 'border-top-left-radius')).toBe(40);
    expect(await handle.finished).toBe('finished');
    await nextFrame();
    expect(px(element, 'border-top-left-radius')).toBe(40);
  });

  it('S11: reverse() ends on the first keyframe, which keep keeps', async () => {
    const handle = animateStyle(target, [{ opacity: 0.2 }, { opacity: 0.8 }], {
      timing: { duration: 1000, easing: 'linear' },
    });
    freeze(handle, 0.4);
    expect(parseFloat(getComputedStyle(target).opacity)).toBeCloseTo(0.44, 2);
    handle.reverse();
    expect(parseFloat(getComputedStyle(target).opacity)).toBeCloseTo(0.44, 2);
    handle.seek(200);
    expect(parseFloat(getComputedStyle(target).opacity)).toBeCloseTo(0.32, 2);
    handle.seek(0);
    handle.play();

    expect(await handle.finished).toBe('finished');
    expect(getComputedStyle(target).opacity).toBe('0.2');
    expect(claimsOf(target).claims()).toHaveLength(1);
    expect(claimsOf(target).claims()[0]).toMatchObject({
      channel: 'opacity',
      level: CLAIM_LEVELS.kept,
    });
    expect(target.getAnimations()).toHaveLength(1);
    expect(target.style.opacity).toBe('');
  });

  it('S11: a single keyframe reversed keeps nothing', async () => {
    const handle = animateStyle(
      target,
      { opacity: 0.6 },
      {
        timing: { duration: 1000, easing: 'linear' },
      },
    );
    freeze(handle, 0.5);
    handle.reverse();
    handle.seek(0);
    handle.play();

    expect(await handle.finished).toBe('finished');
    expect(getComputedStyle(target).opacity).toBe('1');
    expect(claimsOf(target).claims()).toEqual([]);
    expect(target.getAnimations()).toHaveLength(0);
  });

  it('S11: a property whose timing had ended goes back with the others', async () => {
    const handle = animateStyle(
      target,
      [
        { opacity: 0, x: 0 },
        { opacity: 1, x: 100 },
      ],
      {
        timingBy: { opacity: { duration: 200, easing: 'linear' } },
        timing: { duration: 1000, easing: 'linear' },
      },
    );
    freeze(handle, 0.6);
    expect(parseFloat(getComputedStyle(target).opacity)).toBeCloseTo(1, 3);
    expect(px(target, 'translate')).toBeCloseTo(60, 0);
    handle.reverse();
    expect(parseFloat(getComputedStyle(target).opacity)).toBeCloseTo(1, 3);
    expect(px(target, 'translate')).toBeCloseTo(60, 0);
    handle.seek(100);
    expect(parseFloat(getComputedStyle(target).opacity)).toBeCloseTo(0.5, 2);
    expect(px(target, 'translate')).toBeCloseTo(10, 0);
    handle.seek(0);
    handle.play();

    expect(await handle.finished).toBe('finished');
    expect(parseFloat(getComputedStyle(target).opacity)).toBeCloseTo(0, 3);
    expect(px(target, 'translate')).toBeCloseTo(0, 0);
    expect(
      claimsOf(target)
        .claims()
        .filter((view) => view.level === CLAIM_LEVELS.kept),
    ).toHaveLength(2);
  });

  it('S11: a seek of a reversed claim is on one clock: a transition that had ended is not clamped to its own end', async () => {
    const handle = animateStyle(
      target,
      [
        { opacity: 0, x: 0 },
        { opacity: 1, x: 100 },
      ],
      {
        timingBy: { opacity: { duration: 200, easing: 'linear' } },
        timing: { duration: 1000, easing: 'linear' },
      },
    );
    freeze(handle, 0.6);
    handle.reverse();
    handle.seek(900);

    const opacity = target
      .getAnimations()
      .find((animation) => writes(animation, 'opacity'));
    expect(Number(opacity?.currentTime)).toBeCloseTo(900, 0);
    expect(px(target, 'translate')).toBeCloseTo(90, 0);
  });

  it('S11: a play finished and reversed in the same task is not ended by that finish', async () => {
    const handle = animateStyle(target, [{ opacity: 0.2 }, { opacity: 0.8 }], {
      timing: { duration: 1000, easing: 'linear' },
    });
    handle.seek(handle.delay + handle.duration);
    handle.reverse();
    let settled = false;
    void handle.finished.then(() => {
      settled = true;
    });
    // The callbacks of the finish it reversed are queued: they run before the test goes on.
    await Promise.resolve();
    await Promise.resolve();

    expect(settled).toBe(false);
    expect(parseFloat(getComputedStyle(target).opacity)).toBeCloseTo(0.8, 2);
    handle.seek(0);
    handle.play();
    expect(await handle.finished).toBe('finished');
    expect(getComputedStyle(target).opacity).toBe('0.2');
  });

  it('S11: reversed twice, a play ends on its last keyframe', async () => {
    const handle = animateStyle(target, [{ opacity: 0.2 }, { opacity: 0.8 }], {
      timing: { duration: 1000, easing: 'linear' },
    });
    freeze(handle, 0.4);
    handle.reverse();
    handle.seek(300);
    handle.reverse();
    expect(parseFloat(getComputedStyle(target).opacity)).toBeCloseTo(0.38, 2);
    handle.seek(500);
    expect(parseFloat(getComputedStyle(target).opacity)).toBeCloseTo(0.5, 2);
    handle.play();

    expect(await handle.finished).toBe('finished');
    expect(getComputedStyle(target).opacity).toBe('0.8');
  });

  it('S11: a loop reversed comes back to its first keyframe and ends', async () => {
    const handle = animateStyle(target, [{ opacity: 0.2 }, { opacity: 0.8 }], {
      timing: { duration: 1000, easing: 'linear' },
      iterations: Infinity,
    });
    freeze(handle, 2.5);
    expect(() => handle.reverse()).not.toThrow();
    handle.seek(0);
    handle.play();

    expect(await handle.finished).toBe('finished');
    expect(getComputedStyle(target).opacity).toBe('0.2');
  });

  it('S11: reverse() in the task of the call ends the play on its first keyframe, and after the end it does nothing', async () => {
    const handle = animateStyle(target, [{ opacity: 0.2 }, { opacity: 0.8 }], {
      timing: { duration: 40, easing: 'linear' },
    });
    handle.reverse();
    expect(await handle.finished).toBe('finished');
    expect(getComputedStyle(target).opacity).toBe('0.2');

    const ended = mountElement();
    const after = animateStyle(ended, [{ opacity: 0.2 }, { opacity: 0.8 }], {
      timing: { duration: 40, easing: 'linear' },
    });
    expect(await after.finished).toBe('finished');
    after.reverse();
    await nextFrame();
    await nextFrame();
    expect(getComputedStyle(ended).opacity).toBe('0.8');
    expect(ended.getAnimations()).toHaveLength(1);

    const once = mountElement();
    const atOnce = animateStyle(once, [{ opacity: 0.2 }, { opacity: 0.8 }], {
      atOnce: true,
    });
    expect(await atOnce.finished).toBe('finished');
    atOnce.reverse();
    await nextFrame();
    await nextFrame();
    expect(getComputedStyle(once).opacity).toBe('0.8');
    expect(once.getAnimations()).toHaveLength(1);
  });
});

describe('createSpring', () => {
  it('moves a number to its target, and reports the rest on it once', async () => {
    const updates: number[] = [];
    const onRest = vi.fn();
    const arrived = new Promise<number>((resolve) =>
      onRest.mockImplementation(resolve),
    );
    const spring = track(
      createSpring(0, { onUpdate: (value) => updates.push(value), onRest }),
    );
    spring.to(100);
    expect(await arrived).toBe(100);
    expect(onRest).toHaveBeenCalledTimes(1);
    expect(spring.value).toBe(100);
    expect(spring.velocity).toBe(0);
    expect(updates.length).toBeGreaterThan(1);
    expect(updates.at(-1)).toBe(100);
  });

  it('keeps its velocity when the target changes mid-move', async () => {
    let onFrame: ((value: number) => void) | undefined;
    let onMoving: ((value: number) => void) | undefined;
    const moving = new Promise<number>((resolve) => {
      onMoving = resolve;
    });
    const spring = track(
      createSpring(0, {
        onUpdate: (value) => {
          onFrame?.(value);
          if (value > 5) onMoving?.(value);
        },
      }),
    );
    spring.to(100);
    expect(await moving).toBeLessThan(50);
    const before = spring.value;
    spring.to(50);
    expect(spring.velocity).toBeGreaterThan(0);
    const next = new Promise<number>((resolve) => {
      onFrame = resolve;
    });
    expect(await next).toBeGreaterThan(before);
  });

  it('stops where it is, at rest', async () => {
    let onMoving: ((value: number) => void) | undefined;
    const moving = new Promise<number>((resolve) => {
      onMoving = resolve;
    });
    const spring = track(
      createSpring(0, {
        onUpdate: (value) => {
          if (value > 5) onMoving?.(value);
        },
      }),
    );
    spring.to(100);
    const seen = await moving;
    spring.stop();
    expect(spring.value).toBe(seen);
    expect(spring.velocity).toBe(0);
  });

  it('reaches its target at once under reduced motion', () => {
    document.documentElement.dataset.motionPolicy = 'reduce';
    const onUpdate = vi.fn();
    const onRest = vi.fn();
    const spring = track(createSpring(0, { onUpdate, onRest }));
    spring.to(100);
    expect(spring.value).toBe(100);
    expect(spring.velocity).toBe(0);
    expect(onUpdate).toHaveBeenLastCalledWith(100);
    expect(onRest).toHaveBeenCalledWith(100);
  });

  it('reaches its target at once when --udx-motion is none on the document', () => {
    document.documentElement.style.setProperty('--udx-motion', 'none');
    const onRest = vi.fn();
    const spring = track(
      createSpring(0, { onUpdate: () => undefined, onRest }),
    );
    spring.to(40);
    expect(spring.value).toBe(40);
    expect(onRest).toHaveBeenCalledWith(40);
  });
});

it.each<[number, number]>([
  [0.5, 50],
  [1, 100],
  [2, 200],
])(
  'multiplies the delay of animateStyle by the motion scale %s, as its duration',
  (scale, expected) => {
    target.style.setProperty('--udx-motion-scale', String(scale));
    const handle = animateStyle(
      target,
      { opacity: 0.5 },
      { delay: 100, timing: { duration: 1000, easing: 'linear' } },
    );
    expect(handle.delay).toBe(expected);
    expect(handle.duration).toBe(1000 * scale);
    expect(target.getAnimations()[0].effect?.getTiming().delay).toBe(expected);
    handle.cancel();
  },
);
