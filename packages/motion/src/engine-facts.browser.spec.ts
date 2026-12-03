import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { expectNoJump, type Sample } from './test-utils/no-jump.js';
import { readsAnimationsLive } from './test-utils/sample-clock.js';

/**
 * The facts of the three engines that the channel registry relies on, measured in a browser with the DOM and the Web Animations API
 * only. Each describe names one fact and the rule it backs; the numbers are in
 * docs/superpowers/reports/2026-11-28-motion-step3-c1-spike.md. Each fact logs one JSON line, { fact, engine, label, values },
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

/** Logs the values of one fact as a JSON line. */
function record(fact: string, label: string, values: unknown): void {
  console.info(JSON.stringify({ fact, engine: engine(), label, values }));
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

/** Seeks each animation to `progress` of its own duration, in ms. */
function seekAll(
  entries: ReadonlyArray<readonly [Animation, number]>,
  progress: number,
): void {
  for (const [animation, duration] of entries)
    animation.currentTime = progress * duration;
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
 * Fact: one custom property per axis. Each axis holds the value of its own animation at each instant, for pixels, for a percentage
 * on x and for the scale pair. Rule: a split property is written as var() of its two axis properties (spec section 4.2).
 */
describe('S 2/10 one custom property per axis', () => {
  it('each axis holds the value of its own animation at each instant', () => {
    registerAxes();
    const rows: unknown[] = [];
    const steps = [0.25, 0.5, 0.75];

    // Pixels: x from 0 to 100px over 800 ms, linear; y from 0 to 50px over 400 ms, ease-in.
    const split = box();
    split.style.setProperty(
      'translate',
      'var(--udx-motion-axis-x) var(--udx-motion-axis-y)',
    );
    const splitX = split.animate(
      [{ '--udx-motion-axis-x': '0px' }, { '--udx-motion-axis-x': '100px' }],
      {
        duration: 800,
        easing: 'linear',
        fill: 'both',
      },
    );
    const splitY = split.animate(
      [{ '--udx-motion-axis-y': '0px' }, { '--udx-motion-axis-y': '50px' }],
      {
        duration: 400,
        easing: 'cubic-bezier(0.4, 0, 1, 1)',
        fill: 'both',
      },
    );
    const refXBox = box();
    const refX = refXBox.animate(
      [{ translate: '0px 0px' }, { translate: '100px 0px' }],
      {
        duration: 800,
        easing: 'linear',
        fill: 'both',
      },
    );
    const refYBox = box();
    const refY = refYBox.animate(
      [{ translate: '0px 0px' }, { translate: '0px 50px' }],
      {
        duration: 400,
        easing: 'cubic-bezier(0.4, 0, 1, 1)',
        fill: 'both',
      },
    );
    for (const animation of [splitX, splitY, refX, refY]) animation.pause();
    for (const progress of steps) {
      seekAll(
        [
          [splitX, 800],
          [splitY, 400],
        ],
        progress,
      );
      seekAll(
        [
          [refX, 800],
          [refY, 400],
        ],
        progress,
      );
      const actual = translateOf(read(split, 'translate'));
      const expected = [
        translateOf(read(refXBox, 'translate'))[0],
        translateOf(read(refYBox, 'translate'))[1],
      ];
      expectClose(actual, expected, TRANSLATE_TOLERANCE);
      rows.push({ block: 'px', progress, actual, expected });
    }

    // A percentage on x: from -50% to -100% over 800 ms, linear; y as above.
    const splitPercent = box();
    splitPercent.style.setProperty(
      'translate',
      'var(--udx-motion-axis-x) var(--udx-motion-axis-y)',
    );
    const percentX = splitPercent.animate(
      [{ '--udx-motion-axis-x': '-50%' }, { '--udx-motion-axis-x': '-100%' }],
      {
        duration: 800,
        easing: 'linear',
        fill: 'both',
      },
    );
    const percentY = splitPercent.animate(
      [{ '--udx-motion-axis-y': '0px' }, { '--udx-motion-axis-y': '50px' }],
      {
        duration: 400,
        easing: 'cubic-bezier(0.4, 0, 1, 1)',
        fill: 'both',
      },
    );
    const refPercentBox = box();
    const refPercent = refPercentBox.animate(
      [{ translate: '-50% 0px' }, { translate: '-100% 0px' }],
      {
        duration: 800,
        easing: 'linear',
        fill: 'both',
      },
    );
    for (const animation of [percentX, percentY, refPercent]) animation.pause();
    for (const progress of steps) {
      seekAll(
        [
          [percentX, 800],
          [percentY, 400],
        ],
        progress,
      );
      seekAll(
        [
          [refPercent, 800],
          [refY, 400],
        ],
        progress,
      );
      const actual = translateOf(read(splitPercent, 'translate'));
      const expected = [
        translateOf(read(refPercentBox, 'translate'))[0],
        translateOf(read(refYBox, 'translate'))[1],
      ];
      expectClose(actual, expected, TRANSLATE_TOLERANCE);
      rows.push({ block: 'percentage on x', progress, actual, expected });
    }

    // The scale pair: scaleX from 1 to 2 over 800 ms, linear; scaleY from 1 to 0.5 over 400 ms, ease-in.
    const splitScale = box();
    splitScale.style.setProperty(
      'scale',
      'var(--udx-motion-axis-scale-x) var(--udx-motion-axis-scale-y)',
    );
    const scaleX = splitScale.animate(
      [
        { '--udx-motion-axis-scale-x': '1' },
        { '--udx-motion-axis-scale-x': '2' },
      ],
      {
        duration: 800,
        easing: 'linear',
        fill: 'both',
      },
    );
    const scaleY = splitScale.animate(
      [
        { '--udx-motion-axis-scale-y': '1' },
        { '--udx-motion-axis-scale-y': '0.5' },
      ],
      {
        duration: 400,
        easing: 'cubic-bezier(0.4, 0, 1, 1)',
        fill: 'both',
      },
    );
    const refScaleXBox = box();
    const refScaleX = refScaleXBox.animate(
      [{ scale: '1 1' }, { scale: '2 1' }],
      { duration: 800, easing: 'linear', fill: 'both' },
    );
    const refScaleYBox = box();
    const refScaleY = refScaleYBox.animate(
      [{ scale: '1 1' }, { scale: '1 0.5' }],
      {
        duration: 400,
        easing: 'cubic-bezier(0.4, 0, 1, 1)',
        fill: 'both',
      },
    );
    for (const animation of [scaleX, scaleY, refScaleX, refScaleY])
      animation.pause();
    for (const progress of steps) {
      seekAll(
        [
          [scaleX, 800],
          [scaleY, 400],
        ],
        progress,
      );
      seekAll(
        [
          [refScaleX, 800],
          [refScaleY, 400],
        ],
        progress,
      );
      const actual = scaleOf(read(splitScale, 'scale'));
      const expected = [
        scaleOf(read(refScaleXBox, 'scale'))[0],
        scaleOf(read(refScaleYBox, 'scale'))[1],
      ];
      expectClose(actual, expected, SCALE_TOLERANCE);
      rows.push({ block: 'scale pair', progress, actual, expected });
    }
    record('S 2/10', 'per axis: px, a percentage on x, the scale pair', rows);
  });
});

/** The steps at which F 3/5 reads a bridge: the progress of its axis animations, in turn. */
const BRIDGE_STEPS = [0.25, 0.5, 0.75];

/** The author transitions of F 3/5 (d) and F 4/5, each with the class that carries it (spec section 4.5). */
const AUTHOR_TRANSITIONS = [
  { name: 'transition: translate 200ms', classes: 'fact-s10-translate' },
  { name: 'the transition utility of Tailwind', classes: 'fact-s10-tailwind' },
  { name: 'transition: all 200ms', classes: 'fact-s10-all' },
];

/** The easing of the y axis in each block of F 3/5: a cubic-bezier that starts slowly. */
const EASE_IN = 'cubic-bezier(0.4, 0, 1, 1)';

/** One axis of a block: its custom property, the values it is sought between, and the plain value it stands for. */
interface AxisMotion {
  readonly axis: string;
  readonly from: string;
  readonly to: string;
  readonly duration: number;
  readonly easing: string;
  /** The plain value of the property, given the value of the axis. */
  readonly plain: (value: string) => string;
}

/** A block of F 3/5: the property the bridge is written on, and the motion of each of its two axes. */
interface BlockSpec {
  readonly name: string;
  readonly property: 'translate' | 'scale';
  readonly x: AxisMotion;
  readonly y: AxisMotion;
}

/** The three blocks of F 3/5: pixels, a percentage on x and the scale pair. X runs for 800 ms, linear; Y for 400 ms, ease-in. */
const BLOCKS: readonly BlockSpec[] = [
  {
    name: 'px',
    property: 'translate',
    x: {
      axis: '--udx-motion-axis-x',
      from: '0px',
      to: '100px',
      duration: 800,
      easing: 'linear',
      plain: (value) => value + ' 0px',
    },
    y: {
      axis: '--udx-motion-axis-y',
      from: '0px',
      to: '50px',
      duration: 400,
      easing: EASE_IN,
      plain: (value) => '0px ' + value,
    },
  },
  {
    name: 'percentage on x',
    property: 'translate',
    x: {
      axis: '--udx-motion-axis-x',
      from: '-50%',
      to: '-100%',
      duration: 800,
      easing: 'linear',
      plain: (value) => value + ' 0px',
    },
    y: {
      axis: '--udx-motion-axis-y',
      from: '0px',
      to: '50px',
      duration: 400,
      easing: EASE_IN,
      plain: (value) => '0px ' + value,
    },
  },
  {
    name: 'scale pair',
    property: 'scale',
    x: {
      axis: '--udx-motion-axis-scale-x',
      from: '1',
      to: '2',
      duration: 800,
      easing: 'linear',
      plain: (value) => value + ' 1',
    },
    y: {
      axis: '--udx-motion-axis-scale-y',
      from: '1',
      to: '0.5',
      duration: 400,
      easing: EASE_IN,
      plain: (value) => '1 ' + value,
    },
  },
];

/** A bridge: the element it is written on, the keyframe that writes its two axes, and the axis its one computed read goes to. */
interface Bridge {
  readonly element: HTMLElement;
  readonly keyframe: Keyframe;
  readonly axis: string;
}

/** Makes the hold of a bridge: a filling keyframe of zero duration, persisted so that it outlasts its task. */
function makeHold(bridge: Bridge): Animation {
  const hold = bridge.element.animate([bridge.keyframe], {
    duration: 0,
    fill: 'forwards',
  });
  hold.persist();
  return hold;
}

/**
 * The refresh of a bridge (spec section 4.6, point 1): one computed read of its axis, then the old hold cancelled and a new one made
 * and persisted, in the task of the caller. With readFirst false, the new hold is made with no read of the axes first (F 3/5 (c)).
 */
function refreshHold(
  bridge: Bridge,
  previous: Animation,
  readFirst: boolean,
): Animation {
  if (readFirst) read(bridge.element, bridge.axis);
  previous.cancel();
  return makeHold(bridge);
}

/** A block of F 3/5 in the page: its bridge, its axis animations and their plain references, all paused at progress 0. */
interface Block {
  readonly name: string;
  readonly bridge: Bridge;
  /** Each animation with its duration in ms: they are sought together to each step. */
  readonly animations: ReadonlyArray<readonly [Animation, number]>;
  readonly tolerance: number;
  /** The components the bridged element reads, as the engine reports them. */
  actual(): number[];
  /** The components the axes stand for, read from the references at this instant. */
  expected(): number[];
}

/** Builds a block of F 3/5 in the page. */
function buildBlock(spec: BlockSpec): Block {
  const { property, x, y } = spec;
  const element = box();
  const axisX = element.animate([{ [x.axis]: x.from }, { [x.axis]: x.to }], {
    duration: x.duration,
    easing: x.easing,
    fill: 'both',
  });
  const axisY = element.animate([{ [y.axis]: y.from }, { [y.axis]: y.to }], {
    duration: y.duration,
    easing: y.easing,
    fill: 'both',
  });
  const referenceX = box();
  const plainX = referenceX.animate(
    [{ [property]: x.plain(x.from) }, { [property]: x.plain(x.to) }],
    { duration: x.duration, easing: x.easing, fill: 'both' },
  );
  const referenceY = box();
  const plainY = referenceY.animate(
    [{ [property]: y.plain(y.from) }, { [property]: y.plain(y.to) }],
    { duration: y.duration, easing: y.easing, fill: 'both' },
  );
  for (const animation of [axisX, axisY, plainX, plainY]) animation.pause();
  const parse = property === 'translate' ? translateOf : scaleOf;
  return {
    name: spec.name,
    bridge: {
      element,
      keyframe: { [property]: 'var(' + x.axis + ') var(' + y.axis + ')' },
      axis: x.axis,
    },
    animations: [
      [axisX, x.duration],
      [axisY, y.duration],
      [plainX, x.duration],
      [plainY, y.duration],
    ],
    tolerance: property === 'translate' ? TRANSLATE_TOLERANCE : SCALE_TOLERANCE,
    actual: () => parse(read(element, property)),
    expected: () => [
      parse(read(referenceX, property))[0],
      parse(read(referenceY, property))[1],
    ],
  };
}

/** One step of a sweep: the progress, the components the bridged element reads, and the components the axes stand for. */
interface SweepRow {
  readonly progress: number;
  readonly actual: number[];
  readonly expected: number[];
}

/** How the bridge of a block is made at each step: once, before the first seek; made again after one computed read; or made again with no read. */
type Refresh = 'once' | 'read' | 'no-read';

/** What a sweep reads: the expected components before the first seek, and one row per step. */
interface Sweep {
  readonly start: number[];
  readonly rows: readonly SweepRow[];
}

/** Seeks the axes of a block to each step, and reads the bridged element after each one, the bridge being made as refresh says. */
function sweepBlock(block: Block, refresh: Refresh): Sweep {
  let hold = makeHold(block.bridge);
  const start = block.expected();
  const rows: SweepRow[] = [];
  for (const progress of BRIDGE_STEPS) {
    seekAll(block.animations, progress);
    if (refresh !== 'once')
      hold = refreshHold(block.bridge, hold, refresh === 'read');
    rows.push({ progress, actual: block.actual(), expected: block.expected() });
  }
  return { start, rows };
}

/** What an engine reads of a bridge (spec section 4.6, point 4). */
type BridgeReading = 'follows' | 'frozen' | 'late' | 'other';

/**
 * The reading of a sweep: 'follows' when each reading is within tolerance of its expected value; 'frozen' when each is within tolerance
 * of the first reading; 'late' when each is within tolerance of the expected value of the step before (the start, for the first step).
 */
function readingOf({ start, rows }: Sweep, tolerance: number): BridgeReading {
  const close = (actual: readonly number[], expected: readonly number[]) =>
    isClose(actual, expected, tolerance);
  if (rows.every((row) => close(row.actual, row.expected))) return 'follows';
  if (rows.every((row) => close(row.actual, rows[0].actual))) return 'frozen';
  if (
    rows.every((row, index) =>
      close(row.actual, index === 0 ? start : rows[index - 1].expected),
    )
  )
    return 'late';
  return 'other';
}

/** The reading of a bridge made once, per engine (F 3/5 (a)): Chromium follows the axes; Firefox and WebKit keep the first value. */
const MADE_ONCE: Readonly<Record<string, BridgeReading>> = {
  chromium: 'follows',
  firefox: 'frozen',
  webkit: 'frozen',
};

/** The reading of a bridge made again with no read first, per engine (F 3/5 (c)): Firefox reads the seek before, the others follow. */
const NO_READ_FIRST: Readonly<Record<string, BridgeReading>> = {
  chromium: 'follows',
  firefox: 'late',
  webkit: 'follows',
};

/** The rows of a sweep as the logs carry them: rounded. */
interface LoggedRow {
  readonly progress: number;
  readonly actual: number[];
  readonly expected: number[];
}

function roundRows(rows: readonly SweepRow[]): LoggedRow[] {
  return rows.map((row) => ({
    progress: row.progress,
    actual: row.actual.map(round),
    expected: row.expected.map(round),
  }));
}

/** Sweeps the three blocks of F 3/5 with one kind of refresh: the reading of each block, and its rows. */
function sweepBlocks(refresh: Refresh): {
  readings: Record<string, BridgeReading>;
  rows: Record<string, LoggedRow[]>;
} {
  const readings: Record<string, BridgeReading> = {};
  const rows: Record<string, LoggedRow[]> = {};
  for (const spec of BLOCKS) {
    const block = buildBlock(spec);
    const sweep = sweepBlock(block, refresh);
    readings[spec.name] = readingOf(sweep, block.tolerance);
    rows[spec.name] = roundRows(sweep.rows);
  }
  return { readings, rows };
}

/**
 * Fact: the bridge of a split property, a filling hold whose keyframe reads the two axes, follows the axes only when it is made again
 * at each seek. (a) Made once, it follows in Chromium and keeps its first value in Firefox and WebKit. (b) Made again after one computed
 * read of its axis, in the task of the seek, it follows in the three engines, for pixels, a percentage and the scale pair. (c) Made again
 * with no computed read first, Firefox reads the seek before and the others follow. (d) Written inline, it starts the author's transition
 * under each of the three declarations, in the three engines. Rule: the bridge is refreshed at each seek, one computed read and then the
 * hold made again, in one task; each engine's reading is logged, then asserted (spec section 4.6, points 1 and 4).
 */
describe('F 3/5 the bridge of a split property, made once and made again', () => {
  it('(a) made once: it follows in Chromium and keeps its first value in Firefox and WebKit', () => {
    registerAxes();
    const { readings, rows } = sweepBlocks('once');
    record('F 3/5', '(a) made once', { readings, rows });
    for (const [name, reading] of Object.entries(readings))
      expect(reading, name).toBe(MADE_ONCE[engine()]);
  });

  it('(b) made again after one computed read, in the task of each seek: it follows in the three engines', () => {
    registerAxes();
    const { readings, rows } = sweepBlocks('read');
    record('F 3/5', '(b) made again after one computed read', {
      readings,
      rows,
    });
    for (const [name, reading] of Object.entries(readings))
      expect(reading, name).toBe('follows');
  });

  it('(c) made again with no read first, on the px block: Firefox reads the seek before, the others follow', () => {
    registerAxes();
    const block = buildBlock(BLOCKS[0]);
    const sweep = sweepBlock(block, 'no-read');
    const reading = readingOf(sweep, block.tolerance);
    record('F 3/5', '(c) made again with no read first, px', {
      reading,
      rows: roundRows(sweep.rows),
    });
    expect(reading, 'px').toBe(NO_READ_FIRST[engine()]);
  });

  it.each(AUTHOR_TRANSITIONS)(
    '(d) written inline under $name: at least one transitionrun',
    async ({ name, classes }) => {
      registerAxes();
      const element = box(classes);
      const runs = countTransitionRuns(element);
      // The axis runs from 40 px to 100 px in 300 ms; the inline bridge is written once, before it moves.
      const axis = element.animate(
        [{ '--udx-motion-axis-x': '40px' }, { '--udx-motion-axis-x': '100px' }],
        { duration: 300, easing: 'linear', fill: 'forwards' },
      );
      // The element is styled at rest first: a transition starts from the style computed last.
      read(element, 'translate');
      element.style.setProperty(
        'translate',
        'var(--udx-motion-axis-x) var(--udx-motion-axis-y)',
      );
      let worst = 0;
      let transitions = 0;
      for (let frame = 0; frame < 40; frame++) {
        await nextFrame();
        const time = Number(axis.currentTime);
        const translate = translateOf(read(element, 'translate'))[0];
        worst = Math.max(
          worst,
          Math.abs(translate - Math.min(100, 40 + (60 * time) / 300)),
        );
        transitions = Math.max(transitions, cssTransitions(element));
      }
      record('F 3/5', '(d) inline bridge under ' + name, {
        runs: runs(),
        transitions,
        worst: round(worst),
      });
      expect(runs(), 'transitionrun events').toBeGreaterThanOrEqual(1);
      axis.cancel();
    },
  );
});

/** Where a per-frame refresh of a bridge runs (F 3/5 (e)): in a frame callback, or in the finish event of a one-millisecond ticker. */
type RefreshPhase = 'frame-callback' | 'ticker';

/**
 * Runs an axis from 0 to 200 px in 500 ms under a bridge refreshed once per frame, in the given phase, and reads the bridged element in
 * a frame callback registered before the refresh starts, as a page that already samples the element does. Resolves the number of
 * frames read, and how many of them show the bridge away from its axis.
 */
async function sampleRefreshed(
  phase: RefreshPhase,
): Promise<{ frames: number; off: number }> {
  const element = box();
  const bridge: Bridge = {
    element,
    keyframe: {
      translate: 'var(--udx-motion-axis-x) var(--udx-motion-axis-y)',
    } as Keyframe,
    axis: '--udx-motion-axis-x',
  };
  let running = true;
  let frames = 0;
  let off = 0;
  const reader = (): void => {
    if (!running) return;
    const shown = translateOf(read(element, 'translate'))[0];
    const axis = parseFloat(read(element, '--udx-motion-axis-x'));
    frames++;
    if (Math.abs(shown - axis) > TRANSLATE_TOLERANCE) off++;
    requestAnimationFrame(reader);
  };
  requestAnimationFrame(reader);
  await nextFrame();
  const axis = element.animate(
    [{ '--udx-motion-axis-x': '0px' }, { '--udx-motion-axis-x': '200px' }],
    { duration: 500, easing: 'linear', fill: 'forwards' },
  );
  let hold = makeHold(bridge);
  const refresh = (): void => {
    if (!running) return;
    hold = refreshHold(bridge, hold, true);
    if (phase === 'frame-callback') requestAnimationFrame(refresh);
    else tick();
  };
  // A ticker with no target, started at the timeline's current time, finishes at the next frame, in the step that updates the
  // animations and sends their events: before the frame callbacks of the page.
  const tick = (): void => {
    const ticker = new Animation(
      new KeyframeEffect(null, [], { duration: 1 }),
      document.timeline,
    );
    ticker.startTime = document.timeline.currentTime;
    ticker.onfinish = refresh;
  };
  if (phase === 'frame-callback') requestAnimationFrame(refresh);
  else tick();
  await axis.finished;
  running = false;
  hold.cancel();
  axis.cancel();
  return { frames, off };
}

/** The frames a page's frame callback reads off its bridge, per engine (F 3/5 (e)): a frozen bridge refreshed in a later callback lags. */
const READ_BEFORE_FRAME_REFRESH: Readonly<Record<string, 'none' | 'most'>> = {
  chromium: 'none',
  firefox: 'most',
  webkit: 'most',
};

/**
 * Fact: a bridge made again once per frame is read right by a frame callback of the page that was registered before the refresh only
 * when the refresh runs before the frame callbacks. (e) Refreshed in a frame callback of its own, it is one frame late in Firefox and
 * WebKit for every callback that runs before it, and follows in Chromium, whose bridge follows anyway (F 3/5 (a)). Refreshed in the
 * finish event of a one-millisecond ticker with no target, which the engines send when they update the animations, before the frame
 * callbacks, it follows in the three engines. Rule: the per-frame refresh of spec section 4.2 runs in the step that updates the
 * animations, so that what a page reads in its own frame callback is what is shown.
 */
describe('F 3/5 (e) where the per-frame refresh of a bridge runs', () => {
  it('(e) in a frame callback, a callback registered before it reads the frame before in Firefox and WebKit', async () => {
    registerAxes();
    const { frames, off } = await sampleRefreshed('frame-callback');
    record('F 3/5', '(e) refreshed in a frame callback', { frames, off });
    expect(frames).toBeGreaterThan(5);
    if (READ_BEFORE_FRAME_REFRESH[engine()] === 'none') expect(off).toBe(0);
    else expect(off).toBeGreaterThan(frames / 2);
  });

  it('(e) in the finish event of a ticker, every frame callback reads the bridge on its axis, in the three engines', async () => {
    registerAxes();
    const { frames, off } = await sampleRefreshed('ticker');
    record('F 3/5', '(e) refreshed in the finish event of a ticker', {
      frames,
      off,
    });
    expect(frames).toBeGreaterThan(5);
    expect(off).toBe(0);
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
 * Fact: a whole translate replaced in one task, at about 40 %, by its twins on the axis properties with the same startTime keeps its
 * value and its path. Rule: entering a split creates each twin with the timing and the startTime of what it replaces, and cancels
 * that animation in the same task (spec section 4.2).
 */
describe('S 4/10 whole to split, in one task at about 40 %', () => {
  it('the twins with the same startTime keep the value and the path of an untouched animation', async () => {
    registerAxes();
    const element = box();
    const untouchedBox = box();
    const keyframes = [{ translate: '0px 0px' }, { translate: '200px 100px' }];
    const timing: KeyframeAnimationOptions = {
      duration: 1000,
      easing: 'linear',
      fill: 'both',
    };
    const startedAt = Number(document.timeline.currentTime);
    const whole = element.animate(keyframes, timing);
    const untouched = untouchedBox.animate(keyframes, timing);
    whole.startTime = startedAt;
    untouched.startTime = startedAt;
    for (let frame = 0; frame < 600 && Number(whole.currentTime) < 400; frame++)
      await nextFrame();
    const progressAtSwitch = Number(whole.currentTime) / 1000;

    // One task: the value before, the cancel, the twins on the custom properties with the same startTime, the inline pair, the value after.
    const before = translateOf(read(element, 'translate'));
    const twinStart = Number(whole.startTime);
    whole.cancel();
    const twinX = element.animate(
      [{ '--udx-motion-axis-x': '0px' }, { '--udx-motion-axis-x': '200px' }],
      timing,
    );
    const twinY = element.animate(
      [{ '--udx-motion-axis-y': '0px' }, { '--udx-motion-axis-y': '100px' }],
      timing,
    );
    twinX.startTime = twinStart;
    twinY.startTime = twinStart;
    element.style.setProperty(
      'translate',
      'var(--udx-motion-axis-x) var(--udx-motion-axis-y)',
    );
    const after = translateOf(read(element, 'translate'));

    const deviations: number[] = [];
    for (let frame = 0; frame < 10; frame++) {
      await nextFrame();
      const mine = translateOf(read(element, 'translate'));
      const theirs = translateOf(read(untouchedBox, 'translate'));
      deviations.push(
        Math.max(Math.abs(mine[0] - theirs[0]), Math.abs(mine[1] - theirs[1])),
      );
    }
    record('S 4/10', 'whole to split at about 40 %', {
      progressAtSwitch: round(progressAtSwitch),
      before,
      after,
      deviations: deviations.map(round),
    });
    expectClose(after, before, TRANSLATE_TOLERANCE);
    expect(
      Math.max(...deviations),
      'within 1 px of the untouched animation over ten frames',
    ).toBeLessThanOrEqual(1);
    twinX.cancel();
    twinY.cancel();
  });
});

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

/** A composite add of one value to a property, finished at once: the property shows the sum from now on. */
function addFinished(
  element: HTMLElement,
  property: string,
  value: string,
): void {
  element
    .animate([{ [property]: value }, { [property]: value }], {
      duration: 1000,
      fill: 'forwards',
      composite: 'add',
    })
    .finish();
}

/**
 * Fact: composite add on a registered axis property sums its values: a length on a length (5px and 10px), a length on a percentage (50%
 * and 10px) and a number on a number (2 and 0.5). Rule: the live end of an axis is played where the sum is the arithmetic one, so that
 * AXIS_LIVE_END is 'sum' for both syntaxes (spec section 4.4 and 4.6, point 3).
 */
describe('F 5/5 composite add on the axis properties', () => {
  it('writes down the sums of a length, of a length on a percentage and of a number', async () => {
    registerAxes();
    const length = box();
    length.style.setProperty('--udx-motion-axis-x', '5px');
    addFinished(length, '--udx-motion-axis-x', '10px');
    const percent = box();
    percent.style.setProperty('--udx-motion-axis-x', '50%');
    addFinished(percent, '--udx-motion-axis-x', '10px');
    const scaled = box();
    scaled.style.setProperty('--udx-motion-axis-scale-x', '2');
    addFinished(scaled, '--udx-motion-axis-scale-x', '0.5');
    await nextFrame();
    const sums = {
      length: read(length, '--udx-motion-axis-x'),
      percent: read(percent, '--udx-motion-axis-x'),
      number: read(scaled, '--udx-motion-axis-scale-x'),
    };
    record('F 5/5', 'add: 10px on 5px, 10px on 50%, 0.5 on 2', sums);
    expect(sums.length, 'a length on a length').toBe('15px');
    expect(sums.percent, 'a length on a percentage').toBe('calc(50% + 10px)');
    expect(sums.number, 'a number on a number').toBe('2.5');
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

/** The one forced style and layout of the whole document: the style read of a refresh, made once for all its bridges (spec section 4.6, point 1). */
function styleOfDocument(): number {
  return document.documentElement.offsetHeight;
}

/** The median of a list of numbers. */
function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

/** The median and the longest of a list of durations in ms, rounded. */
function summary(values: readonly number[]): {
  median: number;
  longest: number;
} {
  return { median: round(median(values)), longest: round(Math.max(...values)) };
}

/**
 * Fact: with the bridge refreshed in each frame, one computed read and then the hold made again, an author transition on translate does
 * not start for the axis animations of a split property: no transitionrun, no CSS transition listed, and each frame on the path of the
 * axis, under the three declarations in the three engines. Rule: no transition is reported and the Troubleshooting page says nothing about
 * it, since TRANSITION_REPORT is false (spec section 4.6, point 2). The script time of the refresh of one hundred split elements is
 * recorded, with no expectation (point 1).
 */
describe('F 4/5 an author transition on a split property, the bridge refreshed in each frame', () => {
  it.each(AUTHOR_TRANSITIONS)(
    '$name: no transitionrun, no CSS transition, and each frame on the path of the axis',
    async ({ name, classes }) => {
      registerAxes();
      const element = box(classes);
      const runs = countTransitionRuns(element);
      // The axis runs from 40 px to 100 px in 300 ms, the case of a split entered at 40 %.
      const axis = element.animate(
        [{ '--udx-motion-axis-x': '40px' }, { '--udx-motion-axis-x': '100px' }],
        { duration: 300, easing: 'linear', fill: 'forwards' },
      );
      const bridge: Bridge = {
        element,
        keyframe: {
          translate: 'var(--udx-motion-axis-x) var(--udx-motion-axis-y)',
        },
        axis: '--udx-motion-axis-x',
      };
      let hold = makeHold(bridge);
      const samples: Array<{
        time: number;
        translate: number;
        expected: number;
        transitions: number;
        runs: number;
      }> = [];
      for (let frame = 0; frame < 40; frame++) {
        await nextFrame();
        hold = refreshHold(bridge, hold, true);
        const time = Number(axis.currentTime);
        samples.push({
          time: round(time),
          translate: round(translateOf(read(element, 'translate'))[0]),
          expected: round(Math.min(100, 40 + (60 * time) / 300)),
          transitions: cssTransitions(element),
          runs: runs(),
        });
      }
      record('F 4/5', name, samples);
      expect(runs(), 'transitionrun events').toBe(0);
      expect(
        Math.max(...samples.map((sample) => sample.transitions)),
        'CSS transitions listed',
      ).toBe(0);
      for (const sample of samples)
        expect(
          Math.abs(sample.translate - sample.expected),
          'at ' + sample.time + ' ms',
        ).toBeLessThanOrEqual(TRANSLATE_TOLERANCE);
      axis.cancel();
      hold.cancel();
    },
  );

  it('records the script time of the refresh of one hundred moving split elements, after one style read for the document', async () => {
    registerAxes();
    const animations: Animation[] = [];
    const bridges: Bridge[] = [];
    for (let index = 0; index < 100; index++) {
      const element = box();
      animations.push(
        element.animate(
          [
            { '--udx-motion-axis-x': '0px' },
            { '--udx-motion-axis-x': '1000px' },
          ],
          { duration: 10000, easing: 'linear', fill: 'both' },
        ),
      );
      bridges.push({
        element,
        keyframe: {
          translate: 'var(--udx-motion-axis-x) var(--udx-motion-axis-y)',
        },
        axis: '--udx-motion-axis-x',
      });
    }
    let holds = bridges.map((bridge) => makeHold(bridge));
    const refreshMs: number[] = [];
    const styleReadMs: number[] = [];
    for (let frame = 0; frame < 90; frame++) {
      await nextFrame();
      const styled = performance.now();
      // The one forced style and layout of the document, before the holds are made: no read of their own (spec section 4.6, point 1).
      styleOfDocument();
      const started = performance.now();
      holds = holds.map((hold, index) =>
        refreshHold(bridges[index], hold, false),
      );
      refreshMs.push(performance.now() - started);
      styleReadMs.push(started - styled);
    }
    record(
      'F 4/5',
      'refresh of one hundred moving split elements, per frame, in ms',
      {
        refresh: summary(refreshMs),
        styleRead: summary(styleReadMs),
      },
    );
    for (const hold of holds) hold.cancel();
    for (const animation of animations) animation.cancel();
  });
});

/**
 * Fact: a script's read of a running animation gives its value at the frame's time in Chromium and Firefox, and at the live time in
 * WebKit, while the animation's own currentTime stays at the frame's time in the three engines; an animation created in a frame
 * callback is read at that frame's time in that callback, in the three engines. Rule: a test that compares two reads made at
 * different moments, an element with its twin or a run with a reference run, compares them at the frame's time (`readAtFrameTime`,
 * `sampleWithTwin`) or at the time each shows (`readSampled`), never as if both had been read at one instant (sample-clock.ts).
 */
describe('the clock of a read of a running animation', () => {
  /** A linear translation of one px per ms, mounted for the case. */
  function linear(): { element: HTMLElement; animation: Animation } {
    const element = document.createElement('div');
    element.style.cssText = 'width: 10px; height: 10px;';
    document.body.append(element);
    mounted.push(element);
    const animation = element.animate(
      [{ translate: '0px' }, { translate: '100000px' }],
      { duration: 100_000, easing: 'linear' },
    );
    return { element, animation };
  }
  const translateOf = (element: Element) =>
    parseFloat(getComputedStyle(element).translate);
  const wait = (ms: number) => {
    const until = performance.now() + ms;
    while (performance.now() < until);
  };
  const frame = () =>
    new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

  it("a running animation is read at the live time in WebKit, at the frame's in Chromium and Firefox", async () => {
    const { element, animation } = linear();
    await frame();
    await frame();
    const first = translateOf(element);
    const time = animation.currentTime;
    wait(4);
    const moved = translateOf(element) - first;
    record('clock of a read', 'moved in 4 ms of one frame', { moved });
    expect(animation.currentTime).toBe(time);
    expect(moved >= 2).toBe(engine() === 'webkit');
    expect(await readsAnimationsLive()).toBe(engine() === 'webkit');
  });

  it("an animation created in a frame callback is read at that frame's time in that callback", async () => {
    await frame();
    const { element, animation } = linear();
    animation.startTime = Number(document.timeline.currentTime) - 1000;
    wait(4);
    record('clock of a read', 'created in the frame', {
      value: translateOf(element),
    });
    expect(translateOf(element)).toBeCloseTo(1000, 0);
  });
});
