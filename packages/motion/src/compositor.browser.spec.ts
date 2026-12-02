import { afterEach, describe, expect, it } from 'vitest';
import {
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
 * hundred holds against the page without them. F 1/5 and F 2/5 record and assert nothing but K0. Each case logs one JSON line,
 * { case, engine, label, values }, through console.info. The file runs in Chromium only: the other engines skip it by name.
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

/** Cancels every animation of the page, and removes the elements of the case in progress. */
function clean(): void {
  document.getAnimations().forEach((animation) => animation.cancel());
  for (const element of mounted.splice(0)) element.remove();
}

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
 * The boxes of the F 2/5 pages: one hundred in a grid of ten, and the other element on the last row.
 * @param parent - The stage.
 * @param holds - Whether each grid box is held by a zero-duration filling hold of `scale`.
 * @returns The other element.
 */
function grid(parent: HTMLElement, holds: boolean): HTMLElement {
  for (let index = 0; index < 100; index++) {
    const element = box(parent);
    element.style.left = `${(index % 10) * 44}px`;
    element.style.top = `${Math.floor(index / 10) * 44}px`;
    if (holds)
      element.animate([{ scale: '1.2', offset: 0 }], {
        duration: 0,
        fill: 'both',
      });
  }
  const other = box(parent);
  other.style.top = '440px';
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
