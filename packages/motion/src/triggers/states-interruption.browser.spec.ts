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
import { attach, getBinding, type Attachment } from '../attach.js';
import type { MotionHandle } from '../contract.js';
import { defineMotion } from '../define-motion.js';
import '../engine-entry.js';
import { readKeyframes, type StyleKeyframe } from '../keyframes.js';
import { stateTween } from '../player.js';
import { expectNoJump, type Sample } from '../test-utils/no-jump.js';
import { planTiming, resolveWaapiTiming } from '../timing-plan.js';
import type { Timing } from '../tokens.js';
// The split per axis is warm in this file: its entry is loaded before the first call.
import '../axis-split-entry.js';

// The first state of this file loads the states entry: the cases that need a bound state wait for it with `bound`.

defineMotion('ix-lift', { keyframes: { scale: 1.04 } });
defineMotion('ix-dip', { keyframes: { scale: 0.96 } });
defineMotion('ix-up', { keyframes: { y: -2 } });
defineMotion('ix-wide', { keyframes: { scaleX: 1.1 } });
defineMotion('ix-right', { keyframes: { x: 8 } });
defineMotion('ix-rise', {
  keyframes: [
    { opacity: 0, y: 24 },
    { opacity: 1, y: 0 },
  ],
});

// The rests and the author's transitions. The `transition-[translate,scale,rotate]` declarations are the compiled output of
// Tailwind 4.3.3, with its theme defaults (150 ms, cubic-bezier(0.4, 0, 0.2, 1)), as engine-facts.browser.spec.ts copies them.
const CSS = `
.ix-centred { position: relative; left: 50%; translate: -50% 0px; }
.ix-flat { scale: 1 0.5; }
.ix-depth { translate: 0px 0px 10px; }
.ix-scale { transition: scale 200ms; }
.ix-tailwind {
  transition-property: translate,scale,rotate;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}
.ix-all { transition: all 200ms; }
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

/** Resolves at the next animation frame, with its timestamp. */
const nextFrame = (): Promise<number> =>
  new Promise((resolve) => requestAnimationFrame(resolve));

/** Waits `count` animation frames. */
async function frames(count: number): Promise<void> {
  for (let frame = 0; frame < count; frame++) await nextFrame();
}

/** Frames until `done` holds, at most `cap` of them; resolves whether it holds. */
async function until(done: () => boolean, cap = 300): Promise<boolean> {
  for (let frame = 0; frame < cap && !done(); frame++) await nextFrame();
  return done();
}

/** The next `count` animation frames, each read once. */
async function readFrames<T>(read: () => T, count: number): Promise<T[]> {
  const values: T[] = [];
  for (let frame = 0; frame < count; frame++) {
    await nextFrame();
    values.push(read());
  }
  return values;
}

/** Frames until the trigger `name` of the element is bound, which waits for the states entry to land. */
const bound = (el: Element, name: string): Promise<boolean> =>
  until(() => getBinding(el, name) !== undefined);

/** The two components of the scale an element shows: a single value is both, and `none` is 1 1. */
function scalePair(el: Element): [number, number] {
  const value = getComputedStyle(el).scale;
  if (value === 'none') return [1, 1];
  const parts = value.split(' ').map((part) => Number.parseFloat(part));
  return [parts[0], parts[1] ?? parts[0]];
}

/** The horizontal scale an element shows. */
const scaleOf = (el: Element): number => scalePair(el)[0];

/** Whether two numbers are the same to the thousandth. */
const near = (value: number, target: number): boolean =>
  Math.abs(value - target) < 1e-3;

/** The px components of the translate an element shows: `none` is zero, and a missing second value is zero. */
function translatePx(el: Element): [number, number] {
  const value = getComputedStyle(el).translate;
  if (value === 'none') return [0, 0];
  const [x, y = '0px'] = value.split(' ');
  return [Number.parseFloat(x), Number.parseFloat(y)];
}

/** The translate an element shows, as its computed value. */
const translateOf = (el: Element): string => getComputedStyle(el).translate;

/** The animations of an element that write a property, CSS transitions included. */
function animationsOn(el: Element, property: string): Animation[] {
  return el.getAnimations().filter((animation) => {
    const { effect } = animation;
    return (
      effect instanceof KeyframeEffect &&
      effect.getKeyframes().some((frame) => property in frame)
    );
  });
}

/** The CSS transitions of a property that the element runs now. */
const cssTransitionsOn = (el: Element, property: string): number =>
  animationsOn(el, property).filter(
    (animation) => animation instanceof CSSTransition,
  ).length;

/** Whether every animation of the element has finished: the value is then settled, a hold included. */
const idle = (el: Element): boolean =>
  el.getAnimations().every((animation) => animation.playState === 'finished');

/** The timing a state's transition plays with on `target` at a motion scale, through the registry's plan and its WAAPI route. */
function timingOf(
  target: HTMLElement,
  keyframe: StyleKeyframe,
  scale = 1,
): { duration: number; easing: string; delay: number } {
  const plan = planTiming(readKeyframes(keyframe).slice(), {
    contract: 'state',
    scale,
  });
  const [group] = plan.groups;
  const route = resolveWaapiTiming(target, group.timing, 'expressive');
  if (route === null)
    throw new Error('the state timing has no WAAPI route in this browser');
  return {
    duration: route.duration * plan.scale,
    easing: route.easing,
    delay: plan.delay,
  };
}

/**
 * Mirrors the hover and the press of `el` on `twin`, each transition played alone by the shipped state tween: at each start of either
 * trigger, the twin's transition goes from the value it shows to the value `el` aims at, with the state timing at the same motion scale.
 * It takes over the transition it replaces, cancelled first, as the registry hands it over (spec §7, §9.2). Both start in the same task.
 * It checks what the registry adds to the tween (which claim is shown, the hand-over of the interrupted transition, the order of the
 * cancels, no jump at a swap): the element and its twin go through the same tween in the same tasks. It does not check the tween's curve
 * or its velocity: the Kept tests do, against springOffset and springVelocity.
 */
function mirrorStates(el: HTMLElement, twin: HTMLElement, scale = 1): void {
  const tween = stateTween();
  if (tween === undefined)
    throw new Error('the states entry has not installed its tween');
  let hovered = false;
  let pressed = false;
  let replaced: { handle: MotionHandle; timing: Timing } | undefined;
  el.addEventListener('motion-start', (event) => {
    const { trigger, phase } = event.detail;
    if (trigger === 'hover') hovered = phase === 'enter';
    else if (trigger === 'press') pressed = phase === 'enter';
    else return;
    const target = pressed ? 0.96 : hovered ? 1.04 : 1;
    const from = scaleOf(twin);
    const plan = planTiming(readKeyframes({ scale: target }), {
      contract: 'state',
      scale,
    });
    const timing = plan.groups[0].timing;
    replaced?.handle.cancel();
    const handle = tween({
      element: twin,
      keyframes: [{ scale: from }, { scale: target }],
      timing,
      delay: plan.scale > 0 ? plan.delay / plan.scale : 0,
      scale: plan.scale,
      ...(replaced !== undefined && { interrupted: replaced }),
    });
    replaced = handle === undefined ? undefined : { handle, timing };
    // A transition that has finished is a hold, which the registry hands over to nothing: it is not replaced again.
    void handle?.finished.then((result) => {
      if (result === 'finished' && replaced?.handle === handle)
        replaced = undefined;
    });
  });
}

/** One event of an element: its type, its trigger, its phase and its outcome. */
type Logged = [
  type: string,
  trigger: string,
  phase: string,
  outcome: string | undefined,
];

/** The events an element receives from now on. */
function eventsOf(el: HTMLElement): Logged[] {
  const log: Logged[] = [];
  for (const type of ['motion-start', 'motion-end'] as const)
    el.addEventListener(type, (event) => {
      const { trigger, phase, outcome } = (
        event as CustomEvent<{
          trigger: string;
          phase: string;
          outcome?: string;
        }>
      ).detail;
      log.push([type, trigger, phase, outcome]);
    });
  return log;
}

/** A reading of an element at one animation frame, with the frame's timestamp. */
interface Reading<T> {
  readonly t: number;
  readonly value: T;
}

/** The values of readings, as the samples `expectNoJump` takes. */
function samplesOf<T>(
  readings: Reading<T>[],
  pick: (value: T) => number,
): Sample[] {
  return readings.map(({ t, value }) => ({ t, value: pick(value) }));
}

/** The state of an action started by a test: whether it has ended, and what it threw. */
interface ActionState {
  done: boolean;
  failure?: { error: unknown };
}

/** Starts `act`, and tracks its end in the returned state. */
function startAction(act: () => Promise<unknown>): {
  readonly state: ActionState;
  readonly finished: Promise<void>;
} {
  const state: ActionState = { done: false };
  const finished = act().then(
    () => {
      state.done = true;
    },
    (error: unknown) => {
      state.done = true;
      state.failure = { error };
    },
  );
  return { state, finished };
}

/**
 * Reads `read` at each animation frame, from the start of `act` until it has ended and `after` frames more have passed, and
 * resolves the readings in frame order.
 */
async function recordWhile<T>(
  read: () => T,
  act: () => Promise<unknown>,
  after = 5,
  cap = 1200,
): Promise<T[]> {
  const { state, finished } = startAction(act);
  const values: T[] = [];
  let tail = 0;
  for (let frame = 0; frame < cap; frame++) {
    await nextFrame();
    values.push(read());
    if (state.done && ++tail >= after) break;
  }
  await finished;
  if (state.failure !== undefined) throw state.failure.error;
  return values;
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
  const { state, finished } = startAction(act);
  const samples: Reading<T>[] = [];
  const reference: Reading<T>[] = [];
  for (let frame = 0; frame < cap; frame++) {
    const t = await nextFrame();
    samples.push({ t, value: read(el) });
    reference.push({ t, value: read(twin) });
    if (state.done && (state.failure !== undefined || settled())) break;
  }
  await finished;
  if (state.failure !== undefined) throw state.failure.error;
  return { samples, reference };
}

describe('A7: the axis a motion does not name keeps its value (spec §7.2, review 12 B1)', () => {
  it('a hover on y keeps the x of a centred element: the translate held is -50% -2px, nothing is inline, and the rest is back', async () => {
    const el = element();
    el.classList.add('ix-centred');
    attached(attach(el, { hover: 'ix-up' }));
    expect(await bound(el, 'hover')).toBe(true);
    const restX = el.getBoundingClientRect().x;
    let heldTranslate = '';
    const samples = await recordWhile(
      () => ({ x: el.getBoundingClientRect().x, inline: el.style.translate }),
      async () => {
        await userEvent.hover(el);
        await until(() => translateOf(el) === '-50% -2px');
        heldTranslate = translateOf(el);
        await frames(20);
        await userEvent.unhover(el);
        await until(() => el.getAnimations().length === 0);
      },
    );
    expect(heldTranslate).toBe('-50% -2px');
    expect(
      Math.max(...samples.map((sample) => Math.abs(sample.x - restX))),
    ).toBeLessThan(0.5);
    expect(samples.every((sample) => sample.inline === '')).toBe(true);
    expect(el.style.translate).toBe('');
    expect(translateOf(el)).toBe('-50%');
  });

  it('the same with scale 1 0.5 at rest and a hover on scaleX: the height stays at half, and the held scale is 1.1 0.5', async () => {
    const el = element();
    el.classList.add('ix-flat');
    attached(attach(el, { hover: 'ix-wide' }));
    expect(await bound(el, 'hover')).toBe(true);
    const restHeight = el.getBoundingClientRect().height;
    let heldScale = '';
    const samples = await recordWhile(
      () => ({
        height: el.getBoundingClientRect().height,
        inline: el.style.scale,
      }),
      async () => {
        await userEvent.hover(el);
        await until(() => getComputedStyle(el).scale === '1.1 0.5');
        heldScale = getComputedStyle(el).scale;
        await frames(20);
        await userEvent.unhover(el);
        await until(() => el.getAnimations().length === 0);
      },
    );
    expect(heldScale).toBe('1.1 0.5');
    expect(
      Math.max(
        ...samples.map((sample) => Math.abs(sample.height - restHeight)),
      ),
    ).toBeLessThan(0.5);
    expect(samples.every((sample) => sample.inline === '')).toBe(true);
    expect(el.style.scale).toBe('');
    expect(getComputedStyle(el).scale).toBe('1 0.5');
  });

  it('the same with translate 0px 0px 10px: the z is kept while the y moves', async () => {
    const el = element();
    el.classList.add('ix-depth');
    attached(attach(el, { hover: 'ix-up' }));
    expect(await bound(el, 'hover')).toBe(true);
    let heldTranslate = '';
    const samples = await recordWhile(
      () => ({ translate: translateOf(el), inline: el.style.translate }),
      async () => {
        await userEvent.hover(el);
        await until(() => translateOf(el) === '0px -2px 10px');
        heldTranslate = translateOf(el);
        await frames(20);
        await userEvent.unhover(el);
        await until(() => el.getAnimations().length === 0);
      },
    );
    expect(heldTranslate).toBe('0px -2px 10px');
    expect(samples.every((sample) => sample.inline === '')).toBe(true);
    expect(el.style.translate).toBe('');
    expect(translateOf(el)).toBe('0px 0px 10px');
  });
});

describe('A8: a hold against a CSS transition (spec §7.2, review 12 B2)', () => {
  for (const [label, cls] of [
    ['transition: scale 200ms', 'ix-scale'],
    ['Tailwind 4.3.3 transition-[translate,scale,rotate]', 'ix-tailwind'],
    ['transition: all 200ms', 'ix-all'],
  ] as const) {
    it(`A1's sequence under ${label}: the holds show no CSS transition of scale, and the return ends at rest with no jump`, async () => {
      const el = element();
      el.classList.add(cls);
      const twin = element();
      attached(attach(el, { hover: 'ix-lift', press: 'ix-dip' }));
      expect(await bound(el, 'press')).toBe(true);
      mirrorStates(el, twin);
      let transitionRuns = 0;
      el.addEventListener('transitionrun', () => {
        transitionRuns += 1;
      });
      const holds: number[][] = [];
      const transitionsSeen = await recordWhile(
        () => cssTransitionsOn(el, 'scale'),
        async () => {
          await userEvent.hover(el);
          await until(() => idle(el) && near(scaleOf(el), 1.04));
          holds.push(await readFrames(() => scaleOf(el), 20));
          // The button is held for four seconds, as in I4: the press and its twenty frames of hold fit in it at WebKit's headless
          // frame rate (about 30 per second), then the button is released by the end of the click.
          const pressing = userEvent
            .click(el, { delay: 4000 })
            .then(() => undefined);
          await until(() => idle(el) && near(scaleOf(el), 0.96));
          holds.push(await readFrames(() => scaleOf(el), 20));
          await pressing;
          await until(() => idle(el) && near(scaleOf(el), 1.04));
        },
      );
      expect(transitionsSeen.every((count) => count === 0)).toBe(true);
      expect(transitionRuns).toBe(0);
      expect(holds[0].every((value) => near(value, 1.04))).toBe(true);
      expect(holds[1].every((value) => near(value, 0.96))).toBe(true);

      const { samples, reference } = await twinTrace(
        el,
        twin,
        scaleOf,
        () => userEvent.unhover(el),
        () =>
          idle(el) && el.getAnimations().length === 0 && near(scaleOf(el), 1),
      );
      expectNoJump(samples, 'scale', reference);
      expect(transitionRuns).toBe(0);
      expect(el.style.scale).toBe('');
    });
  }
});

describe('I1 to I4: interruptions (spec §7.2)', () => {
  it('I1: a hover left at about 40% returns to rest with no jump, and nothing is inline at the end', async () => {
    const el = element();
    el.style.setProperty('--udx-motion-scale', '4');
    const twin = element();
    attached(attach(el, { hover: 'ix-lift' }));
    expect(await bound(el, 'hover')).toBe(true);
    mirrorStates(el, twin, 4);
    let leftAt = 1;
    const { samples, reference } = await twinTrace(
      el,
      twin,
      scaleOf,
      async () => {
        await userEvent.hover(el);
        await until(() => scaleOf(el) >= 1.016, 600);
        leftAt = scaleOf(el);
        await userEvent.unhover(el);
      },
      () => idle(el) && el.getAnimations().length === 0 && near(scaleOf(el), 1),
      1200,
    );
    expect(leftAt).toBeGreaterThan(1.015);
    expect(leftAt).toBeLessThan(1.03);
    expectNoJump(samples, 'scale', reference);
    expect(el.style.scale).toBe('');
    expect(el.getAnimations()).toHaveLength(0);
  });

  it('I2: a press released at about 40% returns to the hover with no jump, and ends at 1.04', async () => {
    const el = element();
    el.style.setProperty('--udx-motion-scale', '4');
    const twin = element();
    attached(attach(el, { hover: 'ix-lift', press: 'ix-dip' }));
    expect(await bound(el, 'press')).toBe(true);
    mirrorStates(el, twin, 4);
    let releasedAt = 1;
    const { samples, reference } = await twinTrace(
      el,
      twin,
      scaleOf,
      async () => {
        await userEvent.hover(el);
        await until(() => near(scaleOf(el), 1.04), 600);
        el.focus();
        await userEvent.keyboard('{Space>}');
        await until(() => scaleOf(el) <= 1.008, 600);
        releasedAt = scaleOf(el);
        await userEvent.keyboard('{/Space}');
      },
      () => idle(el) && near(scaleOf(el), 1.04),
      1200,
    );
    expect(releasedAt).toBeLessThan(1.02);
    expectNoJump(samples, 'scale', reference);
    expect(scaleOf(el)).toBeCloseTo(1.04, 3);
    expect(el.style.scale).toBe('');
  });

  it('I3: ten hovers and leaves in a row end at rest, with at most one animation of scale at any read and as many ends as starts', async () => {
    const el = element();
    attached(attach(el, { hover: 'ix-lift' }));
    expect(await bound(el, 'hover')).toBe(true);
    const log = eventsOf(el);
    let most = 0;
    for (let move = 0; move < 10; move++) {
      await userEvent.hover(el);
      most = Math.max(most, animationsOn(el, 'scale').length);
      await userEvent.unhover(el);
      most = Math.max(most, animationsOn(el, 'scale').length);
    }
    expect(
      await until(
        () =>
          idle(el) && el.getAnimations().length === 0 && near(scaleOf(el), 1),
        600,
      ),
    ).toBe(true);
    expect(most).toBeLessThanOrEqual(1);
    expect(el.style.scale).toBe('');
    const starts = log.filter(([type]) => type === 'motion-start').length;
    const ends = log.filter(([type]) => type === 'motion-end').length;
    expect(starts).toBeGreaterThan(0);
    expect(ends).toBe(starts);
  });

  it('I4: a press that starts at about 40% of the hover ends the hover first, holds 0.96 for twenty frames, and returns to 1.04 with no jump', async () => {
    const el = element();
    el.style.setProperty('--udx-motion-scale', '4');
    const twin = element();
    attached(attach(el, { hover: 'ix-lift', press: 'ix-dip' }));
    expect(await bound(el, 'press')).toBe(true);
    mirrorStates(el, twin, 4);
    const log = eventsOf(el);
    let pressedAt = 1;
    const hold: number[] = [];
    const { samples, reference } = await twinTrace(
      el,
      twin,
      (target) => ({
        scale: scaleOf(target),
        count: animationsOn(target, 'scale').length,
      }),
      async () => {
        await userEvent.hover(el);
        await until(() => scaleOf(el) >= 1.016, 600);
        pressedAt = scaleOf(el);
        // The button is held for four seconds: the hold is read, then the button is released by the end of the click.
        const pressing = userEvent
          .click(el, { delay: 4000, force: true })
          .then(() => undefined);
        await until(() => idle(el) && near(scaleOf(el), 0.96), 600);
        hold.push(...(await readFrames(() => scaleOf(el), 20)));
        await pressing;
      },
      () => idle(el) && near(scaleOf(el), 1.04),
      1200,
    );
    expect(pressedAt).toBeLessThan(1.03);
    const hoverEnd = log.findIndex(
      ([type, trigger, , outcome]) =>
        type === 'motion-end' && trigger === 'hover' && outcome === 'cancelled',
    );
    const pressStart = log.findIndex(
      ([type, trigger]) => type === 'motion-start' && trigger === 'press',
    );
    expect(hoverEnd).toBeGreaterThanOrEqual(0);
    expect(hoverEnd).toBeLessThan(pressStart);
    expect(samples.every((sample) => sample.value.count <= 1)).toBe(true);
    expect(hold).toHaveLength(20);
    expect(hold.every((value) => near(value, 0.96))).toBe(true);
    expectNoJump(
      samplesOf(samples, (value) => value.scale),
      'scale',
      samplesOf(reference, (value) => value.scale),
    );
    expect(el.style.scale).toBe('');
  });
});

describe('C1 and C2: two claims on the two axes of one property (spec §7.2)', () => {
  it('C1: a hover on x during the entry of y is not covered: x moves with it, y stays on the entry, and x goes to 8 with no jump', async () => {
    // A warm-up state loads the states entry before the element's entry starts, so that the hover is bound on attach.
    const warm = element();
    attached(attach(warm, { hover: 'ix-right' }));
    expect(await bound(warm, 'hover')).toBe(true);

    const el = element();
    const twin = element();
    attached(attach(el, { presence: 'ix-rise', hover: 'ix-right' }));
    attached(attach(twin, { presence: 'ix-rise' }));
    expect(getBinding(el, 'hover')).toBeDefined();
    // The reference of the x of the hover: a hover of its own on a third element, started by the pointer event that starts the hover of
    // el, so that both hovers start in the same task and are read in the same frames.
    const refX = element();
    attached(attach(refX, { hover: 'ix-right' }));
    expect(await bound(refX, 'hover')).toBe(true);
    el.addEventListener('pointerenter', (event) =>
      refX.dispatchEvent(
        new PointerEvent('pointerenter', {
          pointerType: (event as PointerEvent).pointerType,
        }),
      ),
    );
    el.addEventListener('pointerleave', (event) =>
      refX.dispatchEvent(
        new PointerEvent('pointerleave', {
          pointerType: (event as PointerEvent).pointerType,
        }),
      ),
    );
    // The entry of the twin is the reference of the entry of el; the x transition after it is the reference of the hover.
    el.addEventListener('motion-end', (event) => {
      const { trigger, phase, outcome } = event.detail;
      if (trigger === 'presence' && phase === 'enter' && outcome === 'finished')
        twin.animate([{ translate: '0px 0px' }, { translate: '8px 0px' }], {
          ...timingOf(twin, { x: 8 }),
          fill: 'both',
        });
    });
    const probe = (target: HTMLElement) => {
      const [x, y] = translatePx(target);
      return {
        x,
        y,
        opacity: Number(getComputedStyle(target).opacity),
        phase: target.dataset.motionPhase ?? '',
        refX: translatePx(refX)[0],
      };
    };
    let phaseAtHover = '';
    const { samples, reference } = await twinTrace(
      el,
      twin,
      probe,
      async () => {
        await frames(3);
        phaseAtHover = el.dataset.motionPhase ?? '';
        await userEvent.hover(el, { force: true });
      },
      () =>
        el.dataset.motionPhase === 'rest' &&
        translatePx(el)[0] > 7.99 &&
        idle(el),
      1200,
    );
    expect(phaseAtHover).toBe('enter');
    // The hover is not covered by the entry: x leaves rest while y is still entering (spec §4.1 (a), case A1).
    const entering = samples.filter((sample) => sample.value.phase === 'enter');
    expect(entering.length).toBeGreaterThan(0);
    expect(
      Math.max(...entering.map((sample) => Math.abs(sample.value.x))),
    ).toBeGreaterThan(0.5);
    // Once the entry has ended, y stays at rest at every frame of the hover's arrival and of its hold (spec §7.2, C1).
    const arrived = samples.filter((sample) => sample.value.phase === 'rest');
    expect(arrived.length).toBeGreaterThan(0);
    expect(arrived.every((sample) => Math.abs(sample.value.y) < 0.5)).toBe(
      true,
    );
    expectNoJump(
      samplesOf(samples, (value) => value.y),
      'px',
      samplesOf(reference, (value) => value.y),
    );
    samples.forEach((sample, index) =>
      expect(
        Math.abs(sample.value.opacity - reference[index].value.opacity),
      ).toBeLessThanOrEqual(0.02),
    );
    // The x of el is the x of the hover alone, frame by frame: the reference is refX, read in the same frames.
    expectNoJump(
      samplesOf(samples, (value) => value.x),
      'px',
      samplesOf(samples, (value) => value.refX),
    );
    expect(translatePx(el)[0]).toBeCloseTo(8, 0);

    await userEvent.unhover(el);
    expect(
      await until(
        () =>
          translatePx(el)[0] < 0.5 &&
          idle(el) &&
          el.getAnimations().length === 0,
      ),
    ).toBe(true);
    expect(el.style.translate).toBe('');
  });

  it('C2: a hover on scaleX while a kept frame holds scaleY keeps the kept axis, and the leave returns to it', async () => {
    const el = element();
    const attachment = attached(attach(el, { hover: 'ix-wide' }));
    expect(await bound(el, 'hover')).toBe(true);
    // A manual play keeps its last frame by default: the kept frame is scaleY 0.5.
    attachment.play({ keyframes: { scaleY: 0.5 } });
    expect(await until(() => near(scalePair(el)[1], 0.5) && idle(el))).toBe(
      true,
    );
    let held: [number, number] = [0, 0];
    const scaleY = await recordWhile(
      () => scalePair(el)[1],
      async () => {
        await userEvent.hover(el);
        await until(() => near(scalePair(el)[0], 1.1) && idle(el));
        held = scalePair(el);
        await userEvent.unhover(el);
        await until(() => near(scalePair(el)[0], 1) && idle(el));
      },
    );
    expect(held[0]).toBeCloseTo(1.1, 3);
    expect(held[1]).toBeCloseTo(0.5, 3);
    expect(scaleY.every((value) => near(value, 0.5))).toBe(true);
    expect(scalePair(el)[0]).toBeCloseTo(1, 3);
    expect(scalePair(el)[1]).toBeCloseTo(0.5, 3);
    expect(el.style.scale).toBe('');
  });
});
