import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { expectNoJump, type Sample } from './test-utils/no-jump.js';

/**
 * The facts of the three engines that the channel registry relies on, measured in a browser with the DOM and the Web Animations API
 * only. Each describe names one fact and the rule it backs; the numbers are in
 * docs/superpowers/reports/2026-11-28-motion-step3-c1-spike.md. Each case logs one JSON line, { case, engine, label, values },
 * through console.info.
 */

const TRANSLATE_TOLERANCE = 0.5; // px
const SCALE_TOLERANCE = 0.005;

/**
 * The stylesheet of the cases that need a rest or an author's transition. The transition-[translate,scale,rotate] declarations are
 * copied from the compiled output of Tailwind 4.3.3 (node_modules/tailwindcss), with the theme defaults it reads:
 * --default-transition-duration: 150ms and --default-transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1).
 */
const FACT_CSS = [
  '.fact-rest-a { scale: 1.1; }',
  '.fact-rest-b { scale: 1.5; }',
  '.fact-s10-scale { transition: scale 200ms; }',
  '.fact-s10-tailwind {',
  '  transition-property: translate,scale,rotate;',
  '  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);',
  '  transition-duration: 150ms;',
  '}',
  '.fact-s10-all { transition: all 200ms; }',
  '.fact-s10-translate { transition: translate 200ms; }',
  '.fact-s10-rest-c { translate: -50% 0px; }',
  '.fact-add-a { translate: 0px 0px; scale: 1; rotate: 0deg; opacity: 0.2; }',
  '.fact-add-b { translate: 100px 0px; scale: 2; rotate: 90deg; opacity: 0.6; }',
].join('\n');

/** The four axis custom properties of the split (spec section 4.2). */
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
  { name: '--udx-motion-axis-scale-x', syntax: '<number>', initialValue: '1' },
  { name: '--udx-motion-axis-scale-y', syntax: '<number>', initialValue: '1' },
];

const mounted: Element[] = [];

beforeAll(() => {
  const style = document.createElement('style');
  style.textContent = FACT_CSS;
  document.head.append(style);
});

afterEach(() => {
  for (const element of mounted.splice(0)) element.remove();
});

/** The engine that runs the page, read from its user agent. */
function engine(): string {
  const agent = navigator.userAgent;
  if (agent.includes('Firefox/')) return 'firefox';
  if (agent.includes('Chrome/')) return 'chromium';
  if (agent.includes('Safari/')) return 'webkit';
  return 'unknown';
}

/** Logs the values of one case as a JSON line. */
function record(caseName: string, label: string, values: unknown): void {
  console.info(
    JSON.stringify({ case: caseName, engine: engine(), label, values }),
  );
}

/** The next animation frame. */
function nextFrame(): Promise<number> {
  return new Promise((resolve) => requestAnimationFrame(resolve));
}

/** The computed value of a property, as the engine serialises it. */
function read(element: Element, property: string): string {
  return getComputedStyle(element).getPropertyValue(property).trim();
}

/** The two numbers of a computed translate: a missing second value is 0, and none is 0 0. */
function translateOf(value: string): [number, number] {
  if (value === 'none') return [0, 0];
  const [x = NaN, y = 0] = value.split(/\s+/).map((token) => parseFloat(token));
  return [x, y];
}

/** The two numbers of a computed scale: a missing second value repeats the first, and none is 1 1. */
function scaleOf(value: string): [number, number] {
  if (value === 'none') return [1, 1];
  const [x = NaN, y = x] = value.split(/\s+/).map((token) => parseFloat(token));
  return [x, y];
}

/** Asserts that each component of actual is within tolerance of the same component of expected. */
function expectClose(
  actual: readonly number[],
  expected: readonly number[],
  tolerance: number,
): void {
  expected.forEach((value, index) => {
    expect(
      Math.abs(actual[index] - value),
      'component ' + index + ': ' + actual[index] + ' for ' + value,
    ).toBeLessThanOrEqual(tolerance);
  });
}

/** Whether each component of actual is within tolerance of the same component of expected. */
function isClose(
  actual: readonly number[],
  expected: readonly number[],
  tolerance: number,
): boolean {
  return expected.every(
    (value, index) => Math.abs(actual[index] - value) <= tolerance,
  );
}

/** The value a property has without this animation's effect, read in the same task. */
function withoutEffect(
  animation: Animation,
  element: Element,
  property: string,
): string {
  const effect = animation.effect;
  animation.effect = null;
  const value = read(element, property);
  animation.effect = effect;
  return value;
}

/** A box inserted in the page, removed after its test. */
function box(className = ''): HTMLElement {
  const element = document.createElement('div');
  element.className = className;
  element.style.width = '40px';
  element.style.height = '40px';
  document.body.append(element);
  mounted.push(element);
  return element;
}

/** Registers a custom property; a second registration of the same name in this page is ignored. */
function registerProperty(
  name: string,
  syntax: string,
  initialValue: string,
): void {
  try {
    CSS.registerProperty({ name, syntax, inherits: false, initialValue });
  } catch (error) {
    if (!(
      error instanceof DOMException && error.name === 'InvalidModificationError'
    ))
      throw error;
  }
}

function registerAxes(): void {
  for (const axis of AXES)
    registerProperty(axis.name, axis.syntax, axis.initialValue);
}

const round = (value: number): number => Math.round(value * 10000) / 10000;

interface MixRow {
  progress: number;
  underlying: number;
  value: number;
  expected: number;
}

/**
 * The hold at its current time: its value, and the underlying value read in the same task. The spec's mix is the held start at
 * progress 0 and the underlying value at progress 1, linear between them.
 */
function mixAt(
  element: HTMLElement,
  hold: Animation,
  property: string,
  component: (value: string) => number,
  held: number,
  duration: number,
): MixRow {
  const progress = Number(hold.currentTime) / duration;
  const underlying = component(withoutEffect(hold, element, property));
  const value = component(read(element, property));
  return {
    progress,
    underlying,
    value,
    expected: held + progress * (underlying - held),
  };
}

const roundRow = (row: MixRow) => ({
  progress: round(row.progress),
  underlying: round(row.underlying),
  value: round(row.value),
  expected: round(row.expected),
});

/** Times of the holds of S 3/10: the lower animation's time and the hold's time, in ms. */
const MIX_STEPS = [
  { lower: 500, hold: 250 },
  { lower: 500, hold: 0 },
  { lower: 500, hold: 1000 },
  { lower: 800, hold: 500 },
  { lower: 800, hold: 1000 },
];

/**
 * Fact: two replace animations on translate do not combine per axis; the later one gives the whole value.
 * Rule: a claim replaces its channel as a whole, so a split by axis needs one custom property per axis (spec section 4.2).
 */
describe('S 1/10 two replace animations on translate', () => {
  it('the later animation gives the value of both axes', async () => {
    const element = box();
    const first = element.animate(
      [{ translate: '0px 0px' }, { translate: '40px 0px' }],
      {
        duration: 1000,
        fill: 'forwards',
        composite: 'replace',
      },
    );
    const second = element.animate(
      [{ translate: '0px 0px' }, { translate: '0px 20px' }],
      {
        duration: 1000,
        fill: 'forwards',
        composite: 'replace',
      },
    );
    first.finish();
    second.finish();
    await nextFrame();
    const value = read(element, 'translate');
    record('S 1/10', 'replace: the later animation gives both axes', {
      translate: value,
    });
    expectClose(translateOf(value), [0, 20], TRANSLATE_TOLERANCE);
  });
});

/**
 * Fact: a one-keyframe hold at offset 0 with no end keyframe follows the value under it at every read, and at its end it reads the
 * underlying value, not the held one. Rule: LIVE_END is true in the three engines, so a release reaches what is under the hold.
 */
describe('S 3/10 the live end keyframe', () => {
  it('(a) above a lower scale that is sought further between two reads', () => {
    const element = box();
    const lower = element.animate([{ scale: '1' }, { scale: '2' }], {
      duration: 1000,
      easing: 'linear',
      fill: 'both',
    });
    const hold = element.animate([{ scale: '1.2', offset: 0 }], {
      duration: 1000,
      easing: 'linear',
      fill: 'both',
    });
    lower.pause();
    hold.pause();
    const component = (value: string) => scaleOf(value)[0];
    const rows = MIX_STEPS.map((step) => {
      lower.currentTime = step.lower;
      hold.currentTime = step.hold;
      return mixAt(element, hold, 'scale', component, 1.2, 1000);
    });
    for (const row of rows)
      expect(Math.abs(row.value - row.expected)).toBeLessThanOrEqual(
        SCALE_TOLERANCE,
      );
    expect(
      new Set(rows.map((row) => round(row.underlying))).size,
      'the underlying value moves',
    ).toBeGreaterThan(1);
    const last = rows[rows.length - 1];
    hold.cancel();
    const afterCancel = component(read(element, 'scale'));
    record('S 3/10', '(a) above a lower scale, sought further', {
      rows: rows.map(roundRow),
      afterCancel: round(afterCancel),
    });
    expect(
      Math.abs(afterCancel - last.value),
      'removing the animation changes nothing',
    ).toBeLessThanOrEqual(SCALE_TOLERANCE);
  });

  it('(b) above the same on a custom property', () => {
    registerAxes();
    const element = box();
    element.style.setProperty('translate', 'var(--udx-motion-axis-x) 0px');
    const lower = element.animate(
      [{ '--udx-motion-axis-x': '0px' }, { '--udx-motion-axis-x': '100px' }],
      {
        duration: 1000,
        easing: 'linear',
        fill: 'both',
      },
    );
    const hold = element.animate(
      [{ '--udx-motion-axis-x': '12px', offset: 0 }],
      {
        duration: 1000,
        easing: 'linear',
        fill: 'both',
      },
    );
    lower.pause();
    hold.pause();
    const component = (value: string) => translateOf(value)[0];
    const rows = MIX_STEPS.map((step) => {
      lower.currentTime = step.lower;
      hold.currentTime = step.hold;
      return mixAt(element, hold, 'translate', component, 12, 1000);
    });
    for (const row of rows)
      expect(Math.abs(row.value - row.expected)).toBeLessThanOrEqual(
        TRANSLATE_TOLERANCE,
      );
    expect(
      new Set(rows.map((row) => round(row.underlying))).size,
      'the underlying value moves',
    ).toBeGreaterThan(1);
    const last = rows[rows.length - 1];
    hold.cancel();
    const afterCancel = component(read(element, 'translate'));
    record('S 3/10', '(b) above the same on a custom property', {
      rows: rows.map(roundRow),
      afterCancel: round(afterCancel),
    });
    expect(
      Math.abs(afterCancel - last.value),
      'removing the animation changes nothing',
    ).toBeLessThanOrEqual(TRANSLATE_TOLERANCE);
  });

  /**
   * (c) A one-keyframe hold above a stylesheet rest of 1.1. At progress 0.5 a class changes the rest to 1.5. The reads come after
   * frames frames, in the task of the change when frames is 0.
   */
  it('(c) above a stylesheet rest that a class changes at progress 0.5, read two frames after the change', () =>
    checkRestChange(
      '(c) the rest changed at progress 0.5, read two frames after the change',
      2,
    ));

  it('(c) read in the task of the class change: Firefox still mixes with the old rest, the others with the new', async () => {
    const { after, end, afterCancel } = await restChange(0);
    const rest = engine() === 'firefox' ? 1.1 : 1.5;
    record('S 3/10', '(c) read in the task of the class change', {
      after: roundRow(after),
      end: roundRow(end),
      afterCancel: round(afterCancel),
    });
    expect(
      Math.abs(after.value - (1.3 + 0.5 * (rest - 1.3))),
    ).toBeLessThanOrEqual(SCALE_TOLERANCE);
    expect(Math.abs(end.value - rest)).toBeLessThanOrEqual(SCALE_TOLERANCE);
    expect(Math.abs(afterCancel - 1.5)).toBeLessThanOrEqual(SCALE_TOLERANCE);
  });

  it('(d) above a scroll-driven animation, while the page is scrolled by script', async () => {
    const TimelineConstructor = (
      window as unknown as {
        ViewTimeline?: new (options: {
          subject: Element;
          axis: string;
        }) => unknown;
      }
    ).ViewTimeline;
    if (!TimelineConstructor) {
      record('S 3/10', '(d) no ViewTimeline in this engine', {
        unsupported: true,
      });
      return;
    }
    const scroller = document.createElement('div');
    scroller.style.width = '200px';
    scroller.style.height = '200px';
    scroller.style.overflow = 'auto';
    const content = document.createElement('div');
    content.style.paddingTop = '600px';
    content.style.height = '1600px';
    const element = document.createElement('div');
    element.style.width = '40px';
    element.style.height = '40px';
    content.append(element);
    scroller.append(content);
    document.body.append(scroller);
    mounted.push(scroller);
    const timeline = new TimelineConstructor({
      subject: element,
      axis: 'block',
    });
    const lower = element.animate([{ scale: '1' }, { scale: '2' }], {
      timeline,
      fill: 'both',
      easing: 'linear',
    } as KeyframeAnimationOptions);
    const hold = element.animate([{ scale: '1.2', offset: 0 }], {
      duration: 1000,
      easing: 'linear',
      fill: 'both',
    });
    hold.pause();
    hold.currentTime = 500;
    const component = (value: string) => scaleOf(value)[0];
    const rows: MixRow[] = [];
    for (const top of [400, 480, 560, 640]) {
      scroller.scrollTop = top;
      await nextFrame();
      rows.push(mixAt(element, hold, 'scale', component, 1.2, 1000));
    }
    hold.currentTime = 1000;
    const end = mixAt(element, hold, 'scale', component, 1.2, 1000);
    hold.cancel();
    const afterCancel = component(read(element, 'scale'));
    lower.cancel();
    record(
      'S 3/10',
      '(d) above a scroll-driven scale, the page scrolled by script',
      {
        rows: rows.map(roundRow),
        end: roundRow(end),
        afterCancel: round(afterCancel),
      },
    );
    expect(
      Math.abs(afterCancel - end.value),
      'removing the animation changes nothing',
    ).toBeLessThanOrEqual(SCALE_TOLERANCE);
    for (const row of [...rows, end])
      expect(Math.abs(row.value - row.expected)).toBeLessThanOrEqual(
        SCALE_TOLERANCE,
      );
    expect(
      new Set(rows.map((row) => round(row.underlying))).size,
      'the driver moves with the scroll',
    ).toBeGreaterThan(1);
  });
});

/**
 * S 3/10 (c): a one-keyframe hold above a stylesheet rest of 1.1. At progress 0.5 a class changes the rest to 1.5. The reads come
 * after frames frames, in the task of the change when frames is 0.
 */
async function restChange(frames: number) {
  const element = box('fact-rest-a');
  const hold = element.animate([{ scale: '1.3', offset: 0 }], {
    duration: 1000,
    easing: 'linear',
    fill: 'both',
  });
  const component = (value: string) => scaleOf(value)[0];
  hold.pause();
  hold.currentTime = 500;
  const before = mixAt(element, hold, 'scale', component, 1.3, 1000);
  element.className = 'fact-rest-b';
  for (let frame = 0; frame < frames; frame++) await nextFrame();
  const after = mixAt(element, hold, 'scale', component, 1.3, 1000);
  hold.currentTime = 1000;
  const end = mixAt(element, hold, 'scale', component, 1.3, 1000);
  hold.cancel();
  const afterCancel = component(read(element, 'scale'));
  return { before, after, end, afterCancel };
}

/** Records one S 3/10 (c) read and checks that each read is the mix of the held start and the rest read at that instant. */
async function checkRestChange(label: string, frames: number): Promise<void> {
  const { before, after, end, afterCancel } = await restChange(frames);
  record('S 3/10', label, {
    before: roundRow(before),
    after: roundRow(after),
    end: roundRow(end),
    afterCancel: round(afterCancel),
  });
  for (const row of [before, after, end])
    expect(Math.abs(row.value - row.expected)).toBeLessThanOrEqual(
      SCALE_TOLERANCE,
    );
  expect(Math.abs(afterCancel - end.value)).toBeLessThanOrEqual(
    SCALE_TOLERANCE,
  );
}

/**
 * Fact: a hold created above a paused driver, with both created again in one task, keeps its value before, in and after that task,
 * and stays active. Rule: HOLD_ABOVE_DRIVER is filling: the hold is created after the driver and again with it.
 */
describe('S 5/10 a hold above a driver that is created again', () => {
  it('the hold keeps its value before, in and after the task, and stays active', async () => {
    const element = box();
    const holdKeyframes = [
      { translate: '50px 0px' },
      { translate: '50px 0px' },
    ];
    const driverKeyframes = [
      { translate: '0px 0px' },
      { translate: '100px 0px' },
    ];
    const driverTiming: KeyframeAnimationOptions = {
      duration: 1000,
      easing: 'linear',
      fill: 'both',
    };
    const holdTiming: KeyframeAnimationOptions = {
      duration: 0,
      fill: 'forwards',
    };
    let driver = element.animate(driverKeyframes, driverTiming);
    driver.pause();
    driver.currentTime = 300;
    let hold = element.animate(holdKeyframes, holdTiming);
    const samples: Array<{
      phase: string;
      translate: number;
      replaceState: string;
    }> = [];
    const sample = (phase: string) => {
      samples.push({
        phase,
        translate: translateOf(read(element, 'translate'))[0],
        replaceState: hold.replaceState,
      });
    };
    for (let frame = 0; frame < 10; frame++) {
      await nextFrame();
      sample('before');
    }
    // One task: the driver cancelled and created again, the hold cancelled and created again above it.
    driver.cancel();
    driver = element.animate(driverKeyframes, driverTiming);
    driver.pause();
    driver.currentTime = 300;
    hold.cancel();
    hold = element.animate(holdKeyframes, holdTiming);
    sample('in the task');
    for (let frame = 0; frame < 10; frame++) {
      await nextFrame();
      sample('after');
    }
    record(
      'S 5/10',
      'a zero-duration hold above a paused driver, both created again in one task',
      samples,
    );
    for (const entry of samples) {
      expect(
        Math.abs(entry.translate - 50),
        entry.phase + ': ' + entry.translate,
      ).toBeLessThanOrEqual(TRANSLATE_TOLERANCE);
      expect(entry.replaceState, entry.phase).toBe('active');
    }
    driver.cancel();
    hold.cancel();
  });
});

/**
 * Fact: a custom property interpolates only once it is registered. A second registration throws InvalidModificationError and changes
 * nothing, and an unregistered one switches at the middle of its animation. Rule: the axis properties are registered idempotently
 * (registerAxes), so that two copies of the package can both register them.
 */
describe('S 6/10 registration and an unregistered property', () => {
  it('a second registration throws and changes nothing; an unregistered property does not interpolate', () => {
    const name = '--fact-twice';
    registerProperty(name, '<length>', '0px');
    let thrown = 'none';
    try {
      CSS.registerProperty({
        name,
        syntax: '<length>',
        inherits: false,
        initialValue: '0px',
      });
    } catch (error) {
      thrown = (error as DOMException).name;
    }
    const registered = box();
    const twice = registered.animate([{ [name]: '0px' }, { [name]: '100px' }], {
      duration: 1000,
      easing: 'linear',
      fill: 'both',
    });
    twice.pause();
    twice.currentTime = 500;
    const plain = box();
    const unregistered = '--fact-unregistered';
    const discrete = plain.animate(
      [{ [unregistered]: '0px' }, { [unregistered]: '100px' }],
      {
        duration: 1000,
        easing: 'linear',
        fill: 'both',
      },
    );
    discrete.pause();
    discrete.currentTime = 250;
    const unregisteredAt25 = read(plain, unregistered);
    discrete.currentTime = 750;
    const unregisteredAt75 = read(plain, unregistered);
    const registeredAt50 = read(registered, name);
    record('S 6/10', 'second registration; unregistered property', {
      thrown,
      registeredAt50,
      unregisteredAt25,
      unregisteredAt75,
    });
    expect(thrown).toBe('InvalidModificationError');
    expect(Math.abs(parseFloat(registeredAt50) - 50)).toBeLessThanOrEqual(
      TRANSLATE_TOLERANCE,
    );
    expect(parseFloat(unregisteredAt25)).toBe(0);
    expect(parseFloat(unregisteredAt75)).toBe(100);
  });
});

/**
 * Recorded, not judged: the sums that composite add gives in each engine (translate per axis, scale as a product). They are the
 * reference for the split's fallback in spec section 4.3; no channel of the registry relies on add.
 */
describe('S 7/10 composite add (no pass or fail)', () => {
  it('writes down the sums of translate, of translate on a percentage, and of scale', async () => {
    const translated = box();
    translated.style.setProperty('translate', '0px 5px');
    translated
      .animate([{ translate: '10px 0px' }, { translate: '10px 0px' }], {
        duration: 1000,
        fill: 'forwards',
        composite: 'add',
      })
      .finish();
    const percent = box();
    percent.style.setProperty('translate', '-50% 0px');
    percent
      .animate([{ translate: '0px 5px' }, { translate: '0px 5px' }], {
        duration: 1000,
        fill: 'forwards',
        composite: 'add',
      })
      .finish();
    const scaled = box();
    scaled.style.setProperty('scale', '2');
    scaled
      .animate([{ scale: '1.5' }, { scale: '1.5' }], {
        duration: 1000,
        fill: 'forwards',
        composite: 'add',
      })
      .finish();
    await nextFrame();
    record('S 7/10', 'add: translate 10px 0px on 0px 5px', {
      translate: read(translated, 'translate'),
    });
    record('S 7/10', 'add: translate 0px 5px on -50% 0px', {
      translate: read(percent, 'translate'),
    });
    record('S 7/10', 'add: scale 1.5 on 2', { scale: read(scaled, 'scale') });
  });
});

/** The tolerance of an angle, in degrees. */
const ANGLE_TOLERANCE = 0.5;

/**
 * One of the four properties of a state's spring: its offset, held at progress 0 and neutral at progress 1, added by composite add, and a
 * rest that a lower animation or a class moves from `rest[0]` to `rest[1]`.
 */
interface AddCase {
  readonly property: string;
  readonly held: readonly [string, string];
  readonly rest: readonly [string, string];
  readonly tolerance: number;
  /** The number a computed value of the property is. */
  readonly component: (value: string) => number;
  /** The value shown over an underlying value `under` at `progress`: the offset added, or multiplied for a scale. */
  readonly shown: (under: number, progress: number) => number;
  /**
   * The offset an engine shows over a moving underlying, by engine, at `progress` of the offset and `lower` of the underlying's
   * animation. Recorded per engine as measured (spec §9.2, point 4): an engine that adds as the others do has no entry here.
   */
  readonly movingReading?: Partial<
    Record<string, (progress: number, lower: number) => number>
  >;
}

const ADD_CASES: readonly AddCase[] = [
  {
    property: 'translate',
    held: ['-12px 0px', '0px 0px'],
    rest: ['0px 0px', '100px 0px'],
    tolerance: TRANSLATE_TOLERANCE,
    component: (value) => translateOf(value)[0],
    shown: (under, progress) => under - 12 * (1 - progress),
  },
  {
    property: 'scale',
    held: ['0.8', '1'],
    rest: ['1', '2'],
    tolerance: SCALE_TOLERANCE,
    component: (value) => scaleOf(value)[0],
    shown: (under, progress) => under * (0.8 + 0.2 * progress),
  },
  {
    property: 'rotate',
    held: ['30deg', '0deg'],
    rest: ['0deg', '90deg'],
    tolerance: ANGLE_TOLERANCE,
    component: (value) => (value === 'none' ? 0 : parseFloat(value)),
    shown: (under, progress) => under + 30 * (1 - progress),
    // Chromium multiplies the offset by what is left of the moving underlying's progress: 11.25 for 67.5 at 0.5 and 0.25.
    movingReading: {
      chromium: (progress, lower) => (1 - lower) * 30 * (1 - progress),
    },
  },
  {
    property: 'opacity',
    held: ['0.3', '0'],
    rest: ['0.2', '0.6'],
    tolerance: SCALE_TOLERANCE,
    component: (value) => parseFloat(value),
    shown: (under, progress) => under + 0.3 * (1 - progress),
  },
];

/**
 * The value an engine reads for an opacity offset of -0.3 added to 0.5, as measured: Chromium keeps the offset, Firefox and WebKit clamp it
 * to zero before the sum (spec §9.2, point 4). A recorded fact: an engine that changes it is seen.
 */
const NEGATIVE_OPACITY_READING: Readonly<Record<string, number>> = {
  chromium: 0.2,
  firefox: 0.5,
  webkit: 0.5,
};

describe('S 11/11 composite add of a state offset, on the four properties of a state', () => {
  // The underlying value is read on a control element that carries the same rest and no offset: reading the element itself would mean
  // removing its effect, which this file does not do for the add cases.
  it.each(ADD_CASES)(
    '$property: over a sought lower animation, the value is the rest with the offset (S 3/10 (a))',
    (c) => {
      const element = box();
      const control = box();
      const lower = element.animate(
        [{ [c.property]: c.rest[0] }, { [c.property]: c.rest[1] }],
        { duration: 1000, easing: 'linear', fill: 'both' },
      );
      const lowerControl = control.animate(
        [{ [c.property]: c.rest[0] }, { [c.property]: c.rest[1] }],
        { duration: 1000, easing: 'linear', fill: 'both' },
      );
      const hold = element.animate(
        [{ [c.property]: c.held[0] }, { [c.property]: c.held[1] }],
        { duration: 1000, easing: 'linear', fill: 'both', composite: 'add' },
      );
      lower.pause();
      lowerControl.pause();
      hold.pause();
      const reading = c.movingReading?.[engine()];
      const rows = MIX_STEPS.map((step) => {
        lower.currentTime = step.lower;
        lowerControl.currentTime = step.lower;
        hold.currentTime = step.hold;
        const progress = step.hold / 1000;
        const under = c.component(read(control, c.property));
        const value = c.component(read(element, c.property));
        const expected =
          reading === undefined
            ? c.shown(under, progress)
            : reading(progress, step.lower / 1000);
        return {
          progress,
          under: round(under),
          value: round(value),
          expected: round(expected),
        };
      });
      record(
        'S 11/11',
        '(a) ' + c.property + ': add above a sought lower animation',
        { rows },
      );
      for (const row of rows)
        expect(
          Math.abs(row.value - row.expected),
          c.property + ' at progress ' + row.progress,
        ).toBeLessThanOrEqual(c.tolerance);
      expect(
        new Set(rows.map((row) => row.under)).size,
        'the underlying value moves',
      ).toBeGreaterThan(1);
      hold.cancel();
      lower.cancel();
      lowerControl.cancel();
    },
  );

  it.each(ADD_CASES)(
    '$property: a rest that a class changes at progress 0.5 is followed within two frames (S 3/10 (c))',
    async (c) => {
      const element = box('fact-add-a');
      const control = box('fact-add-a');
      const hold = element.animate(
        [{ [c.property]: c.held[0] }, { [c.property]: c.held[1] }],
        { duration: 1000, easing: 'linear', fill: 'both', composite: 'add' },
      );
      hold.pause();
      hold.currentTime = 500;
      const readNow = () => ({
        under: c.component(read(control, c.property)),
        value: c.component(read(element, c.property)),
      });
      const before = readNow();
      element.className = 'fact-add-b';
      control.className = 'fact-add-b';
      // The task of the change: an engine may still show the old rest here, so the test accepts the old one or the new one.
      const same = readNow();
      for (let frame = 0; frame < 2; frame++) await nextFrame();
      const later = readNow();
      hold.currentTime = 1000;
      const end = readNow();
      hold.cancel();
      record(
        'S 11/11',
        '(c) ' + c.property + ': add above a rest that a class changes',
        {
          before: { under: round(before.under), value: round(before.value) },
          same: { under: round(same.under), value: round(same.value) },
          later: { under: round(later.under), value: round(later.value) },
          end: { under: round(end.under), value: round(end.value) },
        },
      );
      const shownBefore = c.shown(before.under, 0.5);
      expect(Math.abs(before.value - shownBefore)).toBeLessThanOrEqual(
        c.tolerance,
      );
      expect(
        Math.abs(same.value - shownBefore) <= c.tolerance ||
          Math.abs(same.value - c.shown(same.under, 0.5)) <= c.tolerance,
        'the task of the change shows the old rest or the new one',
      ).toBe(true);
      expect(
        Math.abs(later.value - c.shown(later.under, 0.5)),
      ).toBeLessThanOrEqual(c.tolerance);
      expect(Math.abs(end.value - c.shown(end.under, 1))).toBeLessThanOrEqual(
        c.tolerance,
      );
    },
  );

  it('records and checks, per engine, how an opacity offset below zero reads (spec §9.2, point 4)', () => {
    const element = box();
    element.style.opacity = '0.5';
    const hold = element.animate([{ opacity: '-0.3' }, { opacity: '-0.3' }], {
      duration: 1000,
      fill: 'forwards',
      composite: 'add',
    });
    hold.finish();
    const value = parseFloat(read(element, 'opacity'));
    record('S 11/11', 'opacity: a keyframe of -0.3 added to 0.5', {
      value: round(value),
    });
    expect(
      Math.abs(value - NEGATIVE_OPACITY_READING[engine()]),
      'the engine reads the offset as measured',
    ).toBeLessThanOrEqual(SCALE_TOLERANCE);
  });
});

/**
 * Fact: a delayed animation with fill both shows its first keyframe in every frame of its delay, so the first painted frame is the
 * start state, never the end state. Rule: a delayed entrance starts from its first keyframe.
 */
describe('S 9/10 the first frame', () => {
  it('the first frame and every frame of the delay read the first keyframe', async () => {
    registerAxes();
    const element = box();
    element.style.setProperty(
      'translate',
      'var(--udx-motion-axis-x) var(--udx-motion-axis-y)',
    );
    const animation = element.animate(
      [
        { opacity: 0, '--udx-motion-axis-y': '24px' },
        { opacity: 1, '--udx-motion-axis-y': '0px' },
      ],
      { duration: 400, delay: 200, easing: 'linear', fill: 'both' },
    );
    const samples: Array<{ time: number; opacity: string; axisY: string }> = [];
    for (
      let frame = 0;
      frame < 120 && Number(animation.currentTime) < 260;
      frame++
    ) {
      await nextFrame();
      samples.push({
        time: Number(animation.currentTime),
        opacity: read(element, 'opacity'),
        axisY: read(element, '--udx-motion-axis-y'),
      });
    }
    const delay = samples.filter((sample) => sample.time < 200);
    record('S 9/10', 'the first frame and the delay of 200 ms', {
      frames: samples.length,
      delay: delay.length,
      samples,
    });
    expect(samples.length, 'a frame was read').toBeGreaterThan(0);
    expect(samples[0].time, 'the first frame is in the delay').toBeLessThan(
      200,
    );
    for (const sample of delay) {
      expect(sample.opacity, 'opacity at ' + sample.time + ' ms').toBe('0');
      expect(
        Math.abs(parseFloat(sample.axisY) - 24),
        'axis y at ' + sample.time + ' ms',
      ).toBeLessThanOrEqual(TRANSLATE_TOLERANCE);
    }
  });
});

type Order = 'write-then-cancel' | 'cancel-then-write';
const ORDERS: readonly Order[] = ['write-then-cancel', 'cancel-then-write'];

/** One channel of the S 10/10 holds: the property, the animated values, and how to read its components. */
interface Channel {
  property: 'scale' | 'translate';
  from: string;
  held: string;
  rest: readonly number[];
  heldValues: readonly number[];
  tolerance: number;
  /** The unit of each component, as expectNoJump names it. */
  units: readonly ('px' | 'scale')[];
  measure: (element: HTMLElement) => number[];
}

const SCALE: Channel = {
  property: 'scale',
  from: '1',
  held: '1.04',
  rest: [1],
  heldValues: [1.04],
  tolerance: SCALE_TOLERANCE,
  units: ['scale'],
  measure: (element) => [scaleOf(read(element, 'scale'))[0]],
};

const TRANSLATE: Channel = {
  property: 'translate',
  from: '-50% 0px',
  held: '-50% 4px',
  rest: [-50, 0],
  heldValues: [-50, 4],
  tolerance: TRANSLATE_TOLERANCE,
  units: ['px', 'px'],
  measure: (element) => translateOf(read(element, 'translate')),
};

/** Counts the transitionrun events of an element from now on: a second detector beside getAnimations(). */
function countTransitionRuns(element: Element): () => number {
  let runs = 0;
  element.addEventListener('transitionrun', () => {
    runs += 1;
  });
  return () => runs;
}

/** The CSS transitions that getAnimations() lists for an element now. */
function cssTransitions(element: Element): number {
  return element
    .getAnimations()
    .filter((animation) => animation instanceof CSSTransition).length;
}

interface HoldResult {
  holds: boolean;
  returned: boolean;
  transitions: number;
  transitionRuns: number;
  returnTransitions: number;
  returnRuns: number;
  held: number[][];
  path: number[][];
  left: number;
}

/**
 * (a) A WAAPI animation from rest to the held value ends; in one task its last value is written inline and it is cancelled, in the
 * given order; twenty frames are read. (b) On the same element, the inline value is removed and, in the same task, a one-keyframe
 * animation (offset 0) starts from the held value and goes to the rest.
 */
async function holdThenReturn(
  classes: string,
  channel: Channel,
  order: Order,
): Promise<HoldResult> {
  const element = box(classes);
  const runs = countTransitionRuns(element);
  const hold = element.animate(
    [
      { [channel.property]: channel.from },
      { [channel.property]: channel.held },
    ],
    {
      duration: 200,
      easing: 'linear',
      fill: 'forwards',
    },
  );
  await hold.finished;
  if (order === 'write-then-cancel') {
    element.style.setProperty(channel.property, channel.held);
    hold.cancel();
  } else {
    hold.cancel();
    element.style.setProperty(channel.property, channel.held);
  }
  const runsAtWrite = runs();
  const held: number[][] = [];
  let transitions = 0;
  for (let frame = 0; frame < 20; frame++) {
    await nextFrame();
    held.push(channel.measure(element));
    transitions += cssTransitions(element);
  }
  const transitionRuns = runs() - runsAtWrite;
  const holds =
    held.every((values) =>
      isClose(values, channel.heldValues, channel.tolerance),
    ) &&
    transitions === 0 &&
    transitionRuns === 0;

  element.style.removeProperty(channel.property);
  const runsAtReturn = runs();
  const back = element.animate(
    [{ [channel.property]: channel.held, offset: 0 }],
    {
      duration: 200,
      easing: 'linear',
      fill: 'none',
    },
  );
  const path: number[][] = [];
  let returnTransitions = 0;
  do {
    await nextFrame();
    path.push(channel.measure(element));
    returnTransitions += cssTransitions(element);
  } while (back.playState !== 'finished' && path.length < 60);
  await nextFrame();
  path.push(channel.measure(element));
  returnTransitions += cssTransitions(element);
  const returnRuns = runs() - runsAtReturn;

  const limits = channel.heldValues.map(
    (value, index) =>
      Math.abs(value - channel.rest[index]) / 2 + channel.tolerance,
  );
  const low = channel.rest.map(
    (value, index) =>
      Math.min(value, channel.heldValues[index]) - channel.tolerance,
  );
  const high = channel.rest.map(
    (value, index) =>
      Math.max(value, channel.heldValues[index]) + channel.tolerance,
  );
  const inRange = path.every((values) =>
    values.every((value, index) => value >= low[index] && value <= high[index]),
  );
  const noJump = path.every((values, index) => {
    const previous = index === 0 ? channel.heldValues : path[index - 1];
    return values.every(
      (value, component) =>
        Math.abs(value - previous[component]) <= limits[component],
    );
  });
  const atRest = isClose(
    path[path.length - 1],
    channel.rest,
    channel.tolerance,
  );
  const left = element.getAnimations().length;
  return {
    holds,
    returned: inRange && noJump && atRest && left === 0,
    transitions,
    transitionRuns,
    returnTransitions,
    returnRuns,
    held: held.map((values) => values.map(round)),
    path: path.map((values) => values.map(round)),
    left,
  };
}

type Phase = 'run' | 'held' | 'release';

interface FilledFrame {
  t: number;
  phase: Phase;
  author: number[];
  twin: number[];
  transitions: number;
  runs: number;
}

interface FillingResult {
  phases: Record<Phase, number>;
  runTransitions: number;
  runRuns: number;
  heldTransitions: number;
  heldRuns: number;
  releaseTransitions: number;
  releaseRuns: number;
  /** The frames where the author differs from its twin, one message per component. */
  jumps: string[];
  left: number;
  atRest: boolean;
  author: number[][];
  twin: number[][];
}

/**
 * The filling hold: the transition's end is a finished fill forwards animation, persisted, and never written inline; the release
 * cancels it and starts the one-keyframe return in the same task. A twin element, without the author's transition, runs the same
 * animations at the same times. Every frame of the author is compared with its twin by expectNoJump. Frames are read in the order
 * run, held, release.
 */
async function fillingHoldAndRelease(
  classes: string,
  twinClasses: string,
  channel: Channel,
): Promise<FillingResult> {
  const author = box(classes);
  const twin = box(twinClasses);
  const runs = countTransitionRuns(author);
  read(author, channel.property);
  read(twin, channel.property);
  await nextFrame();

  const frames: FilledFrame[] = [];
  const readFrame = async (phase: Phase): Promise<void> => {
    const t = await nextFrame();
    frames.push({
      t,
      phase,
      author: channel.measure(author),
      twin: channel.measure(twin),
      transitions: cssTransitions(author),
      runs: runs(),
    });
  };

  const keyframes = [
    { [channel.property]: channel.from },
    { [channel.property]: channel.held },
  ];
  const start = Number(document.timeline.currentTime);
  const authorHold = author.animate(keyframes, {
    duration: 200,
    easing: 'linear',
    fill: 'forwards',
  });
  const twinHold = twin.animate(keyframes, {
    duration: 200,
    easing: 'linear',
    fill: 'forwards',
  });
  authorHold.startTime = start;
  twinHold.startTime = start;
  authorHold.persist();
  twinHold.persist();
  for (
    let frame = 0;
    frame < 60 && authorHold.playState !== 'finished';
    frame++
  )
    await readFrame('run');
  const runsAtHeld = runs();
  for (let frame = 0; frame < 20; frame++) await readFrame('held');

  // One task: both holds cancelled and both one-keyframe returns started at the same time.
  const runsAtRelease = runs();
  const releaseAt = Number(document.timeline.currentTime);
  authorHold.cancel();
  twinHold.cancel();
  const returnKeyframes = [{ [channel.property]: channel.held, offset: 0 }];
  const authorBack = author.animate(returnKeyframes, {
    duration: 200,
    easing: 'linear',
    fill: 'none',
  });
  const twinBack = twin.animate(returnKeyframes, {
    duration: 200,
    easing: 'linear',
    fill: 'none',
  });
  authorBack.startTime = releaseAt;
  twinBack.startTime = releaseAt;
  for (
    let frame = 0;
    frame < 60 && authorBack.playState !== 'finished';
    frame++
  )
    await readFrame('release');
  await readFrame('release');

  const inPhase = (name: Phase) =>
    frames.filter((frame) => frame.phase === name);
  const transitionsIn = (name: Phase) =>
    inPhase(name).reduce((total, frame) => total + frame.transitions, 0);
  const series = (side: 'author' | 'twin', component: number): Sample[] =>
    frames.map((frame) => ({ t: frame.t, value: frame[side][component] }));
  const jumps: string[] = [];
  channel.units.forEach((unit, component) => {
    try {
      expectNoJump(
        series('author', component),
        unit,
        series('twin', component),
      );
    } catch (error) {
      jumps.push('component ' + component + ': ' + (error as Error).message);
    }
  });
  const last = frames[frames.length - 1];
  return {
    phases: {
      run: inPhase('run').length,
      held: inPhase('held').length,
      release: inPhase('release').length,
    },
    runTransitions: transitionsIn('run'),
    runRuns: runsAtHeld,
    heldTransitions: transitionsIn('held'),
    heldRuns: runsAtRelease - runsAtHeld,
    releaseTransitions: transitionsIn('release'),
    releaseRuns: last.runs - runsAtRelease,
    jumps,
    left: author.getAnimations().length,
    atRest: isClose(last.author, channel.rest, channel.tolerance),
    author: frames.map((frame) => frame.author.map(round)),
    twin: frames.map((frame) => frame.twin.map(round)),
  };
}

const VARIANTS = [
  {
    name: 'transition: scale 200ms',
    classes: 'fact-s10-scale',
    twinClasses: '',
    channel: SCALE,
  },
  {
    name: 'Tailwind 4.3.3 transition-[translate,scale,rotate]',
    classes: 'fact-s10-tailwind',
    twinClasses: '',
    channel: SCALE,
  },
  {
    name: 'transition: all 200ms',
    classes: 'fact-s10-all',
    twinClasses: '',
    channel: SCALE,
  },
  {
    name: '(c) transition: translate 200ms, rest translate -50% 0px',
    classes: 'fact-s10-rest-c fact-s10-translate',
    twinClasses: 'fact-s10-rest-c',
    channel: TRANSLATE,
  },
  {
    name: '(c) Tailwind 4.3.3 transition-[translate,scale,rotate], rest translate -50% 0px',
    classes: 'fact-s10-rest-c fact-s10-tailwind',
    twinClasses: 'fact-s10-rest-c',
    channel: TRANSLATE,
  },
  {
    name: '(c) transition: all 200ms, rest translate -50% 0px',
    classes: 'fact-s10-rest-c fact-s10-all',
    twinClasses: 'fact-s10-rest-c',
    channel: TRANSLATE,
  },
];

/** Whether this engine starts the author's transition when a hold is written inline: Firefox and WebKit do, Chromium does not. */
function startsTransitionOnInlineWrite(): boolean {
  return engine() !== 'chromium';
}

/**
 * Fact: an inline write of a hold starts the author's CSS transition from the rest value in Firefox and WebKit, and not in Chromium.
 * The return of the held value by one keyframe at offset 0 has no author transition and ends at rest in the three engines.
 * Rule: HOLD_MODE is filling: the registry never writes the style attribute for a hold (spec section 4.4, ruling 2).
 */
describe('S 10/10 an inline hold against an author CSS transition', () => {
  for (const variant of VARIANTS) {
    it(
      variant.name,
      async () => {
        const replays = startsTransitionOnInlineWrite();
        const results: Array<HoldResult & { order: Order }> = [];
        for (const order of ORDERS) {
          results.push({
            order,
            ...(await holdThenReturn(variant.classes, variant.channel, order)),
          });
        }
        record('S 10/10', variant.name, results);
        for (const result of results) {
          expect(result.holds, 'the inline hold, ' + result.order).toBe(
            !replays,
          );
          expect(
            result.transitions + result.transitionRuns > 0,
            'the author transition is seen, ' + result.order,
          ).toBe(replays);
          expect(result.returned, 'the return, ' + result.order).toBe(true);
        }
      },
      60_000,
    );
  }
});

/**
 * Fact: the filling hold, a finished fill forwards animation persisted and cancelled in the task of its release, starts no author
 * transition and does not jump, in the three engines; its release matches a twin element without the author's transition and ends
 * at rest. Rule: HOLD_MODE is filling and RETURN_TO_REST is live-end.
 */
describe('S 10/10 a filling hold against an author CSS transition', () => {
  for (const variant of VARIANTS) {
    it(
      'filling: ' + variant.name,
      async () => {
        const result = await fillingHoldAndRelease(
          variant.classes,
          variant.twinClasses,
          variant.channel,
        );
        record('S 10/10', 'filling: ' + variant.name, result);
        expect(
          result.jumps,
          'no frame of the author is a jump from its twin',
        ).toEqual([]);
        expect(
          result.heldTransitions + result.releaseTransitions,
          'no CSS transition is listed in the held or release frames',
        ).toBe(0);
        expect(
          result.heldRuns + result.releaseRuns,
          'no transitionrun event in the held or release frames',
        ).toBe(0);
        expect(result.left, 'nothing is left running on the author').toBe(0);
        expect(result.atRest, 'the author ends at rest').toBe(true);
      },
      60_000,
    );
  }
});

/**
 * Control of the detector used above: a plain inline change under transition: scale 200ms starts a CSS transition, and both
 * detectors (getAnimations and transitionrun) see it. Without it, an absence of transitions would prove nothing.
 */
describe('control of the S 10/10 detector', () => {
  it('an inline change under transition: scale 200ms starts a CSS transition that a detector sees', async () => {
    const element = box('fact-s10-scale');
    read(element, 'scale');
    await nextFrame();
    const runs = countTransitionRuns(element);
    element.style.setProperty('scale', '1.04');
    const samples: Array<{ scale: number; transitions: number; runs: number }> =
      [];
    for (let frame = 0; frame < 12; frame++) {
      await nextFrame();
      samples.push({
        scale: round(scaleOf(read(element, 'scale'))[0]),
        transitions: cssTransitions(element),
        runs: runs(),
      });
    }
    record(
      'S 10/10',
      'control: a plain inline change under transition: scale 200ms',
      samples,
    );
    expect(
      samples.some((sample) => sample.transitions > 0 || sample.runs > 0),
      'a detector sees the transition',
    ).toBe(true);
    expect(
      samples[0].scale,
      'the transition is visible in the first frame',
    ).toBeLessThan(1.04);
  }, 60_000);
});
