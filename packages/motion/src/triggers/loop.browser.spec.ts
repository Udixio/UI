/**
 * The `loop` trigger of the engine (spec §3.8, cases L1 to L4): a motion that repeats for ever, as a driver over its period, on the
 * registry of claims. It rests while it is out of view, while the tab is hidden and while `paused`; it shows nothing under reduced
 * motion, under `--udx-motion: none` and at a scale of 0; a bare loop plays, its handle pauses and plays it; and it reports an opacity
 * that flashes more than three times a second (WCAG 2.3.1).
 */
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  attach,
  getBinding,
  type Attached,
  type AttachOptions,
  type Attachment,
} from '../attach.js';
import { getMotion, motion, type MotionBinding } from '../bind.js';
import { defineMotion } from '../define-motion.js';
import '../driver-entry.js';
import { loadContinuous } from '../feature-loader.js';
import { connectMotion } from '../connect.js';
import { spin } from '../presets.js';
import { curveOracle, expectFollows } from '../test-utils/oracle.js';

// A hover that turns the element to 45 degrees in one millisecond, and holds there while the pointer is over it.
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
const legacy: MotionBinding[] = [];

// The legacy loop of the kind `loop` is loaded once, for the test that takes its kind.
beforeAll(async () => {
  await loadContinuous();
});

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
  for (const binding of legacy.splice(0)) binding.destroy();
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

  it('takes the kind loop: a legacy loop on the element is left out, and reported', () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const el = element();
    legacy.push(motion(el, 'rotate'));
    expect(getMotion(el, 'loop')).toBeDefined();
    attached(el, { loop: { motion: spin, paused: false } });
    expect(getMotion(el, 'loop')).toBeUndefined();
    const messages = error.mock.calls.map(([message]) => String(message));
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain('"rotate" ignored');
    expect(messages[0]).toContain('a loop trigger');
    expect(messages[0]).toContain('a legacy loop');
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
  verb: 'loop',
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
