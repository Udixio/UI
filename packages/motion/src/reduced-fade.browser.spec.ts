import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import './index.js';
import { animateStyle } from './animate.js';
import { attach, getBinding, type Attachment } from './attach.js';
import { defineMotion } from './define-motion.js';
import { defineTrigger } from './trigger.js';

// The reduced fade under the reduced policy, with `motion.css` loaded as a page loads it. The policy sets the stylesheet's
// `--udx-motion-scale` to 0 on the root, and a fade still lasts its effects spring: the scale does not reach it (ruling R1,
// spec §3.1.4). Each test reads the durations of the animations the element runs, not only its final frame.

defineMotion('fade-rise', {
  keyframes: [
    { opacity: 0, y: 24 },
    { opacity: 1, y: 0 },
  ],
  reduced: 'fade',
  delay: 200,
});
defineMotion('fade-lift', {
  keyframes: [{ opacity: 0.2 }, { opacity: 1 }],
  reduced: 'fade',
  delay: 200,
});
defineTrigger('fade-ping', {
  contract: 'event',
  watch(element, fire) {
    const onPing = () => fire();
    element.addEventListener('ping', onPing);
    return () => element.removeEventListener('ping', onPing);
  },
});
defineTrigger('fade-toggle', {
  contract: 'state',
  watch(element, set) {
    const on = () => set(true);
    const off = () => set(false);
    element.addEventListener('toggle-on', on);
    element.addEventListener('toggle-off', off);
    return () => {
      element.removeEventListener('toggle-on', on);
      element.removeEventListener('toggle-off', off);
    };
  },
});

let root: HTMLElement;
let stylesheet: HTMLLinkElement | undefined;
const made: Attachment[] = [];

/** Keeps an attachment the test made, so that it is detached after the test. */
function attached<T extends Attachment>(attachment: T): T {
  made.push(attachment);
  return attachment;
}

/** An element in the page, under the root of the test. */
function element(): HTMLElement {
  const el = document.createElement('div');
  root.append(el);
  return el;
}

/** Loads `motion.css` into the page, and resolves once it has loaded. */
async function loadMotionCss(): Promise<HTMLLinkElement> {
  const style = document.createElement('link');
  style.rel = 'stylesheet';
  style.href = '/motion.css';
  await new Promise<void>((resolve, reject) => {
    const fail = () => {
      clearTimeout(timer);
      style.remove();
      reject(new Error('stylesheet failed to load'));
    };
    const timer = setTimeout(fail, 4000);
    style.onload = () => {
      clearTimeout(timer);
      resolve();
    };
    style.onerror = fail;
    document.head.append(style);
  });
  return style;
}

/** The timing of each animation the element runs, in ms: its duration and its delay. */
function timingsOf(el: Element): { duration: number; delay: number }[] {
  return el.getAnimations().map((animation) => {
    const timing = animation.effect?.getTiming();
    return { duration: Number(timing?.duration), delay: Number(timing?.delay) };
  });
}

/** The animations the element runs over time: those with a duration above 0. */
function overTime(el: Element): { duration: number; delay: number }[] {
  return timingsOf(el).filter((timing) => timing.duration > 0);
}

beforeEach(async () => {
  root = document.createElement('div');
  document.body.append(root);
  stylesheet = await loadMotionCss();
});

afterEach(() => {
  for (const attachment of made.splice(0)) attachment.detach();
  root.remove();
  stylesheet?.remove();
  document.documentElement.removeAttribute('data-motion-policy');
});

describe('a reduced fade under the reduced policy', () => {
  it('an event lasts more than 0 ms, with no delay', () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const el = element();
    attached(attach(el, { triggers: { 'fade-ping': 'fade-rise' } }));
    el.dispatchEvent(new Event('ping'));
    expect(overTime(el).length).toBeGreaterThan(0);
    expect(timingsOf(el).every((timing) => timing.delay === 0)).toBe(true);
  });

  it('a presence exit lasts more than 0 ms, with no delay', async () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const el = element();
    const attachment = attached(attach(el, { presence: 'fade-rise' }));
    await getBinding(el, 'presence')?.handle?.finished;
    const exit = attachment.setPresent(false);
    expect(overTime(el).length).toBeGreaterThan(0);
    expect(timingsOf(el).every((timing) => timing.delay === 0)).toBe(true);
    await exit;
  });

  it('a state lasts more than 0 ms, with no delay', () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const el = element();
    attached(attach(el, { triggers: { 'fade-toggle': 'fade-lift' } }));
    el.dispatchEvent(new Event('toggle-on'));
    expect(overTime(el).length).toBeGreaterThan(0);
    expect(timingsOf(el).every((timing) => timing.delay === 0)).toBe(true);
  });

  it('under --udx-motion: none gives no animation to an event', () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const el = element();
    el.style.setProperty('--udx-motion', 'none');
    attached(attach(el, { triggers: { 'fade-ping': 'fade-rise' } }));
    el.dispatchEvent(new Event('ping'));
    expect(overTime(el)).toEqual([]);
    expect(getComputedStyle(el).opacity).toBe('1');
  });

  it('under --udx-motion: none gives no animation to a manual play', () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const el = element();
    el.style.setProperty('--udx-motion', 'none');
    attached(attach(el, {})).play({
      keyframes: [
        { opacity: 0, y: 24 },
        { opacity: 1, y: 0 },
      ],
      reduced: 'fade',
    });
    expect(overTime(el)).toEqual([]);
    expect(getComputedStyle(el).opacity).toBe('1');
  });
});

describe('a reduced fade with the policy off', () => {
  it('an author scale of 0 gives no animation: the fade is its end frame', () => {
    const el = element();
    el.style.setProperty('--udx-motion-scale', '0');
    attached(attach(el, { triggers: { 'fade-ping': 'fade-rise' } }));
    el.dispatchEvent(new Event('ping'));
    expect(overTime(el)).toEqual([]);
    expect(getComputedStyle(el).opacity).toBe('1');
  });
});

describe('a reduced fade that repeats, under the reduced policy', () => {
  // The motion of the spec: the opacity dims and comes back while x moves 100 px. Reduced, only the opacity moves, on the
  // motion's own timing, and x is set at once to the frame the play ends on (the end, §3.1.4).
  const motion = [
    { opacity: 1, x: 0 },
    { opacity: 0.4, x: 100 },
  ];
  const timing = { duration: 300, easing: 'linear' } as const;

  /** The properties the keyframes of an animation write, the timing keys left out. */
  function writtenBy(animation: Animation): string[] {
    const keys = (animation.effect as KeyframeEffect)
      .getKeyframes()
      .flatMap((frame) => Object.keys(frame));
    return [...new Set(keys)]
      .filter(
        (key) =>
          !['offset', 'easing', 'composite', 'computedOffset'].includes(key),
      )
      .sort();
  }

  /** The animations of the element that run now: a loop, or a fade over time. */
  function running(el: Element): Animation[] {
    return el
      .getAnimations()
      .filter((animation) => animation.playState === 'running');
  }

  it('repeats the opacity on the motion timing as one loop, and sets x at once', () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const el = element();
    const handle = animateStyle(el, motion, {
      timing,
      iterations: Infinity,
      reduced: 'fade',
    });
    const [loop] = running(el);
    expect(loop, 'one loop runs').toBeDefined();
    expect(writtenBy(loop)).toEqual(['opacity']);
    expect(loop.effect?.getComputedTiming()).toMatchObject({
      duration: 300,
      iterations: Infinity,
      easing: 'linear',
    });
    expect(getComputedStyle(el).translate).toBe('100px');
    handle.cancel();
  });

  it('the handle of the loop pauses, plays and cancels as any play does', async () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const el = element();
    const handle = animateStyle(el, motion, {
      timing,
      iterations: Infinity,
      reduced: 'fade',
    });
    handle.pause();
    expect(running(el)).toEqual([]);
    expect(
      el.getAnimations().map((animation) => animation.playState),
    ).toContain('paused');
    handle.play();
    expect(running(el)).toHaveLength(1);
    handle.cancel();
    expect(await handle.finished).toBe('cancelled');
    // Cancelling removes the loop, so the opacity is the element's own again. The frame that x was set to at once is not an
    // animation: it stays on the element after the cancel, at the end frame of the motion (100 px), as a play keeps the frame it set.
    expect(
      el
        .getAnimations()
        .filter((animation) => writtenBy(animation).includes('opacity')),
    ).toEqual([]);
    expect(getComputedStyle(el).opacity).toBe('1');
    expect(getComputedStyle(el).translate).toBe('100px');
  });

  it('keeps the offsets the motion writes on its opacity keyframes, though the frame without opacity is dropped', () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const el = element();
    animateStyle(
      el,
      [{ opacity: 1 }, { x: 5 }, { opacity: 0.4 }, { opacity: 1 }],
      { timing, iterations: Infinity, reduced: 'fade' },
    );
    const [loop] = running(el);
    const frames = (loop.effect as KeyframeEffect).getKeyframes();
    // The frame without opacity still takes its third of the cycle, so the dimmed frame sits at 2/3 of it, not at the middle.
    // `computedOffset` is where the engine places each frame, whether the motion wrote its offset or left it to the spacing.
    expect(frames.map((frame) => Number(frame.opacity))).toEqual([1, 0.4, 1]);
    [0, 2 / 3, 1].forEach((expected, index) =>
      expect(frames[index].computedOffset).toBeCloseTo(expected, 6),
    );
  });

  it('a finite repeat that alternates sets x to the frame its play ends on: the first when the count is even, the last when it is odd', () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    for (const [iterations, end] of [
      [2, '0px'],
      [3, '100px'],
    ] as const) {
      const el = element();
      animateStyle(el, motion, {
        timing,
        iterations,
        alternate: true,
        reduced: 'fade',
      });
      const [loop] = running(el);
      expect(loop.effect?.getComputedTiming()).toMatchObject({
        duration: 300,
        iterations,
        direction: 'alternate',
      });
      expect(writtenBy(loop)).toEqual(['opacity']);
      expect(getComputedStyle(el).translate).toBe(end);
    }
  });

  it('a one-shot fade is unchanged: it plays once, on the effects spring, not on the motion timing', async () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const el = element();
    const handle = animateStyle(el, motion, { timing, reduced: 'fade' });
    const [fade] = overTime(el);
    expect(overTime(el)).toHaveLength(1);
    expect(fade.duration).not.toBe(300);
    const [animation] = running(el);
    expect(animation.effect?.getComputedTiming().iterations).toBe(1);
    expect(writtenBy(animation)).toEqual(['opacity']);
    expect(await handle.finished).toBe('finished');
    expect(getComputedStyle(el).translate).toBe('100px');
  });

  it('under --udx-motion: none it plays no animation over time, and shows its end frame at once', () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const el = element();
    el.style.setProperty('--udx-motion', 'none');
    animateStyle(el, motion, { timing, iterations: Infinity, reduced: 'fade' });
    expect(overTime(el)).toEqual([]);
    expect(getComputedStyle(el).opacity).toBe('0.4');
  });

  it('with a scale of 0 and the policy off it plays no animation over time, and shows its end frame at once', () => {
    const el = element();
    el.style.setProperty('--udx-motion-scale', '0');
    animateStyle(el, motion, { timing, iterations: Infinity, reduced: 'fade' });
    expect(overTime(el)).toEqual([]);
    expect(getComputedStyle(el).opacity).toBe('0.4');
  });

  it('a motion that names no opacity keeps the one fade it had, which plays once', () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const el = element();
    animateStyle(el, [{ y: 24 }, { y: 0 }], {
      timing,
      iterations: Infinity,
      reduced: 'fade',
    });
    const fades = overTime(el);
    expect(fades).toHaveLength(1);
    expect(
      running(el).map(
        (animation) => animation.effect?.getComputedTiming().iterations,
      ),
    ).toEqual([1]);
  });
});
