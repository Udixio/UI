import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { userEvent } from 'vitest/browser';
import { attach, getBinding, type Attachment } from './attach.js';
import { AXIS_PROPERTIES } from './channel-split.js';
import { CLAIM_LEVELS, claimsOf, type ClaimSource } from './claims.js';
import { defineMotion } from './define-motion.js';
import './index.js';
import { readKeyframes, type StyleKeyframe } from './keyframes.js';
import { curveOracle } from './test-utils/oracle.js';
import { planTiming } from './timing-plan.js';
import { expectNoJump, type Sample } from './test-utils/no-jump.js';
import {
  readAtFrameTime,
  readsAnimationsLive,
} from './test-utils/sample-clock.js';
// The split per axis is warm in this file: its entry is loaded before the first call.
import './axis-split-entry.js';

// Two claims on the two axes of one property run side by side (spec §4.1, §4.2): a split. The cases are those of spec §7.2
// (A1 to A4), and what a split must keep: a sought axis read in its task, no ticker left behind.

defineMotion('sp-slide', { keyframes: [{ x: 40 }, { x: 0 }] });
defineMotion('sp-up', { keyframes: { y: -4 } });
defineMotion('sp-wide', { keyframes: { scaleX: 1.1 } });
defineMotion('sp-narrow', { keyframes: { scaleY: 0.9 } });

const HOVER: ClaimSource = { level: CLAIM_LEVELS.hover, name: 'hover' };
const EVENT: ClaimSource = { level: CLAIM_LEVELS.event, name: 'event' };
const SCROLL: ClaimSource = { level: CLAIM_LEVELS.driver, name: 'scroll' };
/** The scroll timeline constructor, which the DOM typings of this build do not declare. */
type ScrollTimelineConstructor = new (options: {
  source: Element;
  axis: 'block' | 'inline';
}) => AnimationTimeline;
const ScrollTimelineOf = window as unknown as {
  ScrollTimeline: ScrollTimelineConstructor;
};
/** Whether this engine has scroll timelines: Firefox has none in this build, and the case of a timeline is skipped there. */
const HAS_SCROLL_TIMELINE = 'ScrollTimeline' in window;

// A rest of translate that is a percentage on x, as a stylesheet writes it; the element is 200 px wide, so its x rests at -100 px.
const CSS = `
.sp-centred { position: relative; left: 50%; translate: -50% 0px; }
`;

let root: HTMLElement;
let parking: HTMLElement;
let tickers: TickerRecord;
let style: HTMLStyleElement;
const made: Attachment[] = [];

beforeAll(async () => {
  await readsAnimationsLive();
  style = document.createElement('style');
  style.textContent = CSS;
  document.head.append(style);
});

afterAll(() => {
  style.remove();
});

beforeEach(async () => {
  tickers = recordTickers();
  root = document.createElement('div');
  document.body.append(root);
  // The pointer rests on a corner that no element of a test covers, so that no test starts over a stale hover.
  parking = document.createElement('div');
  parking.style.cssText =
    'position: fixed; right: 40px; bottom: 40px; width: 40px; height: 40px;';
  document.body.append(parking);
  await userEvent.hover(parking);
});

afterEach(async () => {
  tickers.stop();
  await userEvent.hover(parking);
  parking.remove();
  for (const attachment of made.splice(0)) attachment.detach();
  root.remove();
});

/** A 200 by 120 px element under the root, focusable so that the keyboard reaches it. */
function element(): HTMLElement {
  const el = document.createElement('article');
  el.tabIndex = 0;
  el.style.display = 'block';
  el.style.width = '200px';
  el.style.height = '120px';
  root.append(el);
  return el;
}

/** Keeps an attachment the test made, so that it is detached after the test. */
function attached<T extends Attachment>(attachment: T): T {
  made.push(attachment);
  return attachment;
}

/** Resolves at the next animation frame, with its timestamp. The test's own frames are not the registry's: they use the captured function. */
const realFrame = window.requestAnimationFrame.bind(window);
const nextFrame = (): Promise<number> =>
  new Promise((resolve) => realFrame(resolve));

/** Waits `count` animation frames. */
async function frames(count: number): Promise<void> {
  for (let frame = 0; frame < count; frame++) await nextFrame();
}

/** Frames until `done` holds, at most `cap` of them; resolves whether it holds. */
async function until(done: () => boolean, cap = 300): Promise<boolean> {
  for (let frame = 0; frame < cap && !done(); frame++) await nextFrame();
  return done();
}

/** Frames until the trigger `name` of the element is bound, which waits for the states entry to land. */
const bound = (el: Element, name: string): Promise<boolean> =>
  until(() => getBinding(el, name) !== undefined);

/** The px components of the translate an element shows: `none` is zero, and a missing second value is zero. */
function translatePx(el: Element): [number, number] {
  const value = getComputedStyle(el).translate;
  if (value === 'none') return [0, 0];
  const [x, y = '0px'] = value.split(' ');
  return [Number.parseFloat(x), Number.parseFloat(y)];
}

/**
 * One component of the translate an element shows, at the time of the frame. An element and its twin are compared through it: once
 * split, the element reads at the frame's time in WebKit, and its twin, whose translate runs whole, at the live time of the read
 * (`sample-clock.ts`). Read as they are, the two differ by what the motion moved since the frame began, though nothing jumped.
 * @param el - The element.
 * @param axis - 0 for x, 1 for y.
 * @param t - The timestamp of the frame.
 */
const translateAt = (el: Element, axis: 0 | 1, t: number): number =>
  readAtFrameTime(() => translatePx(el)[axis], t);

/** The two components of the scale an element shows: a single value is both, and `none` is 1 1. */
function scalePair(el: Element): [number, number] {
  const value = getComputedStyle(el).scale;
  if (value === 'none') return [1, 1];
  const parts = value.split(' ').map((part) => Number.parseFloat(part));
  return [parts[0], parts[1] ?? parts[0]];
}

/** Whether two numbers are the same to the thousandth. */
const near = (value: number, target: number): boolean =>
  Math.abs(value - target) < 1e-3;

/** The progress of the presence entry of an element: its animation of `translate`, or of the axis that carries it once split. */
function entryProgress(el: Element): number {
  const entry = el
    .getAnimations()
    .find(
      (animation) =>
        animation.effect instanceof KeyframeEffect &&
        animation.effect
          .getKeyframes()
          .some(
            (frame) => 'translate' in frame || '--udx-motion-axis-x' in frame,
          ) &&
        Number(animation.effect?.getComputedTiming().duration ?? 0) > 0,
    );
  return entry?.effect?.getComputedTiming().progress ?? 1;
}

/** The tickers a window makes: target-less animations, which no engine lists in `document.getAnimations()` (spec §4.2). */
interface TickerRecord {
  /** Every ticker made since the record started. */
  readonly made: Animation[];
  /** The tickers that run now. */
  running(): Animation[];
  /** Gives the window its Animation back. */
  stop(): void;
}

/**
 * Records the tickers that the registry makes in the window: the window's Animation is replaced, while the record runs, by a subclass
 * that keeps each target-less animation it makes. A ticker of one millisecond ends at the next frame, so a record of what runs is taken
 * in the frame callbacks of the test, which run after the frame's step that makes the tickers.
 */
function recordTickers(): TickerRecord {
  const Native = window.Animation;
  const made: Animation[] = [];
  window.Animation = class extends Native {
    constructor(
      effect?: AnimationEffect | null,
      timeline?: AnimationTimeline | null,
    ) {
      super(effect, timeline);
      if (effect instanceof KeyframeEffect && effect.target === null)
        made.push(this);
    }
  };
  return {
    made,
    running: () =>
      made.filter((animation) => animation.playState === 'running'),
    stop: () => {
      window.Animation = Native;
    },
  };
}

/** Whether two lists hold the same objects, in the same order. */
const sameObjects = (a: readonly object[], b: readonly object[]): boolean =>
  a.length === b.length && a.every((item, index) => item === b[index]);

/** A reading of an element at one animation frame, with the frame's timestamp. */
interface Reading<T> {
  readonly t: number;
  readonly value: T;
}

/**
 * Reads the element and its twin at each animation frame, in the same frame, from the start of `act` until it has ended and
 * `settled` holds. The twin is the reference of `expectNoJump`: the same transition, started in the same task.
 */
async function twinTrace<T>(
  el: HTMLElement,
  twin: HTMLElement,
  read: (target: HTMLElement, t: number) => T,
  act: () => Promise<unknown>,
  settled: () => boolean,
  cap = 1200,
): Promise<{ samples: Reading<T>[]; reference: Reading<T>[] }> {
  let done = false;
  const finished = act().then(() => {
    done = true;
  });
  const samples: Reading<T>[] = [];
  const reference: Reading<T>[] = [];
  for (let frame = 0; frame < cap; frame++) {
    const t = await nextFrame();
    samples.push({ t, value: read(el, t) });
    reference.push({ t, value: read(twin, t) });
    if (done && settled()) break;
  }
  await finished;
  return { samples, reference };
}

const samplesOf = <T>(
  readings: Reading<T>[],
  pick: (value: T) => number,
): Sample[] => readings.map(({ t, value }) => ({ t, value: pick(value) }));

describe('A1 to A4: two claims on the two axes of one property (spec §7.2)', () => {
  it('A1: a hover on y during the entry of x never meets it: x stays on the entry, y follows the hover, and neither jumps', async () => {
    // A warm-up state loads the states entry before the element's entry starts, so that the hover is bound on attach.
    const warm = element();
    attached(attach(warm, { hover: 'sp-up' }));
    expect(await bound(warm, 'hover')).toBe(true);

    const el = element();
    const twin = element();
    const hovered = element();
    attached(attach(el, { presence: 'sp-slide', hover: 'sp-up' }));
    attached(attach(twin, { presence: 'sp-slide' }));
    expect(getBinding(el, 'hover')).toBeDefined();
    // The reference of y is hovered in the task of the element's own hover (its listener runs in the same event), and released with it.
    let alone: ReturnType<typeof hoverOn> | undefined;
    el.addEventListener('pointerenter', () => {
      alone = hoverOn(hovered);
    });
    el.addEventListener('pointerleave', () => {
      alone?.release();
    });
    let done = false;
    const finished = (async () => {
      await frames(2);
      await userEvent.hover(el, { force: true });
      await frames(12);
      await userEvent.unhover(el);
    })().then(() => {
      done = true;
    });
    const x: Sample[] = [];
    const xReference: Sample[] = [];
    const y: Sample[] = [];
    const yReference: Sample[] = [];
    while (
      x.length < 1200 &&
      !(done && entryProgress(el) >= 1 && el.getAnimations().length === 0)
    ) {
      const t = await nextFrame();
      x.push({ t, value: translateAt(el, 0, t) });
      xReference.push({ t, value: translateAt(twin, 0, t) });
      y.push({ t, value: translatePx(el)[1] });
      yReference.push({ t, value: translatePx(hovered)[1] });
    }
    await finished;
    expectNoJump(x, 'px', xReference);
    expectNoJump(y, 'px', yReference);
    // y moves by the hover and returns.
    expect(Math.min(...y.map((sample) => sample.value))).toBeLessThan(-3.5);
    expect(y[y.length - 1].value).toBeCloseTo(0, 1);
  });

  it('A2: a hover started when the entry is at 40 % differs by less than 0.5 px across the split, and follows the entry within 1 px after', async () => {
    const el = element();
    const twin = element();
    attached(attach(el, { presence: 'sp-slide' }));
    attached(attach(twin, { presence: 'sp-slide' }));
    expect(await until(() => entryProgress(el) >= 0.4)).toBe(true);
    const before = translatePx(el)[0];
    // The split happens in this task: the value read after it is the value read before it.
    const held = claimsOf(el).hold(
      HOVER,
      readKeyframes([{ y: -4 }]).slice(),
      planTiming(readKeyframes([{ y: -4 }]).slice(), {
        contract: 'state',
        scale: 1,
      }),
    );
    const after = translatePx(el)[0];
    expect(Math.abs(after - before)).toBeLessThan(0.5);
    // The hover is shown while the entry still runs: y leaves rest before the entry ends.
    let movedWhileEntering = false;
    await until(() => {
      if (Math.abs(translatePx(el)[1]) > 1) {
        movedWhileEntering = entryProgress(el) < 1;
        return true;
      }
      return entryProgress(el) >= 1;
    }, 60);
    expect(movedWhileEntering).toBe(true);
    const samples: Sample[] = [];
    const reference: Sample[] = [];
    for (let frame = 0; frame < 10; frame++) {
      const t = await nextFrame();
      samples.push({ t, value: translateAt(el, 0, t) });
      reference.push({ t, value: translateAt(twin, 0, t) });
    }
    expectNoJump(samples, 'px', reference);
    held.release();
  });

  it("A3: after the cases end, nothing is left: no animation, the stylesheet's translate, and the style attribute as it was", async () => {
    const warm = element();
    attached(attach(warm, { hover: 'sp-up' }));
    expect(await bound(warm, 'hover')).toBe(true);

    const el = element();
    attached(attach(el, { presence: 'sp-slide', hover: 'sp-up' }));
    const styleBefore = el.getAttribute('style');
    const seen: (string | null)[] = [];
    let deepest = 0;
    await userEvent.hover(el, { force: true });
    for (let frame = 0; frame < 20; frame++) {
      await nextFrame();
      deepest = Math.min(deepest, translatePx(el)[1]);
      seen.push(el.getAttribute('style'));
    }
    await userEvent.unhover(el);
    expect(
      await until(
        () => el.getAnimations().length === 0 && entryProgress(el) >= 1,
        600,
      ),
    ).toBe(true);
    seen.push(el.getAttribute('style'));
    expect(el.getAnimations()).toHaveLength(0);
    expect(getComputedStyle(el).translate).toBe('none');
    expect(seen.every((value) => value === styleBefore)).toBe(true);
    // The hover was shown while the split lasted: y went down to the hover's value.
    expect(deepest).toBeLessThan(-3.5);
  });

  it('A4: each axis has its own value at each read: a hover on scaleX and a press on scaleY, and a rest of translate -50% 0 kept on x under a hover on y', async () => {
    const el = element();
    attached(attach(el, { hover: 'sp-wide', press: 'sp-narrow' }));
    expect(await bound(el, 'press')).toBe(true);
    // Each state is read once it has settled: a spring passes its target before it rests, and a hover still moving when the press
    // starts goes on moving on its axis with its velocity (spec §4.4), so a read when y first meets 0.9 would find x off 1.1.
    await userEvent.hover(el);
    expect(await getBinding(el, 'hover')?.handle?.finished).toBe('finished');
    el.focus();
    await userEvent.keyboard('{Space>}');
    expect(await getBinding(el, 'press')?.handle?.finished).toBe('finished');
    expect(near(scalePair(el)[0], 1.1)).toBe(true);
    expect(near(scalePair(el)[1], 0.9)).toBe(true);
    await userEvent.keyboard('{/Space}');
    await userEvent.unhover(el);
    expect(
      await until(() => near(scalePair(el)[0], 1) && near(scalePair(el)[1], 1)),
    ).toBe(true);

    const centred = element();
    centred.classList.add('sp-centred');
    attached(attach(centred, { hover: 'sp-up' }));
    expect(await bound(centred, 'hover')).toBe(true);
    await userEvent.hover(centred);
    expect(await until(() => translatePx(centred)[1] < -3.5)).toBe(true);
    // The percentage stays a percentage on its axis: the computed x is -50%, the y is the hover's.
    const [computedX, computedY] =
      getComputedStyle(centred).translate.split(' ');
    expect(computedX).toBe('-50%');
    expect(Number.parseFloat(computedY)).toBeLessThan(-3.5);
    await userEvent.unhover(centred);
  });
});

describe('the split keeps what it must (spec §4.2, §7.2)', () => {
  it('a claim on the other axis of a whole property keeps the value read when its first animation was created', async () => {
    const warm = element();
    attached(attach(warm, { hover: 'sp-up' }));
    expect(await bound(warm, 'hover')).toBe(true);
    const el = element();
    el.style.translate = '0px 10px';
    attached(attach(el, { hover: 'sp-wide' }));
    expect(await bound(el, 'hover')).toBe(true);
    await userEvent.hover(el);
    expect(await until(() => scalePair(el)[0] > 1.05)).toBe(true);
    // Only x is named by the motion of the hover on scaleX: the y of the element is the value it had (10 px).
    expect(translatePx(el)[1]).toBeCloseTo(10, 3);
    await userEvent.unhover(el);
    expect(await until(() => el.getAnimations().length === 0)).toBe(true);
  });

  it('a split axis that is sought is read at its new value in the same task', async () => {
    const el = element();
    const held = claimsOf(el).hold(
      HOVER,
      readKeyframes([{ y: -4 }]).slice(),
      planTiming(readKeyframes([{ y: -4 }]).slice(), {
        contract: 'state',
        scale: 1,
      }),
    );
    // A second claim on x makes the property split: its own motion, held at once.
    const other = claimsOf(el).hold(
      { level: CLAIM_LEVELS.press, name: 'press' },
      readKeyframes([{ x: 8 }]).slice(),
      planTiming(readKeyframes([{ x: 8 }]).slice(), {
        contract: 'state',
        scale: 1,
      }),
    );
    // Sought to the middle of the hover, the value of that instant is read at once, between rest and its end.
    held.handle.seek(150);
    const middle = translatePx(el)[1];
    expect(middle).toBeLessThan(-0.5);
    expect(middle).toBeGreaterThan(-5);
    // Sought past its end, the hover is at its value in the same task.
    held.handle.seek(2000);
    expect(Math.abs(translatePx(el)[1] + 4)).toBeLessThan(0.05);
    other.release();
    held.release();
  });

  it('the bridge is refreshed by a ticker while an axis moves, and none is left at rest or after the merge', async () => {
    const warm = element();
    attached(attach(warm, { hover: 'sp-up' }));
    expect(await bound(warm, 'hover')).toBe(true);
    const el = element();
    attached(attach(el, { presence: 'sp-slide', hover: 'sp-up' }));
    await userEvent.hover(el, { force: true });
    // While the axis moves, the window makes a ticker for the bridge in each frame (spec §4.2).
    expect(await until(() => tickers.running().length > 0, 60)).toBe(true);
    expect(await until(() => entryProgress(el) >= 1, 600)).toBe(true);
    // At rest, the bridge is no longer made again: the animations of the element stay the same objects, and no ticker runs.
    expect(await until(() => tickers.running().length === 0, 60)).toBe(true);
    const atRest = el.getAnimations();
    await frames(10);
    expect(sameObjects(el.getAnimations(), atRest)).toBe(true);
    expect(tickers.running()).toHaveLength(0);
    await userEvent.unhover(el);
    expect(await until(() => el.getAnimations().length === 0, 600)).toBe(true);
    // After the merge, nothing changes over ten frames, and no ticker runs.
    await frames(10);
    expect(el.getAnimations()).toHaveLength(0);
    expect(tickers.running()).toHaveLength(0);
  });

  it('a ticker that the page cancels is made again in the next frame, while an axis moves', async () => {
    const el = element();
    attached(attach(el, { presence: 'sp-slide', hover: 'sp-up' }));
    await userEvent.hover(el, { force: true });
    expect(await until(() => tickers.running().length > 0, 60)).toBe(true);
    expect(entryProgress(el)).toBeLessThan(1);
    for (const ticker of tickers.running()) ticker.cancel();
    // The window does not stop: the cancelled ticker is replaced, and its replacement runs in the frame after it.
    expect(await until(() => tickers.running().length > 0, 3)).toBe(true);
  });
});

/** The timing plan of frames that a claim of the given contract plays, at the scale of a test. */
const planFor = (
  frames: readonly StyleKeyframe[],
  contract: 'state' | 'event',
) => planTiming(readKeyframes(frames), { contract, scale: 1 });

/** Whether an animation of the element writes one of its axis properties: a split's animations do, a whole property's never do. */
const writesAnAxis = (el: Element): boolean =>
  el.getAnimations().some((animation) => {
    if (!(animation.effect instanceof KeyframeEffect)) return false;
    return animation.effect
      .getKeyframes()
      .some((frame) =>
        Object.values(AXIS_PROPERTIES).some((axis) => axis.name in frame),
      );
  });

/** Loads the states entry, so that a hover is played by a state tween: the warm-up that the state tweens of this file wait for. */
async function loadStates(): Promise<void> {
  const warm = element();
  attached(attach(warm, { hover: 'sp-up' }));
  expect(await bound(warm, 'hover')).toBe(true);
}

/** A hover of y, held on the element: a state tween of its translate, from rest to `distance` px. */
function hoverOn(target: HTMLElement, distance = -4) {
  const frames: StyleKeyframe[] = [{ y: distance }];
  return claimsOf(target).hold(
    HOVER,
    readKeyframes(frames).slice(),
    planFor(frames, 'state'),
  );
}

/** Counts the tickers the window makes while `act` runs: one in each frame in which an axis of a split property moves. */
async function tickersMadeDuring(act: () => Promise<void>): Promise<number> {
  const before = tickers.made.length;
  await act();
  return tickers.made.length - before;
}

/** The px translate of the element at each animation frame, until `settled` resolves, and at most `cap` frames. */
async function traceUntil(
  el: HTMLElement,
  settled: Promise<unknown>,
  cap = 600,
): Promise<[number, number][]> {
  let done = false;
  void settled.then(() => {
    done = true;
  });
  const trace: [number, number][] = [];
  for (let frame = 0; frame < cap && !done; frame++) {
    await nextFrame();
    trace.push(translatePx(el));
  }
  return trace;
}

describe('kept frames and drivers beside a split (spec §4.1 (a))', () => {
  it('two kept frames on the two axes do not split', async () => {
    const el = element();
    const claims = claimsOf(el);
    const first = [{ x: 100 }];
    const keptX = claims.play(EVENT, first, planFor(first, 'event'), 'keep');
    expect(await keptX.handle.finished).toBe('finished');
    const second = [{ y: 20 }];
    const keptY = claims.play(EVENT, second, planFor(second, 'event'), 'keep');
    expect(await keptY.handle.finished).toBe('finished');
    const [x, y] = translatePx(el);
    expect(x).toBeCloseTo(100, 3);
    expect(y).toBeCloseTo(20, 3);
    expect(writesAnAxis(el)).toBe(false);
    // Once the plays have ended, no ticker is made in two frames: a split would keep one for its bridge.
    expect(await tickersMadeDuring(() => frames(2))).toBe(0);
  });

  it('a kept frame beside a hover on the other axis splits, and merges when the hover has left', async () => {
    const el = element();
    const claims = claimsOf(el);
    const kept = [{ x: 100 }];
    const keptX = claims.play(EVENT, kept, planFor(kept, 'event'), 'keep');
    expect(await keptX.handle.finished).toBe('finished');
    const hover = claims.hold(
      HOVER,
      [{ y: 30 }],
      planFor([{ y: 30 }], 'state'),
    );
    const arrival = await traceUntil(el, hover.handle.finished);
    expect(await hover.handle.finished).toBe('finished');
    expect(translatePx(el)[1]).toBeCloseTo(30, 3);
    const back = hover.release();
    const ret = await traceUntil(el, back.finished);
    expect(await back.finished).toBe('finished');
    // The kept frame holds x at 100 while y moves, on the way there and on the way back.
    for (const [x] of [...arrival, ...ret])
      expect(Math.abs(x - 100)).toBeLessThan(0.5);
    expect(translatePx(el)[1]).toBeCloseTo(0, 3);
    expect(writesAnAxis(el)).toBe(false);
  });

  it('A7: a driver on y beside a hover on x: y follows the driver while the hover holds, and x returns on its own', async () => {
    const el = element();
    const claims = claimsOf(el);
    const driver = claims.drive(SCROLL, [{ y: 0 }, { y: 100 }], null);
    driver.seek(0.5);
    expect(translatePx(el)[1]).toBeCloseTo(50, 0);
    const hover = claims.hold(HOVER, [{ x: 8 }], planFor([{ x: 8 }], 'state'));
    expect(await hover.handle.finished).toBe('finished');
    expect(writesAnAxis(el)).toBe(true);
    expect(translatePx(el)[0]).toBeCloseTo(8, 3);
    expect(translatePx(el)[1]).toBeCloseTo(50, 0);
    // The driver is sought in the task of the seek: y shows it at once, and x keeps the hover.
    driver.seek(0.25);
    expect(translatePx(el)[0]).toBeCloseTo(8, 3);
    expect(translatePx(el)[1]).toBeCloseTo(25, 0);
    expect(await hover.release().finished).toBe('finished');
    expect(translatePx(el)[0]).toBeCloseTo(0, 3);
    expect(translatePx(el)[1]).toBeCloseTo(25, 0);
    // Only the driver is left on the property: it is whole again, and no axis is written.
    expect(writesAnAxis(el)).toBe(false);
    driver.seek(1);
    expect(translatePx(el)[1]).toBeCloseTo(100, 0);
    driver.stop();
    expect(el.getAnimations()).toHaveLength(0);
    expect(translatePx(el)[1]).toBeCloseTo(0, 3);
  });

  it.runIf(HAS_SCROLL_TIMELINE)(
    'A7 on a scroll timeline: y is the scroll progress in the task of the split and in the task of the merge',
    async () => {
      const scroller = document.createElement('div');
      scroller.style.cssText = 'overflow: auto; height: 100px; width: 200px;';
      const spacer = document.createElement('div');
      spacer.style.height = '400px';
      scroller.append(spacer);
      root.append(scroller);
      const el = element();
      const timeline = new ScrollTimelineOf.ScrollTimeline({
        source: scroller,
        axis: 'block',
      });
      const claims = claimsOf(el);
      const max = scroller.scrollHeight - scroller.clientHeight;
      // The progress of a scroll timeline is updated at the frame that follows a scroll: the driver starts at a settled progress.
      scroller.scrollTop = max / 2;
      await frames(2);
      // A driver on a timeline is bound to it in the task that made it: its progress shows with no frame to wait for.
      const driver = claims.drive(SCROLL, [{ y: 0 }, { y: 100 }], timeline);
      expect(translatePx(el)[1]).toBeCloseTo(50, 0);
      const hover = claims.hold(
        HOVER,
        [{ x: 8 }],
        planFor([{ x: 8 }], 'state'),
      );
      expect(writesAnAxis(el)).toBe(true);
      expect(translatePx(el)[1]).toBeCloseTo(50, 0);
      expect(await hover.handle.finished).toBe('finished');
      expect(translatePx(el)[0]).toBeCloseTo(8, 3);
      scroller.scrollTop = max / 4;
      await frames(2);
      expect(translatePx(el)[1]).toBeCloseTo(25, 0);
      // The property merges in the task where the return of x ends: y reads the driver's progress in that task too.
      expect(await hover.release().finished).toBe('finished');
      expect(writesAnAxis(el)).toBe(false);
      expect(translatePx(el)[0]).toBeCloseTo(0, 3);
      expect(translatePx(el)[1]).toBeCloseTo(25, 0);
      driver.stop();
      expect(el.getAnimations()).toHaveLength(0);
    },
  );

  it.runIf(HAS_SCROLL_TIMELINE)(
    'A7 on a scroll timeline over a range: the split and the merge keep the progress in their task, and the range still binds it after',
    async () => {
      const scroller = document.createElement('div');
      scroller.style.cssText = 'overflow: auto; height: 100px; width: 200px;';
      const spacer = document.createElement('div');
      spacer.style.height = '1100px';
      scroller.append(spacer);
      root.append(scroller);
      const el = element();
      const timeline = new ScrollTimelineOf.ScrollTimeline({
        source: scroller,
        axis: 'block',
      });
      const claims = claimsOf(el);
      // A room of 1000 px: the range runs from 400 px to 600 px of scroll.
      scroller.scrollTop = 500;
      await frames(2);
      // The engine aligns the start of the animation with its range at the next frame.
      const driver = claims.drive(SCROLL, [{ y: 0 }, { y: 100 }], timeline, [
        '40%',
        '60%',
      ]);
      await frames(2);
      expect(translatePx(el)[1]).toBeCloseTo(50, 0);
      const hover = claims.hold(
        HOVER,
        [{ x: 8 }],
        planFor([{ x: 8 }], 'state'),
      );
      expect(writesAnAxis(el)).toBe(true);
      expect(translatePx(el)[1]).toBeCloseTo(50, 0);
      expect(await hover.handle.finished).toBe('finished');
      scroller.scrollTop = 550;
      await frames(2);
      expect(translatePx(el)[1]).toBeCloseTo(75, 0);
      expect(await hover.release().finished).toBe('finished');
      expect(writesAnAxis(el)).toBe(false);
      expect(translatePx(el)[1]).toBeCloseTo(75, 0);
      for (const [top, y] of [
        [300, 0],
        [450, 25],
        [700, 100],
      ] as const) {
        scroller.scrollTop = top;
        await frames(2);
        expect(translatePx(el)[1]).toBeCloseTo(y, 0);
      }
      driver.stop();
      expect(el.getAnimations()).toHaveLength(0);
    },
  );

  it.runIf(HAS_SCROLL_TIMELINE)(
    'A7 on a scroll timeline over a range that moves with the layout: after the split and after the merge, the progress follows the new range',
    async () => {
      const scroller = document.createElement('div');
      scroller.style.cssText = 'overflow: auto; height: 100px; width: 200px;';
      const spacer = document.createElement('div');
      spacer.style.height = '1100px';
      scroller.append(spacer);
      root.append(scroller);
      const el = element();
      const timeline = new ScrollTimelineOf.ScrollTimeline({
        source: scroller,
        axis: 'block',
      });
      const claims = claimsOf(el);
      scroller.scrollTop = 500;
      await frames(2);
      const driver = claims.drive(SCROLL, [{ y: 0 }, { y: 100 }], timeline, [
        '40%',
        '60%',
      ]);
      await frames(2);
      expect(translatePx(el)[1]).toBeCloseTo(50, 0);
      // The split renews the driver; then the room grows to 2000 px, and the range runs from 800 px to 1200 px of scroll.
      const hover = claims.hold(
        HOVER,
        [{ x: 8 }],
        planFor([{ x: 8 }], 'state'),
      );
      expect(writesAnAxis(el)).toBe(true);
      spacer.style.height = '2100px';
      scroller.scrollTop = 1000;
      await frames(2);
      expect(translatePx(el)[1]).toBeCloseTo(50, 0);
      expect(await hover.handle.finished).toBe('finished');
      // The merge renews it again; then the room is 1500 px, and the range runs from 600 px to 900 px of scroll.
      expect(await hover.release().finished).toBe('finished');
      expect(writesAnAxis(el)).toBe(false);
      spacer.style.height = '1600px';
      scroller.scrollTop = 675;
      await frames(2);
      expect(translatePx(el)[1]).toBeCloseTo(25, 0);
      driver.stop();
      expect(el.getAnimations()).toHaveLength(0);
    },
  );
});

describe('a registry call made from a notification (spec §4.2)', () => {
  it('a claim started from an onSettle splits its axis in the same task: no frame passes before the split is in place', async () => {
    const el = element();
    const claims = claimsOf(el);
    const started: ReturnType<typeof claims.hold>[] = [];
    const press = claims.hold(
      { level: CLAIM_LEVELS.press, name: 'press' },
      readKeyframes([{ x: 8 }]),
      planFor([{ x: 8 }], 'state'),
      {
        onSettle: () => {
          started.push(
            claims.hold(
              HOVER,
              readKeyframes([{ y: 10 }]),
              planFor([{ y: 10 }], 'state'),
            ),
          );
        },
      },
    );
    expect(await press.handle.finished).toBe('finished');
    // The press settled in the call that ends its transition, and the hover it started from the notification of that call is in
    // place before the call returns: no frame passes, the axes are split and each shows its claim.
    expect(started).toHaveLength(1);
    expect(writesAnAxis(el)).toBe(true);
    const tops = claims
      .claims()
      .filter((view) => view.top)
      .map((view) => view.channel)
      .sort();
    expect(tops).toEqual(['x', 'y']);
    expect(await started[0].handle.finished).toBe('finished');
    expect(translatePx(el)[0]).toBeCloseTo(8, 3);
    expect(translatePx(el)[1]).toBeCloseTo(10, 3);
    press.release();
    started[0].release();
    expect(await until(() => el.getAnimations().length === 0, 600)).toBe(true);
    expect(writesAnAxis(el)).toBe(false);
  });

  it('a claim cancelled from an onSettle merges the split in the same task', async () => {
    const el = element();
    const claims = claimsOf(el);
    const hover = claims.hold(
      HOVER,
      readKeyframes([{ y: 10 }]),
      planFor([{ y: 10 }], 'state'),
    );
    const press = claims.hold(
      { level: CLAIM_LEVELS.press, name: 'press' },
      readKeyframes([{ x: 8 }]),
      planFor([{ x: 8 }], 'state'),
      { onSettle: () => hover.handle.cancel() },
    );
    // Both run on the two axes while the press runs: the property is split.
    expect(writesAnAxis(el)).toBe(true);
    expect(await press.handle.finished).toBe('finished');
    // The hover is cancelled by the notification of the press's outcome: the property merges in the call that settled it, so
    // nothing writes an axis, the press is the only claim, and the hover's axis is at rest.
    expect(writesAnAxis(el)).toBe(false);
    expect(
      claims
        .claims()
        .filter((view) => view.top)
        .map((view) => view.channel),
    ).toEqual(['x']);
    expect(translatePx(el)[0]).toBeCloseTo(8, 3);
    expect(translatePx(el)[1]).toBeCloseTo(0, 3);
    press.release();
    expect(await until(() => el.getAnimations().length === 0, 600)).toBe(true);
  });
});

describe('the bridge keeps its ticker while its element is connected (spec §4.2)', () => {
  it('a split element removed while an axis runs makes no ticker after two frames', async () => {
    const el = element();
    const claims = claimsOf(el);
    const hover = claims.hold(
      HOVER,
      readKeyframes([{ y: 10 }]),
      planFor([{ y: 10 }], 'state'),
    );
    // An event on x that repeats a million times: it runs for as long as the test needs.
    const slide = readKeyframes([{ x: 0 }, { x: 100 }]);
    const endless = claims.play(
      EVENT,
      slide,
      planTiming(slide, { contract: 'event', scale: 1, iterations: 1e6 }),
      'release',
    );
    expect(writesAnAxis(el)).toBe(true);
    expect(await tickersMadeDuring(() => frames(2))).toBeGreaterThan(0);
    el.remove();
    // A ticker made before the removal finishes once more; no ticker is made after it.
    await frames(2);
    expect(await tickersMadeDuring(() => frames(2))).toBe(0);
    endless.handle.cancel();
    hover.release();
  });
});

describe('a split that fails leaves the property as it was (spec §4.2)', () => {
  /** Makes the element's animate throw from its `from`-th call on: the returned function gives the method back. */
  function failingFrom(el: HTMLElement, from: number): () => void {
    const animate = el.animate.bind(el);
    let calls = 0;
    el.animate = ((...args: Parameters<Element['animate']>) => {
      calls += 1;
      if (calls >= from) throw new TypeError(`animate fails from call ${from}`);
      return animate(...args);
    }) as Element['animate'];
    return () => {
      Reflect.deleteProperty(el, 'animate');
    };
  }

  /** Makes the element's animate throw on each call that `fails` names, and returns the function that gives the method back. */
  function failingWhen(
    el: HTMLElement,
    fails: (
      keyframes: Keyframe[],
      options?: KeyframeAnimationOptions,
    ) => boolean,
  ): () => void {
    const animate = el.animate.bind(el);
    el.animate = ((
      keyframes: Keyframe[],
      options?: KeyframeAnimationOptions,
    ) => {
      if (fails(keyframes, options))
        throw new TypeError('animate fails on this call');
      return animate(keyframes, options);
    }) as Element['animate'];
    return () => {
      Reflect.deleteProperty(el, 'animate');
    };
  }

  // The animations a split makes before a press is recorded: the two holds at rest, the carried visible of the hover on y, and the bridge.
  for (const from of [1, 2, 3, 4]) {
    it(`an animate that throws from its call ${from} of a split undoes it: the property is whole, the claim that asked is not recorded, and the others go on`, async () => {
      const el = element();
      const claims = claimsOf(el);
      const hover = claims.hold(
        HOVER,
        readKeyframes([{ y: 10 }]),
        planFor([{ y: 10 }], 'state'),
      );
      expect(await hover.handle.finished).toBe('finished');
      const before = translatePx(el);
      const restore = failingFrom(el, from);
      let thrown: unknown;
      try {
        claims.hold(
          { level: CLAIM_LEVELS.press, name: 'press' },
          readKeyframes([{ x: 8 }]),
          planFor([{ x: 8 }], 'state'),
        );
      } catch (error) {
        thrown = error;
      } finally {
        restore();
      }
      // Checked in the task of the call: the failure is thrown, nothing writes an axis, the press is not recorded, so the hover is the only
      // claim on top, the element has the one animation of the property it had, and it shows what it showed.
      expect(thrown).toBeInstanceOf(TypeError);
      expect(writesAnAxis(el)).toBe(false);
      expect(el.getAnimations()).toHaveLength(1);
      expect(
        claims
          .claims()
          .filter((view) => view.top)
          .map((view) => view.channel),
      ).toEqual(['y']);
      expect(translatePx(el)[0]).toBeCloseTo(before[0], 3);
      expect(translatePx(el)[1]).toBeCloseTo(before[1], 3);
      // The claims go on: two frames later the element still shows what it showed, and a press started again splits the property.
      await frames(2);
      expect(translatePx(el)[0]).toBeCloseTo(before[0], 3);
      expect(translatePx(el)[1]).toBeCloseTo(before[1], 3);
      const press = claims.hold(
        { level: CLAIM_LEVELS.press, name: 'press' },
        readKeyframes([{ x: 8 }]),
        planFor([{ x: 8 }], 'state'),
      );
      expect(writesAnAxis(el)).toBe(true);
      expect(await press.handle.finished).toBe('finished');
      expect(translatePx(el)[0]).toBeCloseTo(8, 3);
      expect(translatePx(el)[1]).toBeCloseTo(10, 3);
      const pressBack = press.release();
      const hoverBack = hover.release();
      expect(await pressBack.finished).toBe('finished');
      expect(await hoverBack.finished).toBe('finished');
      expect(el.getAnimations()).toHaveLength(0);
    });
  }

  it('a merge that fails discards the driver animations it renewed: nothing runs that did not run before it (spec §4.1)', async () => {
    const el = element();
    const claims = claimsOf(el);
    // A driver on y, under a press on y. A hover on x splits the property; the return of x ends in the merge, which holds y for
    // the press, and that hold is the animate that fails.
    const driver = claims.drive(SCROLL, [{ y: 0 }, { y: 100 }], null);
    driver.seek(0.5);
    const press = claims.hold(
      { level: CLAIM_LEVELS.press, name: 'press' },
      readKeyframes([{ y: 20 }]),
      planFor([{ y: 20 }], 'state'),
    );
    expect(await press.handle.finished).toBe('finished');
    const hover = claims.hold(
      HOVER,
      readKeyframes([{ x: 8 }]),
      planFor([{ x: 8 }], 'state'),
    );
    expect(await hover.handle.finished).toBe('finished');
    expect(writesAnAxis(el)).toBe(true);
    hover.release();
    const before = new Set(el.getAnimations());
    // A hold is zero-duration, and writes its value as two identical keyframes (player.ts, holdKeyframe).
    const restore = failingWhen(
      el,
      (keyframes, options) =>
        options?.duration === 0 &&
        keyframes.some((keyframe) => 'translate' in keyframe),
    );
    let thrown: unknown;
    try {
      claims.settle(['x']);
    } catch (error) {
      thrown = error;
    } finally {
      restore();
    }
    expect(thrown).toBeInstanceOf(TypeError);
    expect(el.getAnimations().every((animation) => before.has(animation))).toBe(
      true,
    );
    driver.stop();
    press.release();
  });
});

describe('a scale that names no number (spec §4.2)', () => {
  it('a claim whose scale is a calc() declines the split: the property stays whole and the covered axis waits', async () => {
    const el = element();
    const claims = claimsOf(el);
    const hover = claims.hold(
      HOVER,
      readKeyframes([{ scaleY: 0.9 }]),
      planFor([{ scaleY: 0.9 }], 'state'),
    );
    const press = claims.hold(
      { level: CLAIM_LEVELS.press, name: 'press' },
      readKeyframes([{ scaleX: 'calc(1.1)' }]),
      planFor([{ scaleX: 'calc(1.1)' }], 'state'),
    );
    expect(await press.handle.finished).toBe('finished');
    // The press shows its scaleX on the whole property, and the hover on scaleY waits: nothing writes an axis.
    expect(writesAnAxis(el)).toBe(false);
    expect(scalePair(el)[0]).toBeCloseTo(1.1, 3);
    expect(scalePair(el)[1]).toBeCloseTo(1, 3);
    // The press's return brings scaleX back to rest. It is read once that return has ended: when scaleY reaches its value, the
    // return can still be within a thousandth of 1.
    expect(await press.release().finished).toBe('finished');
    expect(await until(() => near(scalePair(el)[1], 0.9), 300)).toBe(true);
    expect(scalePair(el)[0]).toBeCloseTo(1, 3);
    hover.release();
    expect(await until(() => el.getAnimations().length === 0, 600)).toBe(true);
  });
});

/** The one animation of an axis that plays its timing: the holds at rest of the axes have none. */
function playOf(element: Element, name: string): Animation {
  const found = element
    .getAnimations()
    .filter(
      (animation) =>
        animation.effect instanceof KeyframeEffect &&
        animation.effect.getKeyframes().some((frame) => name in frame) &&
        Number(animation.effect.getTiming().duration) > 0,
    );
  if (found.length !== 1)
    throw new Error(
      `Expected one playing animation of ${name}, found ${found.length}`,
    );
  return found[0];
}

/** Whether a keyframe is one of a bridge: it writes `translate` through `var()`, which reads the two axes back. */
function isBridgeFrame(frame: Keyframe | ComputedKeyframe): boolean {
  return (
    typeof frame.translate === 'string' && frame.translate.includes('var(')
  );
}

/** The animations of the bridges of an element: the holds that read the two axes of `translate` back through `var()`. */
function bridgeAnimationsOf(element: Element): Animation[] {
  return element
    .getAnimations()
    .filter(
      (animation) =>
        animation.effect instanceof KeyframeEffect &&
        animation.effect.getKeyframes().some(isBridgeFrame),
    );
}

/** The number of bridges of an element. */
function bridgesOf(element: Element): number {
  return bridgeAnimationsOf(element).length;
}

/** The number of bridges an element is given while `act` runs: each is counted as it is made. */
async function bridgesMadeDuring(
  element: HTMLElement,
  act: () => Promise<unknown>,
): Promise<number> {
  let made = 0;
  const animate = element.animate.bind(element);
  element.animate = ((
    keyframes: Keyframe[],
    options?: KeyframeAnimationOptions,
  ) => {
    if (keyframes.some(isBridgeFrame)) made += 1;
    return animate(keyframes, options);
  }) as Element['animate'];
  try {
    await act();
    return made;
  } finally {
    Reflect.deleteProperty(element, 'animate');
  }
}

/** A curve timing of a duration, with the easing of the oracle below. */
const curveOf = (duration: number) => ({
  duration,
  easing: 'cubic-bezier(0.2, 0, 0, 1)',
});

describe('a play with two timings on its axes (spec §4.1 (b), §3.9)', () => {
  it('A5: one play, x and y on two timings: each axis follows its own oracle, one bridge while it runs, and it is merged at its end', async () => {
    const el = element();
    const claims = claimsOf(el);
    const frames = [{ x: 100, y: 50 }];
    const play = claims.play(
      EVENT,
      frames,
      planTiming(readKeyframes(frames), {
        contract: 'event',
        scale: 1,
        timingBy: { x: curveOf(100), y: curveOf(400) },
      }),
      'release',
    );
    const x = playOf(el, '--udx-motion-axis-x');
    const y = playOf(el, '--udx-motion-axis-y');
    expect(bridgesOf(el)).toBe(1);
    x.pause();
    y.pause();
    // The oracles take their literals from the test: a curve of 100 ms for x, from rest to 100 px, and one of 400 ms for y, to 50 px.
    const onX = curveOracle(
      { duration: 100, points: [0.2, 0, 0, 1] },
      { from: 0, to: 100 },
    );
    const onY = curveOracle(
      { duration: 400, points: [0.2, 0, 0, 1] },
      { from: 0, to: 50 },
    );
    for (const ms of [0, 25, 50, 75, 100]) {
      x.currentTime = ms;
      expect(Math.abs(pxOf(el, '--udx-motion-axis-x') - onX(ms))).toBeLessThan(
        0.5,
      );
    }
    for (const ms of [0, 100, 200, 300, 400]) {
      y.currentTime = ms;
      expect(Math.abs(pxOf(el, '--udx-motion-axis-y') - onY(ms))).toBeLessThan(
        0.5,
      );
    }
    play.handle.play();
    expect(await play.handle.finished).toBe('finished');
    expect(bridgesOf(el)).toBe(0);
    expect(writesAnAxis(el)).toBe(false);
    expect(el.getAnimations()).toHaveLength(0);
  });
});

/** The px value of a custom property of an element, as it computes now. */
function pxOf(element: Element, name: string): number {
  return Number.parseFloat(getComputedStyle(element).getPropertyValue(name));
}

/** Counts the animations an element is asked to make while `act` runs, and those of them that write an axis of a split. */
function animatesDuring<T>(
  el: HTMLElement,
  act: () => T,
): { result: T; calls: number; axes: number } {
  let calls = 0;
  let axes = 0;
  const animate = el.animate.bind(el);
  el.animate = ((keyframes: Keyframe[], options?: KeyframeAnimationOptions) => {
    calls += 1;
    if (
      keyframes.some((frame) =>
        Object.values(AXIS_PROPERTIES).some((axis) => axis.name in frame),
      )
    )
      axes += 1;
    return animate(keyframes, options);
  }) as Element['animate'];
  try {
    return { result: act(), calls, axes };
  } finally {
    Reflect.deleteProperty(el, 'animate');
  }
}

describe('a claim that animates no axis makes no split (spec §4.1 (b))', () => {
  /** A plan with a timing of its own on each axis: it asks for a split of translate. */
  const twoTimings = (
    frames: readonly StyleKeyframe[],
    contract: 'state' | 'event',
  ) =>
    planTiming(readKeyframes(frames), {
      contract,
      scale: 1,
      timingBy: { x: curveOf(100), y: curveOf(400) },
    });

  it('a hold that asks for two timings, and is covered on both axes, makes no split and no animation', async () => {
    const el = element();
    const claims = claimsOf(el);
    const cover = claims.hold(
      { level: CLAIM_LEVELS.press, name: 'press' },
      readKeyframes([{ x: 8, y: 10 }]),
      planFor([{ x: 8, y: 10 }], 'state'),
    );
    expect(await cover.handle.finished).toBe('finished');
    const frames = [{ x: 20, y: 30 }];
    const made = animatesDuring(el, () =>
      claims.hold(HOVER, readKeyframes(frames), twoTimings(frames, 'state')),
    );
    expect(made.calls).toBe(0);
    expect(writesAnAxis(el)).toBe(false);
    made.result.release();
    cover.release();
  });

  it('a hold whose channels change at once asks for no split, though its plan has two timings', async () => {
    const el = element();
    const claims = claimsOf(el);
    const frames = [{ x: 20, y: 30 }];
    const made = animatesDuring(el, () =>
      claims.hold(HOVER, readKeyframes(frames), twoTimings(frames, 'state'), {
        atOnce: ['x', 'y'],
      }),
    );
    expect(made.axes).toBe(0);
    expect(writesAnAxis(el)).toBe(false);
    expect(translatePx(el)[0]).toBeCloseTo(20, 3);
    expect(translatePx(el)[1]).toBeCloseTo(30, 3);
    made.result.release();
  });

  it('a play that asks for two timings, and is covered on both axes, makes no split and no animation', async () => {
    const el = element();
    const claims = claimsOf(el);
    const cover = claims.hold(
      { level: CLAIM_LEVELS.presence, name: 'presence' },
      readKeyframes([{ x: 8, y: 10 }]),
      planFor([{ x: 8, y: 10 }], 'state'),
    );
    expect(await cover.handle.finished).toBe('finished');
    const frames = [{ x: 20, y: 30 }];
    const made = animatesDuring(el, () =>
      claims.play(EVENT, frames, twoTimings(frames, 'event'), 'release'),
    );
    expect(made.calls).toBe(0);
    expect(writesAnAxis(el)).toBe(false);
    made.result.handle.cancel();
    cover.release();
  });
});

describe('a repeating play that runs as a pair beside a hover (spec §4.1 (c), ruling 17)', () => {
  it('a repeating play that interrupted merges when the other claim leaves: x keeps its value across the merge, and ends where its end frame says', async () => {
    const el = element();
    const claims = claimsOf(el);
    // A press shows x first, so the play starts over a shown x and runs as a pair: its first pass apart from the other passes.
    const press = claims.hold(
      { level: CLAIM_LEVELS.press, name: 'press' },
      [{ x: 50 }],
      planFor([{ x: 50 }], 'state'),
    );
    expect(await press.handle.finished).toBe('finished');
    const frames = [{ x: 0 }, { x: 100 }];
    const play = claims.play(
      EVENT,
      frames,
      planTiming(readKeyframes(frames), {
        contract: 'event',
        scale: 1,
        iterations: 4,
        alternate: true,
        timing: { duration: 600, easing: 'linear' },
      }),
      'keep',
    );
    const hover = claims.hold(
      HOVER,
      [{ y: 30 }],
      planFor([{ y: 30 }], 'state'),
    );
    expect(writesAnAxis(el)).toBe(true);
    // The hover is released in the second pass of the play.
    expect(await until(() => play.handle.currentTime > 700, 200)).toBe(true);
    const back = hover.release();
    // The play is paused while the return of y runs, so that x holds its value across the merge. The pause is applied at a frame:
    // `before` is read in the frame callback after the animations are ready, not while the pause is pending. Not in the `ready` of the
    // pause itself: Firefox can resolve it before the ticker of its frame has made the bridge again, and a read there then sees the
    // bridge of the last refresh. The bridge is current in the task of a registry call and in the page's frame callbacks (spec §4.2).
    play.handle.pause();
    await Promise.all(el.getAnimations().map((animation) => animation.ready));
    await nextFrame();
    const before = translatePx(el)[0];
    expect(await back.finished).toBe('finished');
    expect(writesAnAxis(el)).toBe(false);
    expect(Math.abs(translatePx(el)[0] - before)).toBeLessThan(0.5);
    play.handle.play();
    expect(await play.handle.finished).toBe('finished');
    // Four alternating passes end on their first keyframe, which is kept: the press above it still holds x until it is released.
    await press.release().finished;
    expect(translatePx(el)[0]).toBeCloseTo(0, 3);
  });

  it('a repeating play that runs as a pair merges while it runs: x moves on without a jump, and ends where its end frame says', async () => {
    const el = element();
    const twin = element();
    const frames = [{ x: 0 }, { x: 100 }];
    const timing = () =>
      planTiming(readKeyframes(frames), {
        contract: 'event',
        scale: 1,
        iterations: 4,
        alternate: true,
        timing: { duration: 600, easing: 'linear' },
      });
    // The reference is the same press and the same play on a twin, without the hover: both are made in one task, so they run on one clock.
    const pressOf = (target: HTMLElement) =>
      claimsOf(target).hold(
        { level: CLAIM_LEVELS.press, name: 'press' },
        [{ x: 50 }],
        planFor([{ x: 50 }], 'state'),
      );
    const press = pressOf(el);
    const twinPress = pressOf(twin);
    expect(await press.handle.finished).toBe('finished');
    expect(await twinPress.handle.finished).toBe('finished');
    const play = claimsOf(el).play(EVENT, frames, timing(), 'keep');
    const twinPlay = claimsOf(twin).play(EVENT, frames, timing(), 'keep');
    const hover = claimsOf(el).hold(
      HOVER,
      [{ y: 30 }],
      planFor([{ y: 30 }], 'state'),
    );
    expect(writesAnAxis(el)).toBe(true);
    expect(await until(() => play.handle.currentTime > 700, 200)).toBe(true);
    // The hover is released in the second pass, and nothing pauses: the return of y ends, and the pair merges, while x runs.
    const back = hover.release();
    const { samples, reference } = await twinTrace(
      el,
      twin,
      (target, t) => translateAt(target, 0, t),
      () => back.finished,
      () => true,
    );
    expect(writesAnAxis(el)).toBe(false);
    expectNoJump(
      samplesOf(samples, (value) => value),
      'px',
      samplesOf(reference, (value) => value),
    );
    expect(await play.handle.finished).toBe('finished');
    expect(await twinPlay.handle.finished).toBe('finished');
    await press.release().finished;
    await twinPress.release().finished;
    expect(translatePx(el)[0]).toBeCloseTo(0, 3);
  });
});

describe('a window that refuses the registration (spec §4.1, §4.2; A10)', () => {
  it('A10: with CSS.registerProperty replaced by a function that throws, nothing splits: the higher claim holds the property, and the window reports it once', async () => {
    const frame = document.createElement('iframe');
    document.body.append(frame);
    const view = frame.contentWindow as Window & typeof globalThis;
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      (view.CSS as unknown as { registerProperty: unknown }).registerProperty =
        () => {
          throw new TypeError('registerProperty is refused in this window');
        };
      const first = view.document.createElement('article');
      view.document.body.append(first);
      const claims = claimsOf(first);
      const hover = claims.hold(
        HOVER,
        [{ y: 10 }],
        planFor([{ y: 10 }], 'state'),
      );
      expect(await hover.handle.finished).toBe('finished');
      const press = claims.hold(
        { level: CLAIM_LEVELS.press, name: 'press' },
        [{ x: 8 }],
        planFor([{ x: 8 }], 'state'),
      );
      expect(await press.handle.finished).toBe('finished');
      // The press is the higher claim: it holds the property whole, and the hover under it is covered.
      expect(writesAnAxis(first)).toBe(false);
      const [x, y] = view
        .getComputedStyle(first)
        .translate.split(' ')
        .map((value) => Number.parseFloat(value));
      expect(x).toBeCloseTo(8, 3);
      expect(y).toBeCloseTo(10, 3);
      expect(warn).toHaveBeenCalledTimes(1);
      // The second element of the window is not split either, and the window reports nothing more.
      const second = view.document.createElement('article');
      view.document.body.append(second);
      const again = claimsOf(second).hold(
        HOVER,
        [{ y: 10 }],
        planFor([{ y: 10 }], 'state'),
      );
      expect(await again.handle.finished).toBe('finished');
      expect(writesAnAxis(second)).toBe(false);
      expect(warn).toHaveBeenCalledTimes(1);
      press.release();
      hover.release();
      again.release();
    } finally {
      warn.mockRestore();
      frame.remove();
    }
  });
});

describe('the bridge is made again when it must be, and left alone otherwise (spec §4.2, ruling 17)', () => {
  /** Whether no animation of the element runs: its axes have come to rest, and the frame after that is the last to make a bridge. */
  const allEnded = (el: Element): boolean =>
    el.getAnimations().every((animation) => animation.playState !== 'running');
  const OTHER: ClaimSource = { level: CLAIM_LEVELS.state, name: 'other' };

  it('a bridge is made again while an axis moves, and is left alone once the axes rest', async () => {
    const el = element();
    const claims = claimsOf(el);
    const press = claims.hold(
      { level: CLAIM_LEVELS.press, name: 'press' },
      [{ x: 8 }],
      planFor([{ x: 8 }], 'state'),
    );
    const hover = claims.hold(
      HOVER,
      [{ y: 10 }],
      planFor([{ y: 10 }], 'state'),
    );
    expect(await until(() => allEnded(el), 300)).toBe(true);
    await frames(3);
    const [before] = bridgeAnimationsOf(el);
    // An event on x, above the press, moves x to 16 while the hover holds y: the bridge is made again while x moves.
    const moving = bridgesMadeDuring(el, async () => {
      await claims.play(
        EVENT,
        [{ x: 16 }],
        planFor([{ x: 16 }], 'event'),
        'release',
      ).handle.finished;
    });
    expect(await moving).toBeGreaterThan(0);
    // The frame after the last move makes the bridge of the new rest: over ten frames at rest, none is made.
    await frames(3);
    expect(translatePx(el)[0]).toBeCloseTo(8, 3);
    expect(translatePx(el)[1]).toBeCloseTo(10, 3);
    const [rest] = bridgeAnimationsOf(el);
    expect(rest).not.toBe(before);
    expect(bridgeAnimationsOf(el)).toHaveLength(1);
    expect(await bridgesMadeDuring(el, () => frames(10))).toBe(0);
    expect(bridgeAnimationsOf(el)[0]).toBe(rest);
    expect(tickers.running()).toHaveLength(0);
    press.release();
    hover.release();
  });

  it('a bridge is left alone while its axes do not change: none is made over ten frames at rest', async () => {
    const el = element();
    const claims = claimsOf(el);
    const press = claims.hold(
      { level: CLAIM_LEVELS.press, name: 'press' },
      [{ x: 8 }],
      planFor([{ x: 8 }], 'state'),
    );
    const hover = claims.hold(
      HOVER,
      [{ y: 10 }],
      planFor([{ y: 10 }], 'state'),
    );
    expect(await until(() => allEnded(el), 300)).toBe(true);
    await frames(3);
    expect(bridgeAnimationsOf(el)).toHaveLength(1);
    const [rest] = bridgeAnimationsOf(el);
    expect(await bridgesMadeDuring(el, () => frames(10))).toBe(0);
    expect(bridgeAnimationsOf(el)[0]).toBe(rest);
    expect(tickers.running()).toHaveLength(0);
    press.release();
    hover.release();
    expect(await until(() => el.getAnimations().length === 0, 600)).toBe(true);
  });

  it('a bridge cancelled from outside is made again by the next operation: the axes show again in its task', async () => {
    const el = element();
    const claims = claimsOf(el);
    const press = claims.hold(
      { level: CLAIM_LEVELS.press, name: 'press' },
      [{ x: 8 }],
      planFor([{ x: 8 }], 'state'),
    );
    const hover = claims.hold(
      HOVER,
      [{ y: 10 }],
      planFor([{ y: 10 }], 'state'),
    );
    expect(await until(() => allEnded(el), 300)).toBe(true);
    // One frame after the last move, the bridge of the rest is made: the axes show.
    await frames(3);
    expect(translatePx(el)[0]).toBeCloseTo(8, 3);
    expect(translatePx(el)[1]).toBeCloseTo(10, 3);
    // The page cancels the bridge: the registry hears of it in the next frame, and until an operation translate shows none of the axes.
    for (const bridge of bridgeAnimationsOf(el)) bridge.cancel();
    await nextFrame();
    expect(translatePx(el)[0]).toBeCloseTo(0, 3);
    // An operation on another property makes the bridge again in its task: translate shows the axes.
    const other = claims.hold(
      OTHER,
      [{ opacity: 0.5 }],
      planFor([{ opacity: 0.5 }], 'state'),
    );
    expect(translatePx(el)[0]).toBeCloseTo(8, 3);
    expect(translatePx(el)[1]).toBeCloseTo(10, 3);
    other.release();
    press.release();
    hover.release();
  });
  it('a hold swapped in for a finished axis transition at the same value stays under the bridge, before any frame', async () => {
    const el = element();
    const claims = claimsOf(el);
    const hover = claims.hold(
      HOVER,
      [{ y: 10 }],
      planFor([{ y: 10 }], 'state'),
    );
    expect(await until(() => allEnded(el), 300)).toBe(true);
    // From here on, everything runs in one task and its microtasks: no frame, so no ticker, takes part, whatever the phase of the frame.
    const press = claims.hold(
      { level: CLAIM_LEVELS.press, name: 'press' },
      [{ x: 8 }],
      planFor([{ x: 8 }], 'state'),
    );
    const transition = el
      .getAnimations()
      .find(
        (animation) =>
          animation.playState === 'running' &&
          animation.effect instanceof KeyframeEffect &&
          animation.effect
            .getKeyframes()
            .some((frame) => AXIS_PROPERTIES.x.name in frame),
      );
    expect(transition).toBeDefined();
    if (transition === undefined) return;
    // The transition of x is past its end, as at the first frame after it: its fill shows its last keyframe, 8px exactly, in every
    // engine and with either tween (at its end time exactly, WebKit can compute a sampled spring a few thousandths of a pixel off).
    transition.currentTime =
      Number(transition.effect?.getComputedTiming().endTime) + 1;
    // An operation makes the bridge on the axes as they show now, x at its end, as the ticker of that frame would.
    const other = claims.hold(
      OTHER,
      [{ opacity: 0.5 }],
      planFor([{ opacity: 0.5 }], 'state'),
    );
    // The end of the transition swaps it for the hold of x, in a microtask, with no change of value.
    for (let turn = 0; turn < 50 && transition.playState !== 'idle'; turn++)
      await Promise.resolve();
    expect(transition.playState).toBe('idle');
    // The structural invariant (spec §4.2): the bridge is above every animation of an axis.
    const animations = el.getAnimations();
    const [bridge] = bridgeAnimationsOf(el);
    expect(bridge).toBeDefined();
    const axisAnimations = animations.filter(
      (animation) =>
        animation !== bridge &&
        animation.effect instanceof KeyframeEffect &&
        animation.effect
          .getKeyframes()
          .some((frame) =>
            Object.values(AXIS_PROPERTIES).some((axis) => axis.name in frame),
          ),
    );
    expect(axisAnimations.length).toBeGreaterThan(0);
    expect(
      axisAnimations.every(
        (animation) =>
          animations.indexOf(animation) < animations.indexOf(bridge),
      ),
    ).toBe(true);
    // What it shows: WebKit computes the bridge from the axes under it only, so a hold above it would compute translate at x's rest.
    expect(translatePx(el)[0]).toBeCloseTo(8, 3);
    expect(translatePx(el)[1]).toBeCloseTo(10, 3);
    other.release();
    press.release();
    hover.release();
  });
});

describe('an author transition of translate under a split (spec §4.6; A11)', () => {
  const tailwind =
    'color 150ms cubic-bezier(0.4, 0, 0.2, 1), background-color 150ms cubic-bezier(0.4, 0, 0.2, 1), transform 150ms cubic-bezier(0.4, 0, 0.2, 1), translate 150ms cubic-bezier(0.4, 0, 0.2, 1), scale 150ms cubic-bezier(0.4, 0, 0.2, 1), rotate 150ms cubic-bezier(0.4, 0, 0.2, 1)';
  const transitions: [string, string][] = [
    ['translate 200ms', 'translate 200ms'],
    ['all 200ms', 'all 200ms'],
    ["Tailwind's transition", tailwind],
  ];
  for (const [name, transition] of transitions) {
    it(`A11: under ${name}, a split starts no CSS transition, and each axis shows its claim`, async () => {
      const el = element();
      el.style.transition = transition;
      const runs: string[] = [];
      el.addEventListener('transitionrun', (event) =>
        runs.push(event.propertyName),
      );
      const claims = claimsOf(el);
      const hover = claims.hold(
        HOVER,
        [{ y: 10 }],
        planFor([{ y: 10 }], 'state'),
      );
      const press = claims.hold(
        { level: CLAIM_LEVELS.press, name: 'press' },
        [{ x: 8 }],
        planFor([{ x: 8 }], 'state'),
      );
      expect(writesAnAxis(el)).toBe(true);
      await frames(30);
      expect(translatePx(el)[0]).toBeCloseTo(8, 3);
      expect(translatePx(el)[1]).toBeCloseTo(10, 3);
      expect(
        el
          .getAnimations()
          .filter((animation) => animation instanceof CSSTransition),
      ).toHaveLength(0);
      press.release();
      hover.release();
      expect(await until(() => el.getAnimations().length === 0, 600)).toBe(
        true,
      );
      expect(runs).toEqual([]);
    });
  }
});

describe('a state tween keeps its velocity across a split and a merge (spec §4.4)', () => {
  /** A state of the page, which ranks below the hover: a state that starts on x does not cover the hover on y. */
  const STATE: ClaimSource = { level: CLAIM_LEVELS.state, name: 'state' };
  const PRESS: ClaimSource = { level: CLAIM_LEVELS.press, name: 'press' };

  /** The y of two elements at each animation frame, the second being the reference, until `done` resolves. */
  async function traceY(
    el: HTMLElement,
    twin: HTMLElement,
    done: Promise<unknown>,
    cap = 400,
  ): Promise<{ samples: Sample[]; reference: Sample[] }> {
    let settled = false;
    void done.then(() => {
      settled = true;
    });
    const samples: Sample[] = [];
    const reference: Sample[] = [];
    for (let frame = 0; frame < cap && !settled; frame++) {
      const t = await nextFrame();
      samples.push({ t, value: translateAt(el, 1, t) });
      reference.push({ t, value: translateAt(twin, 1, t) });
    }
    return { samples, reference };
  }

  it('A6: a hover left at 40 % of its transition, beside an entry on x, returns with its velocity: y follows a twin hover played alone', async () => {
    await loadStates();
    const el = element();
    const twin = element();
    attached(attach(el, { presence: 'sp-slide' }));
    const held = hoverOn(el);
    const twinHeld = hoverOn(twin);
    expect(bridgesOf(el)).toBe(1);
    // Both hovers are left at 40 % of the twin's transition, in one task.
    expect(await until(() => translatePx(twin)[1] <= -1.6)).toBe(true);
    held.release();
    const twinBack = twinHeld.release();
    const { samples, reference } = await traceY(el, twin, twinBack.finished);
    expectNoJump(samples, 'px', reference);
  });

  it('the velocity of a hover on y is kept when a state on x starts at 40 % of it: the property splits in that task', async () => {
    await loadStates();
    const el = element();
    const twin = element();
    hoverOn(el, -40);
    const twinHeld = hoverOn(twin, -40);
    // The state on x starts when the hover is at 40 % of its target: the hover is not covered, and the property splits.
    expect(await until(() => translatePx(twin)[1] <= -16)).toBe(true);
    const frames: StyleKeyframe[] = [{ x: 40 }];
    claimsOf(el).hold(STATE, readKeyframes(frames), planFor(frames, 'state'));
    expect(bridgesOf(el)).toBe(1);
    const { samples, reference } = await traceY(
      el,
      twin,
      twinHeld.handle.finished,
    );
    expectNoJump(samples, 'px', reference);
  });

  it('and the velocity is kept across the merge: the state on x leaves while the hover is under way', async () => {
    await loadStates();
    const el = element();
    const twin = element();
    hoverOn(el, -40);
    const twinHeld = hoverOn(twin, -40);
    expect(await until(() => translatePx(twin)[1] <= -16)).toBe(true);
    const frames: StyleKeyframe[] = [{ x: 40 }];
    const state = claimsOf(el).hold(
      STATE,
      readKeyframes(frames),
      planFor(frames, 'state'),
    );
    expect(bridgesOf(el)).toBe(1);
    const samples: Sample[] = [];
    const reference: Sample[] = [];
    for (let frame = 0; frame < 40; frame++) {
      // The state leaves a frame after it starts, while the hover is still moving fast: the property merges in that task.
      if (frame === 1) state.handle.cancel();
      const t = await nextFrame();
      samples.push({ t, value: translateAt(el, 1, t) });
      reference.push({ t, value: translateAt(twin, 1, t) });
    }
    expectNoJump(samples, 'px', reference);
    expect(await twinHeld.handle.finished).toBe('finished');
  });

  /**
   * Checks that, in the task of a split, y is where the twin is. WebKit samples a running whole translate at the live time, not at the
   * frame's (as Chromium and Firefox do): the split reads the y it carries once, in its task, and the twin, read again later in the
   * task, has moved on. So y lies between the twin read before the split and the twin read after it; elsewhere the two reads are one.
   * @param el - The element that split.
   * @param twin - The twin, whose hover runs whole.
   * @param before - The y of the twin, read in the task before the split.
   */
  function expectYOfTwin(el: HTMLElement, twin: HTMLElement, before: number) {
    const y = translatePx(el)[1];
    const after = translatePx(twin)[1];
    expect(y).toBeGreaterThanOrEqual(Math.min(before, after) - 1e-3);
    expect(y).toBeLessThanOrEqual(Math.max(before, after) + 1e-3);
  }

  it('the velocity of a hover on y is kept when an event on x starts at 40 % of it', async () => {
    await loadStates();
    const el = element();
    const twin = element();
    const held = hoverOn(el, -40);
    const twinHeld = hoverOn(twin, -40);
    expect(await until(() => translatePx(twin)[1] <= -16)).toBe(true);
    const frames: StyleKeyframe[] = [{ x: 20 }, { x: 0 }];
    const before = translatePx(twin)[1];
    claimsOf(el).play(EVENT, frames, planFor(frames, 'event'), 'release');
    // In the task of the play: the split is in place, the event starts on x from its first keyframe, and y is where the twin is.
    expect(bridgesOf(el)).toBe(1);
    expect(translatePx(el)[0]).toBeCloseTo(20, 3);
    expectYOfTwin(el, twin, before);
    const { samples, reference } = await traceY(
      el,
      twin,
      twinHeld.handle.finished,
    );
    expectNoJump(samples, 'px', reference);
    expect(await held.handle.finished).toBe('finished');
  });

  it('and when a press on x changes at once', async () => {
    await loadStates();
    const el = element();
    const twin = element();
    const held = hoverOn(el, -40);
    const twinHeld = hoverOn(twin, -40);
    expect(await until(() => translatePx(twin)[1] <= -16)).toBe(true);
    const frames: StyleKeyframe[] = [{ x: 8 }];
    const before = translatePx(twin)[1];
    claimsOf(el).hold(PRESS, readKeyframes(frames), planFor(frames, 'state'), {
      atOnce: ['x'],
    });
    // x changes at once in the task of the hold, and y goes on with the velocity of the hover.
    expect(bridgesOf(el)).toBe(1);
    expect(translatePx(el)[0]).toBeCloseTo(8, 3);
    expectYOfTwin(el, twin, before);
    const { samples, reference } = await traceY(
      el,
      twin,
      twinHeld.handle.finished,
    );
    expectNoJump(samples, 'px', reference);
    expect(await held.handle.finished).toBe('finished');
  });

  it('an event that plays backwards goes on backwards across a split and a merge', async () => {
    await loadStates();
    const el = element();
    const frames: StyleKeyframe[] = [{ x: 20 }, { x: 0 }];
    const event = claimsOf(el).play(
      EVENT,
      frames,
      {
        groups: [
          {
            channels: new Set(['x']),
            timing: { duration: 1000, easing: 'linear' },
          },
        ],
        delay: 0,
        scale: 1,
      },
      'keep',
    );
    event.handle.pause();
    event.handle.seek(400);
    event.handle.reverse();
    expect(translatePx(el)[0]).toBeCloseTo(12, 0);

    const hover = claimsOf(el).hold(
      HOVER,
      [{ y: 10 }],
      planFor([{ y: 10 }], 'state'),
      { atOnce: ['y'] },
    );
    expect(bridgesOf(el)).toBe(1);
    expect(translatePx(el)[0]).toBeCloseTo(12, 0);
    expect(translatePx(el)[1]).toBeCloseTo(10, 0);
    event.handle.seek(200);
    expect(translatePx(el)[0]).toBeCloseTo(16, 0);

    hover.release({ atOnce: ['y'] });
    expect(translatePx(el)[0]).toBeCloseTo(16, 0);
    event.handle.seek(0);
    event.handle.play();
    expect(await event.handle.finished).toBe('finished');
    expect(translatePx(el)[0]).toBeCloseTo(20, 0);
    expect(el.getAnimations()).toHaveLength(1);
  });

  it('an event on x beside a hover held on y starts from its first keyframe', async () => {
    await loadStates();
    const el = element();
    const held = hoverOn(el, 10);
    expect(await held.handle.finished).toBe('finished');
    const frames: StyleKeyframe[] = [{ x: 20 }, { x: 0 }];
    const event = claimsOf(el).play(
      EVENT,
      frames,
      planFor(frames, 'event'),
      'release',
    );
    // In the task of the play, x starts from its first keyframe, since its axis is idle, and the hover on y is not covered.
    expect(translatePx(el)[0]).toBeCloseTo(20, 3);
    let ended = false;
    void event.handle.finished.then(() => {
      ended = true;
    });
    const ys: Sample[] = [];
    for (let frame = 0; frame < 400 && !ended; frame++) {
      const t = await nextFrame();
      ys.push({ t, value: translatePx(el)[1] });
    }
    expect(ys.length).toBeGreaterThan(0);
    expect(ys.every((sample) => near(sample.value, 10))).toBe(true);
    expect(await held.release().finished).toBe('finished');
    expect(el.getAnimations()).toHaveLength(0);
  });
});
