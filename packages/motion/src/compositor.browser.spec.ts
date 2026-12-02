import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { animateStyle } from './animate.js';
import { attach, getBinding, type Attachment } from './attach.js';
import { defineMotion } from './define-motion.js';
import './engine-entry.js';
import { rise } from './presets.js';
import {
  animationFrameDurations,
  calibrate,
  controlReadings,
  frameTimes,
  layerCount,
  mainThreadAnimationFrames,
  recordCompositor,
  type CompositorMethod,
} from './test-utils/compositor.js';
// The split per axis is warm in this file: its entry is loaded before the first call.
import './axis-split-entry.js';

/**
 * The compositor reader of spec section 3.10, calibrated on two controls (case K0), and the two facts of spec section 4.5 that need
 * it: F 1/5 reads a whole translate and the same translate in split mode, and F 2/5 counts the layers and the frame times of one
 * hundred holds against the page without them. Then the cases K1 to K6 of spec section 7.2: K1 to K3 and K5 record, K4 and K6 assert.
 * Each case logs one JSON line, { case, engine, label, values }, through console.info. The file runs in Chromium only: the other
 * engines skip it by name.
 */

/** Whether the page runs in Chromium, by its user agent. */
const chromium = navigator.userAgent.includes('Chrome/');

/** The axis custom properties of the split (spec section 4.2), registered by the split case of F 1/5. */
const AXES = [
  {
    name: '--udx-motion-axis-x',
    syntax: '<length-percentage>',
    initialValue: '0px',
  },
  {
    name: '--udx-motion-axis-y',
    syntax: '<length-percentage>',
    initialValue: '0px',
  },
];

/** The elements of the case in progress, removed after it. */
const mounted: HTMLElement[] = [];

/** The attachments of the case in progress, detached after it. */
const attachments: Attachment[] = [];

/** Cancels every animation of the page, detaches the attachments and removes the elements of the case in progress. */
function clean(): void {
  for (const attachment of attachments.splice(0)) attachment.detach();
  document.getAnimations().forEach((animation) => animation.cancel());
  for (const element of mounted.splice(0)) element.remove();
}

/**
 * Keeps an attachment of the case in progress, so that `clean` detaches it.
 * @param attachment - The attachment.
 * @returns The same attachment.
 */
function attached(attachment: Attachment): Attachment {
  attachments.push(attachment);
  return attachment;
}

/** The motions of the K cases: a lift and a hold of the scale, and a shift of x. */
defineMotion('k-lift', { keyframes: { scale: 1.1 } });
defineMotion('k-hold', { keyframes: { scale: 1.04 } });
defineMotion('k-right', { keyframes: { x: 8 } });

afterEach(clean);

/**
 * A box at the top left of the page, tracked for `clean`.
 * @param parent - Where the box is appended.
 * @returns The box.
 */
function box(parent: HTMLElement = document.body): HTMLElement {
  const element = document.createElement('div');
  element.style.position = 'absolute';
  element.style.top = '0px';
  element.style.left = '0px';
  element.style.width = '40px';
  element.style.height = '40px';
  element.style.backgroundColor = 'rgb(0 0 0 / 0.5)';
  parent.append(element);
  mounted.push(element);
  return element;
}

/**
 * A stage of the F 2/5 pages: a box that clips its content, so that the boxes in it do not scroll the page.
 * @returns The stage.
 */
function stage(): HTMLElement {
  const element = document.createElement('div');
  element.style.position = 'absolute';
  element.style.top = '0px';
  element.style.left = '0px';
  element.style.width = '480px';
  element.style.height = '480px';
  element.style.overflow = 'hidden';
  document.body.append(element);
  mounted.push(element);
  return element;
}

/**
 * The boxes of the F 2/5 and K5 pages: one hundred in a grid of ten, and the other element on the last row.
 * @param parent - The stage.
 * @returns The grid boxes, and the other element.
 */
function plate(parent: HTMLElement): {
  boxes: HTMLElement[];
  other: HTMLElement;
} {
  const boxes: HTMLElement[] = [];
  for (let index = 0; index < 100; index++) {
    const element = box(parent);
    element.style.left = `${(index % 10) * 44}px`;
    element.style.top = `${Math.floor(index / 10) * 44}px`;
    boxes.push(element);
  }
  const other = box(parent);
  other.style.top = '440px';
  return { boxes, other };
}

/**
 * The F 2/5 page: the grid of `plate`, each box held or not by a zero-duration filling hold of `scale`.
 * @param parent - The stage.
 * @param holds - Whether each grid box is held.
 * @returns The other element.
 */
function grid(parent: HTMLElement, holds: boolean): HTMLElement {
  const { boxes, other } = plate(parent);
  if (holds)
    for (const element of boxes)
      element.animate([{ scale: '1.2', offset: 0 }], {
        duration: 0,
        fill: 'both',
      });
  return other;
}

/**
 * Logs one case as a JSON line.
 * @param caseName - The case, such as `F 1/5`.
 * @param label - What was read.
 * @param values - The values read.
 */
function record(caseName: string, label: string, values: unknown): void {
  console.info(
    JSON.stringify({ case: caseName, engine: 'chromium', label, values }),
  );
}

/**
 * The method that the controls calibrate: a case is not judged without them.
 * @returns The method that tells the controls apart.
 */
async function calibrated(): Promise<CompositorMethod> {
  const method = await calibrate();
  expect(method, 'no reading').not.toBeNull();
  if (method === null) throw new Error('no reading');
  return method;
}

/** Registers the axis custom properties; a second registration of a name in this page is ignored. */
function registerAxes(): void {
  for (const axis of AXES) {
    try {
      CSS.registerProperty({
        name: axis.name,
        syntax: axis.syntax,
        inherits: false,
        initialValue: axis.initialValue,
      });
    } catch (error) {
      if (!(
        error instanceof DOMException &&
        error.name === 'InvalidModificationError'
      ))
        throw error;
    }
  }
}

/**
 * Waits `ms` milliseconds.
 * @param ms - The duration.
 */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * The median of a list of numbers.
 * @param values - The numbers.
 * @returns The median, or NaN for an empty list.
 */
function median(values: readonly number[]): number {
  const sorted = [...values].sort((first, second) => first - second);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length === 0) return Number.NaN;
  return sorted.length % 2 === 0
    ? (sorted[middle - 1] + sorted[middle]) / 2
    : sorted[middle];
}

/**
 * The frame times of a record, summarised: the number of frames, the median and the longest, in milliseconds.
 * @param times - The frame times.
 * @returns The summary.
 */
function summary(times: readonly number[]): {
  frames: number;
  median: number;
  longest: number;
} {
  return {
    frames: times.length,
    median: Math.round(median(times) * 100) / 100,
    longest: Math.round(Math.max(0, ...times) * 100) / 100,
  };
}

describe.skipIf(!chromium)('the compositor reader', () => {
  it('the reader tells opacity from width', async () => {
    const method = await calibrated();
    const { opacity, width } = await controlReadings(method);
    record('K0', 'the controls, with the calibrated method', {
      method,
      opacity,
      width,
    });
    record(
      'K0',
      'the controls, with the layer tree',
      await controlReadings('layer-tree'),
    );
    const widthBox = box();
    widthBox.animate([{ width: '40px' }, { width: '200px' }], {
      duration: 1000,
      fill: 'both',
    });
    record(
      'K0',
      'main-thread animation frames in 1 s, a width animation running',
      await mainThreadAnimationFrames(1000),
    );
    expect(opacity.length, 'an opacity animation is read').toBeGreaterThan(0);
    expect(
      opacity.every((reading) => reading.composited),
      'opacity is composited',
    ).toBe(true);
    expect(width.length, 'a width animation is read').toBeGreaterThan(0);
    expect(
      width.some((reading) => reading.composited),
      'width is not composited',
    ).toBe(false);
  }, 60000);

  it('F 1/5 a whole translate, then the same in split mode', async () => {
    const method = await calibrated();
    const whole = await recordCompositor(async () => {
      box().animate([{ translate: '0px 0px' }, { translate: '100px 0px' }], {
        duration: 1000,
        fill: 'both',
      });
    }, method);
    registerAxes();
    const split = await recordCompositor(async () => {
      const element = box();
      // The bridge: a filling hold that reads both axes, and the x axis then moves on its own property.
      element.animate(
        [{ translate: 'var(--udx-motion-axis-x) var(--udx-motion-axis-y)' }],
        { duration: 0, fill: 'both' },
      );
      element.animate(
        [{ '--udx-motion-axis-x': '0px' }, { '--udx-motion-axis-x': '100px' }],
        { duration: 1000, fill: 'both' },
      );
    }, method);
    record('F 1/5', 'a whole translate', { method, readings: whole });
    record('F 1/5', 'the same translate in split mode', {
      method,
      readings: split,
    });
  }, 60000);

  it('F 2/5 one hundred holds, against the page without them', async () => {
    const other = grid(stage(), true);
    await sleep(2000);
    record('F 2/5', 'compositor layers, with the holds', await layerCount());
    record(
      'F 2/5',
      'main-thread animation frames in 1 s, with the holds',
      await mainThreadAnimationFrames(1000),
    );
    other.animate([{ translate: '0px 0px' }, { translate: '200px 0px' }], {
      duration: 2000,
      fill: 'both',
    });
    record(
      'F 2/5',
      'frame times of one other animation, with the holds',
      summary(await frameTimes(2000)),
    );
    clean();

    const alone = grid(stage(), false);
    await sleep(2000);
    record('F 2/5', 'compositor layers, without the holds', await layerCount());
    record(
      'F 2/5',
      'main-thread animation frames in 1 s, without the holds',
      await mainThreadAnimationFrames(1000),
    );
    for (const run of [1, 2]) {
      document.getAnimations().forEach((animation) => animation.cancel());
      alone.animate([{ translate: '0px 0px' }, { translate: '200px 0px' }], {
        duration: 2000,
        fill: 'both',
      });
      record(
        'F 2/5',
        `frame times of one other animation, without the holds, run ${run}`,
        summary(await frameTimes(2000)),
      );
    }
  }, 60000);
});

/** The next animation frame. */
const nextFrame = (): Promise<void> =>
  new Promise((resolve) => requestAnimationFrame(() => resolve()));

/**
 * Frames until `done` holds, at most `cap` of them.
 * @param done - The condition.
 * @param cap - The most frames to wait.
 * @returns Whether the condition holds.
 */
async function until(done: () => boolean, cap = 300): Promise<boolean> {
  for (let index = 0; index < cap && !done(); index++) await nextFrame();
  return done();
}

/**
 * The translation an element shows, in px.
 * @param element - The element.
 * @returns The x and y of its translate; none is 0.
 */
function translateOf(element: Element): { x: number; y: number } {
  const value = getComputedStyle(element).translate;
  if (value === 'none') return { x: 0, y: 0 };
  const [x = '0px', y = '0px'] = value.split(' ');
  return { x: parseFloat(x), y: parseFloat(y) };
}

/**
 * The scale an element shows; `none` is 1.
 * @param element - The element.
 * @returns The scale.
 */
function scaleOf(element: Element): number {
  const value = getComputedStyle(element).scale;
  return value === 'none' ? 1 : parseFloat(value);
}

/**
 * Attaches a hover that holds a motion on an element, and waits until the trigger is bound: its states entry loads at the first hover.
 * @param element - The element.
 * @param motion - The motion the hover plays.
 */
async function hoverable(element: HTMLElement, motion: string): Promise<void> {
  attached(attach(element, { hover: motion }));
  expect(
    await until(() => getBinding(element, 'hover') !== undefined),
    'the hover is bound',
  ).toBe(true);
}

/**
 * Waits until the entry of `rise` on an element has reached its rest: full opacity and no offset on y.
 * @param element - The element.
 * @returns Whether the rest was reached.
 */
function riseSettled(element: HTMLElement): Promise<boolean> {
  return until(
    () =>
      parseFloat(getComputedStyle(element).opacity) > 0.995 &&
      Math.abs(translateOf(element).y) < 0.5,
  );
}

/**
 * One of the K5 pages: one hundred boxes, each kept at `scale` 1.2 or at a width of 60 px by `animateStyle`, or not kept at all, and one
 * other element that animates while the frame times are read.
 * @param kept - What the boxes keep, or null for the page without kept frames.
 * @returns The layer count, the frame times of the other element, and the size of a screenshot of the page.
 */
async function keptPage(kept: 'scale' | 'width' | null): Promise<{
  readonly layers: number;
  readonly frames: ReturnType<typeof summary>;
  readonly screenshot: number;
}> {
  const { boxes, other } = plate(stage());
  if (kept !== null) {
    const handles = boxes.map((element) =>
      animateStyle(
        element,
        kept === 'scale' ? { scale: 1.2 } : { width: '60px' },
      ),
    );
    await Promise.all(handles.map((handle) => handle.finished));
  }
  for (let index = 0; index < 3; index++) await nextFrame();
  const layers = await layerCount();
  other.animate([{ translate: '0px 0px' }, { translate: '200px 0px' }], {
    duration: 2000,
    fill: 'both',
  });
  const frameSummary = summary(await frameTimes(2000));
  const screenshot = await page.screenshot({ save: false });
  return { layers, frames: frameSummary, screenshot: screenshot.length };
}

describe.skipIf(!chromium)('the compositor cases of spec section 7.2', () => {
  it('K1: an entry of rise, played by the registry, is read', async () => {
    const method = await calibrated();
    const element = box();
    let settled = false;
    const readings = await recordCompositor(async () => {
      attached(attach(element, { presence: rise }));
      settled = await riseSettled(element);
    }, method);
    record(
      'K1',
      'an entry of rise, by the registry: composited or not, per animation',
      { method, settled, readings },
    );
  }, 60000);

  it('K2: the same entry while a hover holds the other axis, read and timed', async () => {
    const method = await calibrated();
    const element = box();
    await hoverable(element, 'k-right');
    await userEvent.hover(element);
    const holding = await until(
      () => Math.abs(translateOf(element).x - 8) < 0.5,
    );
    let settled = false;
    const readings = await recordCompositor(async () => {
      attached(attach(element, { presence: rise }));
      settled = await riseSettled(element);
    }, method);
    record(
      'K2',
      'the entry while the hover holds x: composited or not, per animation',
      { method, holding, settled, readings },
    );

    // The same entry on another element, timed: the duration of each AnimationFrame that the entry costs the main thread.
    const other = box();
    other.style.top = '60px';
    await hoverable(other, 'k-right');
    await userEvent.hover(other);
    await until(() => Math.abs(translateOf(other).x - 8) < 0.5);
    const durations = await animationFrameDurations(async () => {
      attached(attach(other, { presence: rise }));
      await riseSettled(other);
    });
    record(
      'K2',
      'the durations of the AnimationFrame events of the entry, in ms',
      summary(durations),
    );
  }, 60000);

  it('K3: a hover transition, played by the state tween, is read', async () => {
    const method = await calibrated();
    const element = box();
    await hoverable(element, 'k-lift');
    let reached = false;
    const readings = await recordCompositor(async () => {
      await userEvent.hover(element);
      reached = await until(() => Math.abs(scaleOf(element) - 1.1) < 0.005);
    }, method);
    record(
      'K3',
      'a hover transition by the state tween: composited or not, per animation',
      { method, reached, readings },
    );
  }, 60000);

  it('K4: an element held by hover costs no more main-thread frames than the page without the hold', async () => {
    await calibrated();
    const element = box();
    await hoverable(element, 'k-hold');
    const alone = await mainThreadAnimationFrames(2000);
    await userEvent.hover(element);
    const reached = await until(
      () => Math.abs(scaleOf(element) - 1.04) < 0.005,
    );
    const withHold = await mainThreadAnimationFrames(2000);
    record(
      'K4',
      'main-thread animation frames in 2 s, without the hold and with it',
      { reached, alone, withHold },
    );
    expect(reached, 'the hold is reached').toBe(true);
    expect(
      withHold,
      'no more frames than without the hold, within two',
    ).toBeLessThanOrEqual(alone + 2);
  }, 60000);

  it('K5: one hundred frames kept by animateStyle, of scale and of a size, against the page without them', async () => {
    await calibrated();
    const scale = await keptPage('scale');
    record('K5', 'one hundred frames of scale kept by animateStyle', scale);
    clean();
    const width = await keptPage('width');
    record('K5', 'one hundred frames of a width kept by animateStyle', width);
    clean();
    for (const run of [1, 2]) {
      const alone = await keptPage(null);
      record('K5', `the page without kept frames, run ${run}`, alone);
      clean();
    }
  }, 120000);

  it('K6: a state released to rest leaves no animation and no layer of its own', async () => {
    await calibrated();
    const element = box();
    await hoverable(element, 'k-lift');
    const before = await layerCount();
    await userEvent.hover(element);
    await until(() => Math.abs(scaleOf(element) - 1.1) < 0.005);
    await userEvent.unhover(element);
    const released = await until(
      () =>
        element.getAnimations().length === 0 &&
        Math.abs(scaleOf(element) - 1) < 0.005,
    );
    const after = await layerCount();
    record(
      'K6',
      'a state released to rest: animations left, and layers before and after',
      {
        released,
        animations: element.getAnimations().length,
        before,
        after,
      },
    );
    expect(released, 'released to rest').toBe(true);
    expect(element.getAnimations(), 'no animation left on the element').toEqual(
      [],
    );
    expect(after, 'no layer of its own').toBeLessThanOrEqual(before);
  }, 60000);
});
