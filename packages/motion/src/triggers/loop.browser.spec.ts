/**
 * The `loop` trigger of the engine (spec §3.8, cases L1 to L4): a motion that repeats for ever, as a driver over its period, on the
 * registry of claims. It rests while it is out of view, while the tab is hidden and while `paused`; it shows nothing under reduced
 * motion, under `--udx-motion: none` and at a scale of 0; a bare loop plays, its handle pauses and plays it; and it reports an opacity
 * that flashes more than three times a second (WCAG 2.3.1).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { animateStyle } from '../animate.js';
import {
  attach,
  getBinding,
  type Attached,
  type AttachOptions,
  type Attachment,
} from '../attach.js';
import { defineMotion } from '../define-motion.js';
import '../driver-entry.js';
import { connectMotion } from '../connect.js';
import { spin } from '../presets.js';
import { curveOracle, expectFollows } from '../test-utils/oracle.js';

// A hover that turns the element to 45 degrees in one millisecond, and holds there while the pointer is over it.
// The legacy loop this spec binds, defined here in the old model's writing under its name: rotate left the presets with commit fb4ad31c.
defineMotion('rotate', {
  keyframes: [{ rotate: 0 }, { rotate: 360 }],
  timing: { duration: 'duration.extraLong4', easing: 'easing.linear' },
});

defineMotion('loop-hover-tilt', {
  keyframes: { rotate: 45 },
  timing: { duration: 1, easing: 'linear' },
});

// A hover that lifts the element to 1.04 in one millisecond, and holds there while the pointer is over it.
defineMotion('loop-hover-lift', {
  keyframes: { scale: 1.04 },
  timing: { duration: 1, easing: 'linear' },
});

// A pulse of one second, linear, from 1 to 1.1: at 250 ms it reads 1.025.
const pulse = defineMotion('loop-pulse', {
  keyframes: [{ scale: 1 }, { scale: 1.1 }],
  timing: { duration: 1000, easing: 'linear' },
});

/** The next animation frame. */
const nextFrame = (): Promise<void> =>
  new Promise((resolve) => requestAnimationFrame(() => resolve()));

/** Two frames: the observer has reported, and a change has been applied. */
const twoFrames = async (): Promise<void> => {
  await nextFrame();
  await nextFrame();
};

let page: HTMLElement;
let parking: HTMLElement;
const made: Attachment[] = [];

beforeEach(async () => {
  page = document.createElement('div');
  document.body.append(page);
  window.scrollTo(0, 0);
  // The pointer rests on a corner that no element of a test covers, so that no test starts over a stale hover.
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
  page.remove();
  window.scrollTo(0, 0);
  delete document.documentElement.dataset.motionPolicy;
  vi.restoreAllMocks();
});

/** An element of the page, which the test attaches its triggers to. */
function element(): HTMLElement {
  const el = document.createElement('div');
  // A box of its own, so that the pointer can reach it.
  el.style.width = '40px';
  el.style.height = '40px';
  page.append(el);
  return el;
}

/** An element between two spacers of 200vh: out of view while the page is at its top, and scrollable to the top of the view. */
function belowView(): HTMLElement {
  const spacer = (): HTMLElement => {
    const block = document.createElement('div');
    block.style.height = '200vh';
    return block;
  };
  page.append(spacer());
  const el = element();
  page.append(spacer());
  return el;
}

/** Attaches the triggers of an element, and keeps the attachment, which the cleanup detaches. */
function attached(
  el: HTMLElement,
  what: Attached,
  options: AttachOptions = {},
): Attachment {
  const attachment = attach(el, what, options);
  made.push(attachment);
  return attachment;
}

/** Scrolls the document so that the element is at the top of the viewport. */
function scrollToTop(el: Element): void {
  window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY);
}

/** The play state of the first animation of an element. */
function playStateOf(el: Element): string | undefined {
  return el.getAnimations()[0]?.playState;
}

/** The current time of the first animation of an element, in milliseconds. */
function currentTimeOf(el: Element): number {
  return Number(el.getAnimations()[0]?.currentTime);
}

/** The timing of the first animation of an element. */
function timingOf(el: Element): EffectTiming {
  return (el.getAnimations()[0].effect as KeyframeEffect).getTiming();
}

/** Whether a scale is the one expected, to a thousandth. */
const nearScale = (value: number, expected: number): boolean =>
  Math.abs(value - expected) < 0.001;

/** Polls each animation frame until the check holds, for at most 240 frames: a state settles over frames, not at a known instant. */
async function until(check: () => boolean): Promise<boolean> {
  for (let frame = 0; frame < 240; frame++) {
    if (check()) return true;
    await nextFrame();
  }
  return check();
}

/** Whether a rotation is the one expected, to a twentieth of a degree. */
const nearRotation = (value: number, expected: number): boolean =>
  Math.abs(value - expected) < 0.05;

/** The rotation of an element, in degrees, as its computed style shows it. */
function rotationOf(el: Element): number {
  const value = getComputedStyle(el).rotate;
  return value === 'none' ? 0 : Number.parseFloat(value);
}

/** The scale of an element, as its computed style shows it. */
function scaleOf(el: Element): number {
  const value = getComputedStyle(el).scale;
  return value === 'none' ? 1 : Number.parseFloat(value);
}

/** The development reports of the loop trigger that a spy of `console.warn` has received. */
function loopReports(warn: { mock: { calls: unknown[][] } }): string[] {
  return warn.mock.calls
    .map(([message]) => String(message))
    .filter((message) => message.includes('A loop needs'));
}

/** The flash reports of a loop that a spy of `console.warn` has received. */
function flashReports(warn: { mock: { calls: unknown[][] } }): string[] {
  return warn.mock.calls
    .map(([message]) => String(message))
    .filter((message) => message.includes('WCAG 2.3.1'));
}

describe('the loop trigger, on the registry of claims', () => {
  it('L1: a loop of spin shows 90 degrees at a quarter of its period, by the oracle', () => {
    const el = element();
    attached(el, { loop: { motion: spin, paused: false } });
    // A linear turn of 1000 ms: 360 degrees, so 90 degrees at 250 ms.
    expectFollows(
      el,
      'rotate',
      curveOracle(
        { duration: 1000, points: [0, 0, 1, 1] },
        { from: 0, to: 360 },
      ),
      [250],
      0.5,
    );
  });

  it('L1: paused set stops it where it is, and unset it goes on from there', async () => {
    const el = element();
    const attachment = attached(el, { loop: { motion: spin, paused: false } });
    await twoFrames();
    expect(playStateOf(el)).toBe('running');

    attachment.update({ loop: { motion: spin, paused: true } });
    const stopped = currentTimeOf(el);
    await twoFrames();
    expect(playStateOf(el)).toBe('paused');
    expect(currentTimeOf(el)).toBe(stopped);

    attachment.update({ loop: { motion: spin, paused: false } });
    expect(playStateOf(el)).toBe('running');
    await twoFrames();
    expect(currentTimeOf(el)).toBeGreaterThan(stopped);
  });

  it('L1: a change of paused keeps a held hover', async () => {
    const el = element();
    const attachment = attached(el, {
      hover: 'loop-hover-tilt',
      loop: { motion: spin, paused: true },
    });
    // Paused, the loop stands still, so that the pointer can reach the element.
    await userEvent.hover(el);
    expect(await until(() => nearRotation(rotationOf(el), 45))).toBe(true);

    attachment.update({
      hover: 'loop-hover-tilt',
      loop: { motion: spin, paused: false },
    });
    await twoFrames();
    expect(attachment.binding('hover')?.active).toBe(true);
    expect(nearRotation(rotationOf(el), 45)).toBe(true);
  });

  it('a hover on rotate covers the loop and returns to it live', async () => {
    const el = element();
    attached(el, {
      hover: 'loop-hover-tilt',
      loop: { motion: spin, paused: true },
    });
    // Paused at 250 ms, the loop shows 90 degrees.
    el.getAnimations()[0].currentTime = 250;
    await twoFrames();
    expect(nearRotation(rotationOf(el), 90)).toBe(true);

    await userEvent.hover(el);
    expect(await until(() => nearRotation(rotationOf(el), 45))).toBe(true);

    await userEvent.hover(parking);
    expect(await until(() => nearRotation(rotationOf(el), 90))).toBe(true);
  });

  it('L1: a change of paused keeps a held hover on scale', async () => {
    const el = element();
    const attachment = attached(el, {
      hover: 'loop-hover-lift',
      loop: { motion: pulse, paused: true },
    });
    await userEvent.hover(el);
    expect(await until(() => nearScale(scaleOf(el), 1.04))).toBe(true);

    attachment.update({
      hover: 'loop-hover-lift',
      loop: { motion: pulse, paused: false },
    });
    await twoFrames();
    expect(attachment.binding('hover')?.active).toBe(true);
    expect(nearScale(scaleOf(el), 1.04)).toBe(true);
  });

  it('a hover on scale covers a loop of its own property, and its release returns to the loop where it is', async () => {
    const el = element();
    attached(el, {
      hover: 'loop-hover-lift',
      loop: { motion: pulse, paused: true },
    });
    // Paused at 250 ms, the loop shows 1.025.
    el.getAnimations()[0].currentTime = 250;
    await twoFrames();
    expect(nearScale(scaleOf(el), 1.025)).toBe(true);

    await userEvent.hover(el);
    expect(await until(() => nearScale(scaleOf(el), 1.04))).toBe(true);

    await userEvent.hover(parking);
    expect(await until(() => nearScale(scaleOf(el), 1.025))).toBe(true);
  });

  it('L2: it rests out of view, and plays again when it comes into view', async () => {
    const el = belowView();
    attached(el, { loop: { motion: spin, paused: false } });
    await twoFrames();
    expect(playStateOf(el)).toBe('paused');

    scrollToTop(el);
    await twoFrames();
    expect(playStateOf(el)).toBe('running');
  });

  it('L2: it rests while the tab is hidden, and plays again when the tab is shown', async () => {
    const el = element();
    attached(el, { loop: { motion: spin, paused: false } });
    await twoFrames();
    expect(playStateOf(el)).toBe('running');

    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'hidden',
    });
    try {
      document.dispatchEvent(new Event('visibilitychange'));
      expect(playStateOf(el)).toBe('paused');
    } finally {
      delete (document as { visibilityState?: string }).visibilityState;
    }
    document.dispatchEvent(new Event('visibilitychange'));
    expect(playStateOf(el)).toBe('running');
  });

  it('L2: under reduced motion it shows nothing', async () => {
    document.documentElement.dataset.motionPolicy = 'reduce';
    const el = element();
    attached(el, { loop: { motion: spin, paused: false } });
    await twoFrames();
    expect(el.getAnimations()).toHaveLength(0);
    expect(getComputedStyle(el).rotate).toBe('none');
  });

  it('L2: under reduced motion turned on while it runs, it stops, and it runs again when that is turned off', async () => {
    const el = element();
    attached(el, { loop: { motion: spin, paused: false } });
    await twoFrames();
    expect(el.getAnimations()).toHaveLength(1);

    document.documentElement.dataset.motionPolicy = 'reduce';
    await twoFrames();
    expect(el.getAnimations()).toHaveLength(0);

    delete document.documentElement.dataset.motionPolicy;
    await twoFrames();
    expect(playStateOf(el)).toBe('running');
  });

  it('L2: with --udx-motion: none it shows nothing', async () => {
    const el = element();
    el.style.setProperty('--udx-motion', 'none');
    attached(el, { loop: { motion: spin, paused: false } });
    await twoFrames();
    expect(el.getAnimations()).toHaveLength(0);
  });

  it('L2: with a motion scale of 0 it shows nothing', async () => {
    const el = element();
    el.style.setProperty('--udx-motion-scale', '0');
    attached(el, { loop: { motion: spin, paused: false } });
    await twoFrames();
    expect(el.getAnimations()).toHaveLength(0);
  });

  it('L2: with a motion scale of 4 its period is four times longer', () => {
    const el = element();
    el.style.setProperty('--udx-motion-scale', '4');
    attached(el, { loop: { motion: spin, paused: false } });
    expect(timingOf(el).duration).toBe(4000);
    expect(timingOf(el).iterations).toBe(Infinity);
  });

  it('a loop with a timing of 600 ms has a period of 600 ms', () => {
    const el = element();
    attached(el, {
      loop: {
        motion: {
          keyframes: [{ rotate: 0 }, { rotate: 360 }],
          timing: { duration: 600, easing: 'linear' },
        },
        paused: false,
      },
    });
    expect(timingOf(el).duration).toBe(600);
  });

  it('a loop with no timing takes the easing of a keyframe: it runs on its default curve', () => {
    const el = element();
    attached(el, {
      loop: {
        keyframes: [
          { scale: 1, easing: 'steps(1, end)' },
          { scale: 2, offset: 0.5 },
          { scale: 1 },
        ],
      },
    });
    const [animation] = el.getAnimations();
    animation.pause();
    animation.currentTime = 250;
    expect(getComputedStyle(el).scale).toBe('1');
    animation.currentTime = 750;
    expect(nearScale(Number(getComputedStyle(el).scale), 1.5)).toBe(true);
  });

  it('a spring-timed loop has the settle duration of its spring: 924 ms for a stiffness of 100 and a damping ratio of 1', () => {
    // The first millisecond at which the envelope e^(-10t) (1 + 10t) of the spring is within 0.001 of rest (springSettleTime).
    const el = element();
    attached(el, {
      loop: {
        motion: {
          keyframes: [{ rotate: 0 }, { rotate: 360 }],
          timing: { stiffness: 100, dampingRatio: 1 },
        },
        paused: false,
      },
    });
    expect(timingOf(el).duration).toBeCloseTo(924, 0);
  });

  it('a bare loop plays: its motion alone attaches it, and it runs', async () => {
    const el = element();
    attached(el, { loop: spin });
    await twoFrames();
    expect(playStateOf(el)).toBe('running');
  });

  it('a loop given paused is held while paused is true, and runs when it is false', async () => {
    const el = element();
    const attachment = attached(el, { loop: { motion: spin, paused: true } });
    await twoFrames();
    expect(playStateOf(el)).toBe('paused');
    attachment.update({ loop: { motion: spin, paused: false } });
    await twoFrames();
    expect(playStateOf(el)).toBe('running');
  });

  it('the handle of the loop pauses it, and plays it again', async () => {
    const el = element();
    attached(el, { loop: { motion: spin } });
    const handle = getBinding(el, 'loop')!.handle!;
    await twoFrames();
    expect(playStateOf(el)).toBe('running');
    handle.pause();
    await twoFrames();
    expect(playStateOf(el)).toBe('paused');
    handle.play();
    await twoFrames();
    expect(playStateOf(el)).toBe('running');
  });

  it('a change of paused after a call of the handle wins, and a read of the same value does not undo the call', async () => {
    const el = element();
    const attachment = attached(el, { loop: { motion: spin, paused: true } });
    const handle = getBinding(el, 'loop')!.handle!;
    await twoFrames();
    expect(playStateOf(el)).toBe('paused');
    handle.play();
    await twoFrames();
    expect(playStateOf(el)).toBe('running');
    // The same value, read again at a render, leaves the call of the handle in place.
    attachment.update({ loop: { motion: spin, paused: true } });
    await twoFrames();
    expect(playStateOf(el)).toBe('running');
    handle.pause();
    await twoFrames();
    expect(playStateOf(el)).toBe('paused');
    // A change of the option applies after the call of the handle.
    attachment.update({ loop: { motion: spin, paused: false } });
    await twoFrames();
    expect(playStateOf(el)).toBe('running');
  });

  it('under reduced motion the handle plays nothing: the loop shows nothing', async () => {
    document.documentElement.dataset.motionPolicy = 'reduce';
    const el = element();
    attached(el, { loop: spin });
    getBinding(el, 'loop')!.handle!.play();
    await twoFrames();
    expect(el.getAnimations()).toHaveLength(0);
  });

  it('from HTML: data-motion-loop="spin" alone plays the loop, and reports nothing', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const host = document.createElement('div');
    document.body.append(host);
    const disconnect = connectMotion({ root: host, development: true });
    try {
      const el = document.createElement('span');
      el.setAttribute('data-motion-loop', 'spin');
      host.append(el);
      // The view comes from an observer that reports a frame or more later: wait for the state, not for a count of frames.
      expect(await until(() => playStateOf(el) === 'running')).toBe(true);
      expect(loopReports(warn)).toHaveLength(0);
    } finally {
      disconnect();
      host.remove();
    }
  });

  it('L4: a loop whose opacity flashes four times a second is reported once', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const el = element();
    attached(
      el,
      {
        loop: {
          motion: {
            keyframes: [{ opacity: 1 }, { opacity: 0 }, { opacity: 1 }],
            timing: { duration: 250, easing: 'linear' },
          },
          paused: false,
        },
      },
      { development: true },
    );
    expect(flashReports(warn)).toHaveLength(1);

    // A loop that starts again, under reduced motion turned on and off, is not reported a second time.
    document.documentElement.dataset.motionPolicy = 'reduce';
    await twoFrames();
    delete document.documentElement.dataset.motionPolicy;
    await twoFrames();
    expect(flashReports(warn)).toHaveLength(1);
  });

  it('a loop of three flashes a second or fewer is not reported', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const el = element();
    attached(
      el,
      {
        loop: {
          motion: {
            keyframes: [{ opacity: 1 }, { opacity: 0 }, { opacity: 1 }],
            timing: { duration: 1000 / 3, easing: 'linear' },
          },
          paused: false,
        },
      },
      { development: true },
    );
    expect(flashReports(warn)).toHaveLength(0);
  });

  it('a loop shows nothing under reduced motion, whether or not it is paused, and changes no reduced form', async () => {
    document.documentElement.dataset.motionPolicy = 'reduce';
    const el = element();
    attached(el, { loop: spin });
    await twoFrames();
    expect(el.getAnimations()).toHaveLength(0);
    expect(getComputedStyle(el).rotate).toBe('none');
  });

  it('a loop that only turns, at a cycle of 100 ms, is not reported: a flash is a change of opacity', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const el = element();
    attached(
      el,
      {
        loop: {
          motion: {
            keyframes: [{ rotate: 0 }, { rotate: 360 }],
            timing: { duration: 100, easing: 'linear' },
          },
          paused: false,
        },
      },
      { development: true },
    );
    expect(flashReports(warn)).toHaveLength(0);
  });

  it('getAnimations() is empty after detach', async () => {
    const el = element();
    const attachment = attached(el, { loop: { motion: spin, paused: false } });
    await twoFrames();
    expect(el.getAnimations()).toHaveLength(1);
    attachment.detach();
    expect(el.getAnimations()).toHaveLength(0);
    expect(getComputedStyle(el).rotate).toBe('none');
  });
});

describe('the loop trigger: a loop that joins a view', () => {
  it('a loop that joins a view already watched is paused while the view is out of view', async () => {
    // Two boxes in a track of 80 px below the fold: the second loop joins the view the first one watches.
    const spacer = document.createElement('div');
    spacer.style.height = '200vh';
    page.append(spacer);
    const track = document.createElement('div');
    track.style.overflow = 'hidden';
    track.style.height = '80px';
    page.append(track);
    const inTrack = (): HTMLElement => {
      const el = document.createElement('div');
      el.style.width = '40px';
      el.style.height = '40px';
      track.append(el);
      return el;
    };
    const first = inTrack();
    attached(first, { loop: { motion: spin, paused: false } });
    await twoFrames();
    expect(playStateOf(first)).toBe('paused');

    const second = inTrack();
    attached(second, { loop: { motion: spin, paused: false } });
    await twoFrames();
    expect(playStateOf(second)).toBe('paused');
  });
});

// A slower spin than `spin`: a test changes the motion of a loop to it, which rebinds the loop.
const slowSpin = defineMotion('loop-slow-spin', {
  keyframes: [{ rotate: 0 }, { rotate: 360 }],
  timing: { duration: 2000, easing: 'linear' },
});

describe('the loop trigger: paused set and unset after the attach', () => {
  it('a loop attached bare plays, is held when an update gives paused, and plays again when paused is taken away', async () => {
    const el = element();
    const attachment = attached(el, { loop: spin });
    await twoFrames();
    expect(playStateOf(el)).toBe('running');

    attachment.update({ loop: { motion: spin, paused: true } });
    await twoFrames();
    expect(playStateOf(el)).toBe('paused');

    attachment.update({ loop: spin });
    await twoFrames();
    expect(playStateOf(el)).toBe('running');
  });

  it('from HTML, data-motion-loop-paused holds a bare loop while it is "true", and runs it when it is "false"', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const host = document.createElement('div');
    document.body.append(host);
    const disconnect = connectMotion({ root: host, development: true });
    try {
      const el = document.createElement('span');
      el.setAttribute('data-motion-loop', 'spin');
      el.setAttribute('data-motion-loop-paused', 'true');
      host.append(el);
      await twoFrames();
      expect(playStateOf(el)).toBe('paused');

      el.setAttribute('data-motion-loop-paused', 'false');
      await twoFrames();
      expect(playStateOf(el)).toBe('running');
    } finally {
      disconnect();
      host.remove();
    }
  });
});

describe('the loop trigger: its handle, out of view, reduced motion and detach', () => {
  it('before the loop is bound there is no binding to pause, and a bare loop has a handle at once', () => {
    const el = element();
    expect(getBinding(el, 'loop')).toBeUndefined();
    attached(el, { loop: spin });
    expect(getBinding(el, 'loop')?.handle).toBeTruthy();
  });

  it('a handle kept across a rebind is stale and does nothing: the binding read again holds the loop', async () => {
    const el = element();
    const attachment = attached(el, { loop: spin });
    await twoFrames();
    const stale = getBinding(el, 'loop')!.handle!;
    attachment.update({ loop: slowSpin });
    await twoFrames();
    const current = getBinding(el, 'loop')!.handle!;
    expect(current).not.toBe(stale);
    stale.pause();
    await twoFrames();
    expect(playStateOf(el)).toBe('running');
    current.pause();
    await twoFrames();
    expect(playStateOf(el)).toBe('paused');
  });

  it('pause and play while out of view keep the loop resting there, and it plays once it is in view', async () => {
    const el = belowView();
    attached(el, { loop: spin });
    const handle = getBinding(el, 'loop')!.handle!;
    await twoFrames();
    expect(playStateOf(el)).toBe('paused');
    handle.play();
    await twoFrames();
    expect(playStateOf(el)).toBe('paused');
    scrollToTop(el);
    await twoFrames();
    expect(playStateOf(el)).toBe('running');
    handle.pause();
    await twoFrames();
    expect(playStateOf(el)).toBe('paused');
  });

  it('a pause under reduced motion still holds the loop when the reduction is lifted', async () => {
    const el = element();
    attached(el, { loop: spin });
    const handle = getBinding(el, 'loop')!.handle!;
    await twoFrames();
    document.documentElement.dataset.motionPolicy = 'reduce';
    await twoFrames();
    handle.pause();
    await twoFrames();
    expect(el.getAnimations()).toHaveLength(0);
    delete document.documentElement.dataset.motionPolicy;
    await twoFrames();
    expect(playStateOf(el)).toBe('paused');
    handle.play();
    await twoFrames();
    expect(playStateOf(el)).toBe('running');
  });

  it('pause and play after detach do nothing and throw nothing', async () => {
    const el = element();
    const attachment = attached(el, { loop: spin });
    const handle = getBinding(el, 'loop')!.handle!;
    await twoFrames();
    attachment.detach();
    expect(() => {
      handle.pause();
      handle.play();
    }).not.toThrow();
    await twoFrames();
    expect(el.getAnimations()).toHaveLength(0);
  });
});

// The loop trigger's motion scale, its flashes, the views that clip it, a band, and a manual play.
defineMotion('loop-band', {
  keyframes: [{ x: '0%' }, { x: '-50%' }],
  timing: { duration: 20000, easing: 'linear' },
});

defineMotion('loop-clipped-thumb', {
  keyframes: [{ x: 0 }, { x: 240 }],
  timing: { duration: 4000, easing: 'linear' },
});

const STRIP = 200;

/** A track of two strips, each as wide as the box that clips it: the band, in the page. */
function band(): { track: HTMLElement; strips: [HTMLElement, HTMLElement] } {
  const track = document.createElement('div');
  track.style.cssText = 'display: flex; width: max-content;';
  const strip = (): HTMLElement => {
    const el = document.createElement('div');
    el.style.cssText = `width: ${STRIP}px; height: 20px; flex: none;`;
    return el;
  };
  const strips: [HTMLElement, HTMLElement] = [strip(), strip()];
  track.append(...strips);
  page.append(track);
  return { track, strips };
}

/** A spacer of 200vh: an element placed after one is out of view at load, and scrollable to the top of the view. */
function spacer(): HTMLElement {
  const block = document.createElement('div');
  block.style.height = '200vh';
  return block;
}

/** A track of 200 px that clips its content, with a 40 px thumb placed entirely outside it, to the left. */
function clippedTrack(): { track: HTMLElement; thumb: HTMLElement } {
  const track = document.createElement('div');
  track.style.cssText =
    'position: relative; width: 200px; height: 8px; overflow: hidden;';
  const thumb = document.createElement('div');
  thumb.style.cssText =
    'position: absolute; top: 0; left: -60px; width: 40px; height: 8px;';
  track.append(thumb);
  return { track, thumb };
}

defineMotion('loop-cloud-drift', {
  keyframes: [{ x: 0 }, { x: 80 }],
  timing: { duration: 4000, easing: 'linear' },
});

/** The width of a scene, in px. */
const SCENE = 200;

/** A scene that clips its content, a layer that fills it, and a cloud of 40 px in the layer, for a loop. */
function sceneWithLayer(): {
  scene: HTMLElement;
  layer: HTMLElement;
  cloud: HTMLElement;
} {
  const scene = document.createElement('div');
  scene.style.cssText = `position: relative; width: ${SCENE}px; height: 100px; overflow: hidden;`;
  const layer = document.createElement('div');
  layer.style.cssText = 'position: absolute; inset: 0;';
  const cloud = document.createElement('div');
  cloud.style.cssText = 'width: 40px; height: 40px;';
  layer.append(cloud);
  scene.append(layer);
  return { scene, layer, cloud };
}

/** The track between two spacers: out of view at load, and scrollable to the top of the viewport. */
function trackBetweenSpacers(track: HTMLElement): void {
  page.append(spacer(), track, spacer());
}

describe('the loop trigger: the motion scale, the flashes, the clipping views and a manual play', () => {
  it('the motion scale does not change the distances of a loop: at 0.5, a spin still turns a full turn in its first iteration', async () => {
    const el = element();
    el.style.setProperty('--udx-motion-scale', '0.5');
    attached(el, { loop: spin });
    await twoFrames();
    const [animation] = el.getAnimations();
    animation.pause();
    // Just before the end of the first iteration: at the end itself, the second iteration starts from 0.
    animation.currentTime = (timingOf(el).duration as number) - 1;
    expect(Math.abs(rotationOf(el) - 360)).toBeLessThanOrEqual(1);
  });

  it('the motion scale shortens the cycle of a flash: 600 ms at 0.5 is faster than three a second, and is reported', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const el = element();
    el.style.setProperty('--udx-motion-scale', '0.5');
    attached(
      el,
      {
        loop: {
          motion: {
            keyframes: [{ opacity: 1 }, { opacity: 0.2 }, { opacity: 1 }],
            timing: { duration: 600, easing: 'linear' },
          },
          paused: false,
        },
      },
      { development: true },
    );
    expect(flashReports(warn)).toHaveLength(1);
  });

  it('a loop of one frame that changes the opacity of its element is reported when it flashes more than three times a second', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const el = element();
    attached(
      el,
      {
        loop: {
          motion: {
            keyframes: [{ opacity: 0.3 }],
            timing: { duration: 200, easing: 'linear' },
          },
          paused: false,
        },
      },
      { development: true },
    );
    expect(flashReports(warn)).toHaveLength(1);
  });

  it('a loop whose opacity holds is not reported, whatever its cycle', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const el = element();
    attached(
      el,
      {
        loop: {
          motion: {
            keyframes: [
              { opacity: 0.5, rotate: 0 },
              { opacity: 0.5, rotate: 90 },
            ],
            timing: { duration: 100, easing: 'linear' },
          },
          paused: false,
        },
      },
      { development: true },
    );
    expect(flashReports(warn)).toHaveLength(0);
  });

  it('a loop whose element starts clipped out of its track plays while the track is in view', async () => {
    const { track, thumb } = clippedTrack();
    trackBetweenSpacers(track);
    scrollToTop(track);
    attached(thumb, { loop: { motion: 'loop-clipped-thumb', paused: false } });
    await twoFrames();
    expect(thumb.getAnimations()).toHaveLength(1);
    expect(playStateOf(thumb)).toBe('running');
    const before = thumb.getAnimations()[0].currentTime;
    await twoFrames();
    expect(thumb.getAnimations()[0].currentTime as number).toBeGreaterThan(
      before as number,
    );
  });

  it('a loop whose element starts clipped pauses while its track is out of view, and plays again when the track comes into view', async () => {
    const { track, thumb } = clippedTrack();
    trackBetweenSpacers(track);
    attached(thumb, { loop: { motion: 'loop-clipped-thumb', paused: false } });
    await twoFrames();
    expect(playStateOf(thumb)).toBe('paused');
    scrollToTop(track);
    await twoFrames();
    expect(playStateOf(thumb)).toBe('running');
    window.scrollTo(0, 0);
    await twoFrames();
    expect(playStateOf(thumb)).toBe('paused');
  });

  it('a loop whose own travel takes it out of its track goes on through the whole cycle', async () => {
    const { track, thumb } = clippedTrack();
    page.append(track);
    attached(thumb, { loop: 'loop-clipped-thumb' });
    await twoFrames();
    const [animation] = thumb.getAnimations();
    // In the track, then past each of its edges, more than once.
    for (const time of [2000, 3990, 4010, 6000, 7990]) {
      animation.currentTime = time;
      await twoFrames();
      expect(playStateOf(thumb)).toBe('running');
    }
  });

  it('a loop rests while another motion holds the layer that carries it out of the scene, and plays again when the layer is back', async () => {
    const { scene, layer, cloud } = sceneWithLayer();
    page.append(scene);
    attached(cloud, { loop: 'loop-cloud-drift' });
    await twoFrames();
    expect(playStateOf(cloud)).toBe('running');
    animateStyle(layer, { x: 2 * SCENE }, { atOnce: true });
    expect(await until(() => playStateOf(cloud) === 'paused')).toBe(true);
    animateStyle(layer, { x: 0 }, { atOnce: true });
    expect(await until(() => playStateOf(cloud) === 'running')).toBe(true);
  });

  it('a loop rests while another motion of its own element holds it out of the scene, and plays again when it is back', async () => {
    const { scene, cloud } = sceneWithLayer();
    page.append(scene);
    attached(cloud, { loop: spin });
    await twoFrames();
    expect(playStateOf(cloud)).toBe('running');
    animateStyle(cloud, { y: -2 * SCENE }, { atOnce: true });
    expect(await until(() => playStateOf(cloud) === 'paused')).toBe(true);
    animateStyle(cloud, { y: 0 }, { atOnce: true });
    expect(await until(() => playStateOf(cloud) === 'running')).toBe(true);
  });

  it('a resting loop plays again as soon as any part of its travel can be seen, whatever the phase it rests at', async () => {
    const { scene, layer, cloud } = sceneWithLayer();
    page.append(scene);
    attached(cloud, { loop: 'loop-cloud-drift' });
    await twoFrames();
    animateStyle(layer, { x: 2 * SCENE }, { atOnce: true });
    expect(await until(() => playStateOf(cloud) === 'paused')).toBe(true);
    // At this phase the cloud is past the edge of the scene, and at the start of its drift it is in it.
    cloud.getAnimations()[0].currentTime = 3990;
    animateStyle(layer, { x: SCENE - 60 }, { atOnce: true });
    expect(await until(() => playStateOf(cloud) === 'running')).toBe(true);
  });

  it('a loop reduced and played again while its element is out of the scene still rests, and plays when it is back', async () => {
    const { scene, layer, cloud } = sceneWithLayer();
    page.append(scene);
    attached(cloud, { loop: 'loop-cloud-drift' });
    animateStyle(layer, { x: 2 * SCENE }, { atOnce: true });
    expect(await until(() => playStateOf(cloud) === 'paused')).toBe(true);
    document.documentElement.dataset.motionPolicy = 'reduce';
    expect(await until(() => cloud.getAnimations().length === 0)).toBe(true);
    delete document.documentElement.dataset.motionPolicy;
    expect(await until(() => playStateOf(cloud) === 'paused')).toBe(true);
    animateStyle(layer, { x: 0 }, { atOnce: true });
    expect(await until(() => playStateOf(cloud) === 'running')).toBe(true);
  });

  it('a loop clipped by a transformed box that is its containing block is in view while that box is', async () => {
    const track = document.createElement('div');
    track.style.cssText =
      'height: 8px; width: 200px; overflow: hidden; transform: translateZ(0);';
    const thumb = document.createElement('div');
    thumb.style.cssText =
      'position: absolute; top: 0; left: -60px; width: 40px; height: 8px;';
    track.append(thumb);
    trackBetweenSpacers(track);
    scrollToTop(track);
    attached(thumb, { loop: { motion: 'loop-clipped-thumb', paused: false } });
    await twoFrames();
    expect(playStateOf(thumb)).toBe('running');
  });

  it('a body that clips horizontally does not clip its loops: its overflow reaches the viewport', async () => {
    document.body.style.overflowX = 'hidden';
    try {
      const item = document.createElement('div');
      item.style.height = '20px';
      page.append(spacer(), item, spacer());
      attached(item, { loop: spin });
      await twoFrames();
      expect(playStateOf(item)).toBe('paused');
      scrollToTop(item);
      await twoFrames();
      expect(playStateOf(item)).toBe('running');
    } finally {
      document.body.style.overflowX = '';
    }
  });

  it('a loop in a scroll container keeps its own box: scrolled out of the container it pauses, and plays when scrolled back', async () => {
    const scroller = document.createElement('div');
    scroller.style.cssText = 'height: 40px; overflow: auto;';
    const content = document.createElement('div');
    content.style.cssText = 'height: 100px;';
    const item = document.createElement('div');
    item.style.cssText = 'height: 20px;';
    scroller.append(content, item);
    page.append(scroller);
    attached(item, { loop: spin });
    await twoFrames();
    expect(playStateOf(item)).toBe('paused');
    scroller.scrollTop = 100;
    await twoFrames();
    expect(playStateOf(item)).toBe('running');
  });

  it('a fixed loop element is in view on its own box, though the box that holds it is out of view', async () => {
    const track = document.createElement('div');
    track.style.cssText = 'height: 20px; overflow: hidden;';
    const item = document.createElement('div');
    item.style.cssText =
      'position: fixed; top: 0; left: 0; width: 20px; height: 20px;';
    track.append(item);
    page.append(spacer(), track, spacer());
    attached(item, { loop: spin });
    await twoFrames();
    expect(playStateOf(item)).toBe('running');
  });

  it('an absolutely positioned loop element is clipped by its containing block, not by a clipping box between them', async () => {
    const frame = document.createElement('div');
    frame.style.cssText = 'position: relative; height: 400px;';
    const clip = document.createElement('div');
    clip.style.cssText = 'height: 20px; overflow: hidden;';
    const item = document.createElement('div');
    item.style.cssText =
      'position: absolute; top: 300px; left: 0; width: 20px; height: 20px;';
    clip.append(item);
    frame.append(clip);
    page.append(spacer(), frame, spacer());
    attached(item, { loop: spin });
    // The top of the frame is 200 px above the viewport: the clip is out of view, the element 100 px below its top.
    window.scrollTo(
      0,
      frame.getBoundingClientRect().top + window.scrollY + 200,
    );
    await twoFrames();
    expect(playStateOf(item)).toBe('running');
  });

  it('a loop in an absolutely positioned box that escapes a clipping ancestor is not clipped by it', async () => {
    const frame = document.createElement('div');
    frame.style.cssText = 'position: relative; height: 400px;';
    const clip = document.createElement('div');
    clip.style.cssText = 'height: 20px; overflow: hidden;';
    const escaped = document.createElement('div');
    escaped.style.cssText = 'position: absolute; top: 300px; left: 0;';
    const item = document.createElement('div');
    item.style.cssText = 'width: 20px; height: 20px;';
    escaped.append(item);
    clip.append(escaped);
    frame.append(clip);
    page.append(spacer(), frame, spacer());
    attached(item, { loop: spin });
    window.scrollTo(
      0,
      frame.getBoundingClientRect().top + window.scrollY + 200,
    );
    await twoFrames();
    expect(playStateOf(item)).toBe('running');
  });

  it('a loop given paused, whose motion is not defined yet, starts paused once the name arrives', async () => {
    const el = element();
    const attachment = attached(el, {
      loop: { motion: 'loop-paused-later', paused: true },
    });
    expect(getBinding(el, 'loop')).toBeUndefined();
    defineMotion('loop-paused-later', {
      keyframes: { rotate: 360 },
      timing: { duration: 1000, easing: 'linear' },
    });
    await twoFrames();
    expect(el.getAnimations()).toHaveLength(1);
    expect(playStateOf(el)).toBe('paused');
    getBinding(el, 'loop')!.handle!.play();
    expect(playStateOf(el)).toBe('running');
    attachment.detach();
  });

  it('a band of x -50% travels half its own width over one cycle, linearly', async () => {
    const { track } = band();
    attached(track, { loop: { motion: 'loop-band', paused: false } });
    await twoFrames();
    const [animation] = track.getAnimations();
    seek(animation, 0);
    const start = leftOf(track);
    const ownWidth = track.getBoundingClientRect().width;
    expect(ownWidth).toBe(2 * STRIP);
    seek(animation, 10000);
    expect(Math.abs(start - leftOf(track) - ownWidth / 4)).toBeLessThan(0.5);
    seek(animation, 19999);
    expect(Math.abs(start - leftOf(track) - ownWidth / 2)).toBeLessThan(0.5);
  });

  it('a band restarts without a jump: the strip that ends one cycle is where the next one starts', async () => {
    const { track, strips } = band();
    attached(track, { loop: { motion: 'loop-band', paused: false } });
    await twoFrames();
    const [animation] = track.getAnimations();
    seek(animation, 19999);
    const endingOnSecond = leftOf(strips[1]);
    seek(animation, 20001);
    const startingOnFirst = leftOf(strips[0]);
    expect(Math.abs(endingOnSecond - startingOnFirst)).toBeLessThan(0.5);
  });

  it('a band is paused and played from its handle, which a loop with a percentage honours', async () => {
    const { track } = band();
    attached(track, { loop: { motion: 'loop-band', paused: false } });
    await twoFrames();
    const [animation] = track.getAnimations();
    expect(animation.playState).toBe('running');
    getBinding(track, 'loop')!.handle!.pause();
    expect(animation.playState).toBe('paused');
    getBinding(track, 'loop')!.handle!.play();
    expect(animation.playState).toBe('running');
  });

  it('under reduced motion a band does not run: it stays at its start', async () => {
    document.documentElement.dataset.motionPolicy = 'reduce';
    const { track } = band();
    attached(track, { loop: { motion: 'loop-band', paused: false } });
    await twoFrames();
    expect(track.getAnimations()).toHaveLength(0);
    expect(getComputedStyle(track).translate).toBe('none');
  });

  it('a manual play on the scale of a loop is listed above the loop: its value shows while it runs', async () => {
    defineMotion('loop-q4-pulse', {
      keyframes: [{ scale: 1 }, { scale: 1.1 }],
      timing: { duration: 1000, easing: 'linear' },
    });
    const el = element();
    attached(el, { loop: { motion: 'loop-q4-pulse', paused: false } });
    await twoFrames();
    const play = animateStyle(
      el,
      { scale: 2 },
      { timing: { duration: 1000, easing: 'linear' } },
    );
    play.pause();
    play.seek(500);
    // The loop shows at most 1.1: the value of the play, half-way from its start to 2, is above it.
    expect(scaleOf(el)).toBeGreaterThan(1.3);
  });
  it('the blink preset runs one cycle per second, for ever, as a loop', () => {
    const el = element();
    attached(el, { loop: 'blink' });
    expect(timingOf(el).duration).toBe(1000);
    expect(timingOf(el).iterations).toBe(Infinity);
  });
});

/** The horizontal position of an element, in px. */
const leftOf = (el: HTMLElement): number => el.getBoundingClientRect().left;

/** Pauses the animation, and sets it to a time of its cycle, in ms. */
function seek(animation: Animation, time: number): void {
  animation.pause();
  animation.currentTime = time;
}
