import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';
import { userEvent } from 'vitest/browser';
import { attach, getBinding, type Attachment } from './attach.js';
import { AXIS_PROPERTIES } from './channel-split.js';
import { CLAIM_LEVELS, claimsOf, type ClaimSource } from './claims.js';
import { defineMotion } from './define-motion.js';
import './engine-entry.js';
import { readKeyframes, type StyleKeyframe } from './keyframes.js';
import { planTiming } from './timing-plan.js';
import { expectNoJump, jumpStats, type Sample } from './test-utils/no-jump.js';

// Two claims on the two axes of one property run side by side (spec §4.1, §4.2): a split. The cases are those of spec §7.2
// (A1 to A4), and what a split must keep: a sought axis read in its task, no frame callback left behind.

defineMotion('sp-slide', { keyframes: [{ x: 40 }, { x: 0 }] });
defineMotion('sp-up', { keyframes: { y: -4 } });
defineMotion('sp-wide', { keyframes: { scaleX: 1.1 } });
defineMotion('sp-narrow', { keyframes: { scaleY: 0.9 } });

const HOVER: ClaimSource = { level: CLAIM_LEVELS.hover, name: 'hover' };
const EVENT: ClaimSource = { level: CLAIM_LEVELS.event, name: 'event' };
const SCROLL: ClaimSource = { level: CLAIM_LEVELS.driver, name: 'scroll' };

// A rest of translate that is a percentage on x, as a stylesheet writes it; the element is 200 px wide, so its x rests at -100 px.
const CSS = `
.sp-centred { position: relative; left: 50%; translate: -50% 0px; }
`;

let root: HTMLElement;
let parking: HTMLElement;
let style: HTMLStyleElement;
const made: Attachment[] = [];

beforeAll(() => {
  style = document.createElement('style');
  style.textContent = CSS;
  document.head.append(style);
});

afterAll(() => {
  style.remove();
});

beforeEach(async () => {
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
  read: (target: HTMLElement) => T,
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
    samples.push({ t, value: read(el) });
    reference.push({ t, value: read(twin) });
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
    attached(attach(el, { presence: 'sp-slide', hover: 'sp-up' }));
    attached(attach(twin, { presence: 'sp-slide' }));
    expect(getBinding(el, 'hover')).toBeDefined();

    const { samples, reference } = await twinTrace(
      el,
      twin,
      (target) => translatePx(target),
      async () => {
        await frames(2);
        await userEvent.hover(el, { force: true });
        await frames(12);
        await userEvent.unhover(el);
      },
      () => entryProgress(el) >= 1 && el.getAnimations().length === 0,
    );
    expectNoJump(
      samplesOf(samples, (value) => value[0]),
      'px',
      samplesOf(reference, (value) => value[0]),
    );
    // y moves by the hover and returns, in steps no larger than a few pixels a frame.
    const ys = samples.map((sample) => sample.value[1]);
    expect(Math.min(...ys)).toBeLessThan(-3.5);
    expect(
      jumpStats(samplesOf(samples, (value) => value[1])).maxMove,
    ).toBeLessThan(2);
    expect(ys[ys.length - 1]).toBeCloseTo(0, 1);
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
    const samples: number[] = [];
    const reference: number[] = [];
    for (let frame = 0; frame < 10; frame++) {
      await nextFrame();
      samples.push(translatePx(el)[0]);
      reference.push(translatePx(twin)[0]);
    }
    expectNoJump(
      samples.map((value, t) => ({ t, value })),
      'px',
      reference.map((value, t) => ({ t, value })),
    );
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
    await userEvent.hover(el);
    await until(() => near(scalePair(el)[0], 1.1));
    el.focus();
    await userEvent.keyboard('{Space>}');
    const both = await until(() => near(scalePair(el)[1], 0.9));
    expect(both).toBe(true);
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

  it('no frame callback is left once the split axes are at rest, and none after the merge', async () => {
    const warm = element();
    attached(attach(warm, { hover: 'sp-up' }));
    expect(await bound(warm, 'hover')).toBe(true);
    const el = element();
    attached(attach(el, { presence: 'sp-slide', hover: 'sp-up' }));
    const calls = { count: 0 };
    const original = window.requestAnimationFrame;
    window.requestAnimationFrame = (callback: FrameRequestCallback) => {
      calls.count += 1;
      return realFrame(callback);
    };
    try {
      await userEvent.hover(el, { force: true });
      // The split's bridge asks for frames while the axes move: a frame is requested through the window.
      expect(await until(() => calls.count > 0, 60)).toBe(true);
      expect(await until(() => entryProgress(el) >= 1, 600)).toBe(true);
      await userEvent.unhover(el);
      expect(await until(() => el.getAnimations().length === 0, 600)).toBe(
        true,
      );
      // The test's own frames are not counted: only the registry asks for frames through the window.
      calls.count = 0;
      await frames(10);
      expect(calls.count).toBe(0);
    } finally {
      window.requestAnimationFrame = original;
    }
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

/** Counts the frames the registry asks the window for while `act` runs: the test's own frames are not requested through it. */
async function frameRequestsDuring(act: () => Promise<void>): Promise<number> {
  let requests = 0;
  const original = window.requestAnimationFrame;
  window.requestAnimationFrame = (callback: FrameRequestCallback) => {
    requests += 1;
    return realFrame(callback);
  };
  try {
    await act();
  } finally {
    window.requestAnimationFrame = original;
  }
  return requests;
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
    // Once the plays have ended, no frame is requested in two frames: a split would keep one for its bridge.
    expect(await frameRequestsDuring(() => frames(2))).toBe(0);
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

  it('a property a driver is on does not split', async () => {
    const el = element();
    const claims = claimsOf(el);
    const held = claims.hold(HOVER, [{ y: 10 }], planFor([{ y: 10 }], 'state'));
    expect(await held.handle.finished).toBe('finished');
    const driver = claims.drive(SCROLL, [{ x: 0 }, { x: 100 }], null);
    driver.seek(0.5);
    expect(writesAnAxis(el)).toBe(false);
    expect(await held.release().finished).toBe('finished');
    const [x, y] = translatePx(el);
    expect(x).toBeCloseTo(50, 0);
    expect(y).toBeCloseTo(0, 1);
    driver.stop();
  });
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

describe('the bridge asks for frames while its element is connected (spec §4.2)', () => {
  it('a split element removed while an axis runs asks for no frame after two frames', async () => {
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
    expect(await frameRequestsDuring(() => frames(2))).toBeGreaterThan(0);
    el.remove();
    // A frame requested before the removal runs once more; no frame is asked for after it.
    await frames(2);
    expect(await frameRequestsDuring(() => frames(2))).toBe(0);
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

  for (const from of [2, 3, 4, 5, 6]) {
    it(`an animate that throws from its call ${from} of a split undoes it: the property is whole, and the claims go on`, async () => {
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
      // Checked in the task of the call: the failure is thrown, nothing writes an axis, the press is the only claim on top, the
      // element has the one animation of the property it had, and it shows what it showed.
      expect(thrown).toBeInstanceOf(TypeError);
      expect(writesAnAxis(el)).toBe(false);
      expect(el.getAnimations()).toHaveLength(1);
      expect(
        claims
          .claims()
          .filter((view) => view.top)
          .map((view) => view.channel),
      ).toEqual(['x']);
      expect(translatePx(el)[0]).toBeCloseTo(before[0], 3);
      expect(translatePx(el)[1]).toBeCloseTo(before[1], 3);
      // The claims go on: the press reaches its frame, and a split enters again when the animate works.
      expect(await until(() => translatePx(el)[0] > 7.99, 300)).toBe(true);
      const again = claims.hold(
        HOVER,
        readKeyframes([{ y: 20 }]),
        planFor([{ y: 20 }], 'state'),
      );
      expect(writesAnAxis(el)).toBe(true);
      expect(await again.handle.finished).toBe('finished');
      expect(translatePx(el)[0]).toBeCloseTo(8, 3);
      expect(translatePx(el)[1]).toBeCloseTo(20, 3);
      again.release();
      hover.release();
    });
  }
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
    press.release();
    expect(await until(() => near(scalePair(el)[1], 0.9), 300)).toBe(true);
    expect(scalePair(el)[0]).toBeCloseTo(1, 3);
    hover.release();
    expect(await until(() => el.getAnimations().length === 0, 600)).toBe(true);
  });
});
