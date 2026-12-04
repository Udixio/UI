import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { attach, getBinding, type Attachment } from '../attach.js';
import { claimsOf } from '../claims.js';
import { defineMotion } from '../define-motion.js';
import { defineTrigger } from '../trigger.js';
import '../engine-entry.js';
import { readKeyframes, type StyleKeyframe } from '../keyframes.js';
import { stateTween } from '../player.js';
import { springOffset, springVelocity, type SpringParams } from '../spring.js';
import {
  expectNoJump,
  NO_JUMP,
  sampleWithTwin,
} from '../test-utils/no-jump.js';
import { planTiming, resolveWaapiTiming } from '../timing-plan.js';
import { springParams, type Timing } from '../tokens.js';
import type { MotionHandle } from '../contract.js';

// The first import of this file loads the engine. The states entry loads with the first hover or press, so the first case of
// this file meets a cold states entry.

defineMotion('st-lift', { keyframes: { scale: 1.04 } });
defineMotion('st-dip', { keyframes: { scale: 0.96 } });
defineMotion('st-grow', { keyframes: [{ scale: 0.5 }, { scale: 1 }] });
defineMotion('st-shake', {
  keyframes: [{ x: 0 }, { x: 8 }, { x: -8 }, { x: 0 }],
});
defineMotion('st-away', { keyframes: { x: 100 } });
defineTrigger('st-ping', {
  contract: 'state',
  watch(element, set) {
    const on = () => set(true);
    const off = () => set(false);
    element.addEventListener('st-ping-on', on);
    element.addEventListener('st-ping-off', off);
    // As hover does, the first set says what is true already: the state is not active at attach.
    set(false);
    return () => {
      element.removeEventListener('st-ping-on', on);
      element.removeEventListener('st-ping-off', off);
    };
  },
});
defineMotion('st-slide', {
  keyframes: [
    { opacity: 0, y: 24 },
    { opacity: 1, y: 0 },
  ],
});

let root: HTMLElement;
let styles: HTMLStyleElement[] = [];
const made: Attachment[] = [];

/** Keeps an attachment the test made, so that it is detached after the test. */
function attached<T extends Attachment>(attachment: T): T {
  made.push(attachment);
  return attachment;
}

/** An element under the root of the test, focusable so that the keyboard reaches it. */
function element(tag = 'article'): HTMLElement {
  const el = document.createElement(tag);
  el.tabIndex = 0;
  el.style.display = 'block';
  el.style.width = '200px';
  el.style.height = '120px';
  root.append(el);
  return el;
}

/** The next animation frame. */
const nextFrame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/** Waits `count` frames. */
async function frames(count: number): Promise<void> {
  for (let frame = 0; frame < count; frame++) await nextFrame();
}

/** Frames until `done` holds, at most `cap` of them; resolves whether it holds. */
async function until(done: () => boolean, cap = 300): Promise<boolean> {
  for (let frame = 0; frame < cap && !done(); frame++) await nextFrame();
  return done();
}

/** The scale an element shows now: 1 where the stylesheet sets none. */
function scaleOf(el: Element): number {
  const value = getComputedStyle(el).scale;
  return value === 'none' ? 1 : Number.parseFloat(value);
}

/** Whether two scales are the same to the thousandth. */
const near = (value: number, target: number): boolean =>
  Math.abs(value - target) < 1e-3;

/** Frames until the trigger of `name` on the element is bound, which waits for the states entry to land. */
const bound = (el: Element, name: string): Promise<boolean> =>
  until(() => getBinding(el, name) !== undefined);

/**
 * The phase watches an element gets: each observer that observes it is recorded, and each one the code disconnects. The observers are
 * the browser's own, so the spies count what the engine makes of them, not a copy of it.
 * @param el - The element watched.
 * @returns The observers of the element that are still connected.
 */
function phaseWatchesOf(el: Element): () => MutationObserver[] {
  const observe = MutationObserver.prototype.observe;
  const disconnect = MutationObserver.prototype.disconnect;
  const observed = new Set<MutationObserver>();
  const gone = new Set<MutationObserver>();
  vi.spyOn(MutationObserver.prototype, 'observe').mockImplementation(function (
    this: MutationObserver,
    target: Node,
    options?: MutationObserverInit,
  ) {
    if (target === el) observed.add(this);
    return observe.call(this, target, options);
  });
  vi.spyOn(MutationObserver.prototype, 'disconnect').mockImplementation(
    function (this: MutationObserver) {
      gone.add(this);
      return disconnect.call(this);
    },
  );
  return () => [...observed].filter((watch) => !gone.has(watch));
}

/** The events an element receives from now on, as [type, trigger, phase, outcome]. */
function eventsOf(el: Element): unknown[][] {
  const log: unknown[][] = [];
  for (const type of ['motion-start', 'motion-end'] as const)
    el.addEventListener(type, (event) => {
      const { trigger, phase, outcome } = (event as CustomEvent).detail;
      log.push([type, trigger, phase, outcome]);
    });
  return log;
}

/**
 * The timing a state's transition plays with on `target`: the plan the registry makes for the keyframe, and the WAAPI route of its
 * group. A twin animated with it, in the same task, is the reference of `expectNoJump`.
 */
function stateTimingOf(
  target: HTMLElement,
  keyframe: StyleKeyframe,
): { duration: number; easing: string } {
  const plan = planTiming(readKeyframes(keyframe).slice(), {
    contract: 'state',
    scale: 1,
  });
  const [group] = plan.groups;
  const route = resolveWaapiTiming(target, group.timing, 'expressive');
  if (route === null)
    throw new Error('the state timing has no WAAPI route in this browser');
  return { duration: route.duration, easing: route.easing };
}

/** Whether every animation of the element has finished: the value is then settled, a hold of a state included. */
const idle = (el: Element): boolean =>
  el.getAnimations().every((animation) => animation.playState === 'finished');

/** Every animation the element has is a finished hold, and none is a CSS transition. */
function onlyFinishedHolds(el: HTMLElement): boolean {
  return el
    .getAnimations()
    .every(
      (animation) =>
        animation.playState === 'finished' &&
        !(animation instanceof CSSTransition),
    );
}

let parking: HTMLElement;

beforeEach(async () => {
  root = document.createElement('div');
  document.body.append(root);
  // The pointer rests on a corner of the page that no element of a test covers, so that no test starts over a stale hover.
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
  for (const style of styles.splice(0)) style.remove();
  root.remove();
  document.documentElement.removeAttribute('data-motion-policy');
  document.documentElement.style.removeProperty('--udx-motion');
});

describe('the states entry is loaded by the first hover, and waits for its motion', () => {
  it('a hover on an element whose motion is defined before the states entry lands binds at once, and holds only after it lands', async () => {
    const el = element();
    // The pointer is over the element before any attachment: the first set of the trigger reads it.
    await userEvent.hover(el);
    attached(attach(el, { hover: 'st-lift' }));
    expect(el.style.scale).toBe('');
    expect(el.getAnimations()).toHaveLength(0);
    expect(await until(() => near(scaleOf(el), 1.04))).toBe(true);
  });

  it('a hover whose motion is defined after the states entry has landed holds when the motion is defined', async () => {
    const warm = element();
    attached(attach(warm, { hover: 'st-lift' }));
    expect(await bound(warm, 'hover')).toBe(true);
    const el = element();
    await userEvent.hover(el);
    attached(attach(el, { hover: 'st-later' }));
    await frames(5);
    expect(el.style.scale).toBe('');
    expect(el.getAnimations()).toHaveLength(0);
    defineMotion('st-later', { keyframes: { scale: 1.04 } });
    expect(await until(() => near(scaleOf(el), 1.04))).toBe(true);
  });
});

describe('arbitration of hover and press (spec §7.2, A1 to A6)', () => {
  it('A1: hover, press, release and leave settle at their values, with nothing left inline', async () => {
    const el = element();
    attached(attach(el, { hover: 'st-lift', press: 'st-dip' }));
    expect(await bound(el, 'hover')).toBe(true);

    await userEvent.hover(el);
    expect(await until(() => near(scaleOf(el), 1.04))).toBe(true);
    await frames(20);
    expect(scaleOf(el)).toBeCloseTo(1.04, 3);
    expect(el.style.scale).toBe('');
    expect(onlyFinishedHolds(el)).toBe(true);
    expect(
      claimsOf(el)
        .claims()
        .map((view) => [view.source, view.level]),
    ).toContainEqual(['hover', 5]);

    // The press is held for as long as the click lasts: the delay keeps the button down while the frames are read.
    const pressing = userEvent.click(el, { delay: 1200 }).then(() => undefined);
    expect(await until(() => near(scaleOf(el), 0.96))).toBe(true);
    await frames(20);
    expect(scaleOf(el)).toBeCloseTo(0.96, 3);
    expect(
      claimsOf(el)
        .claims()
        .map((view) => [view.source, view.level]),
    ).toContainEqual(['press', 7]);
    await pressing;
    expect(await until(() => idle(el) && near(scaleOf(el), 1.04))).toBe(true);

    await userEvent.unhover(el);
    expect(await until(() => el.getAnimations().length === 0)).toBe(true);
    expect(scaleOf(el)).toBeCloseTo(1, 3);
    expect(el.style.scale).toBe('');
  });

  it('A1: with a class that sets scale 1.1 at rest, the value read after the leave is 1.1', async () => {
    const style = document.createElement('style');
    style.textContent = '.st-rest { scale: 1.1; }';
    document.head.append(style);
    styles.push(style);
    const el = element();
    el.classList.add('st-rest');
    attached(attach(el, { hover: 'st-lift' }));
    expect(await bound(el, 'hover')).toBe(true);
    await userEvent.hover(el);
    expect(await until(() => near(scaleOf(el), 1.04))).toBe(true);
    await userEvent.unhover(el);
    expect(await until(() => el.getAnimations().length === 0)).toBe(true);
    expect(scaleOf(el)).toBeCloseTo(1.1, 3);
    expect(el.style.scale).toBe('');
  });

  it('A1: the hover from rest is the same transition as a twin started in the same task', async () => {
    const el = element();
    const twin = element();
    attached(attach(el, { hover: 'st-lift' }));
    expect(await bound(el, 'hover')).toBe(true);
    const timing = stateTimingOf(twin, { scale: 1.04 });
    let twinStarted = false;
    el.addEventListener('motion-start', (event) => {
      if (twinStarted || event.detail.trigger !== 'hover') return;
      twinStarted = true;
      twin.animate([{ scale: 1.04 }], { ...timing, fill: 'both' });
    });
    await userEvent.hover(el);
    const count = Math.ceil(timing.duration / 16) + 8;
    const { samples, reference } = await sampleWithTwin(
      () => scaleOf(el),
      () => scaleOf(twin),
      count,
    );
    expect(twinStarted).toBe(true);
    expectNoJump(samples, 'scale', reference);
  });

  it('A1: the press over the hold is the same transition as a twin started in the same task', async () => {
    const el = element();
    const twin = element();
    attached(attach(el, { hover: 'st-lift', press: 'st-dip' }));
    expect(await bound(el, 'press')).toBe(true);
    const hoverTiming = stateTimingOf(twin, { scale: 1.04 });
    const pressTiming = stateTimingOf(twin, { scale: 0.96 });
    el.addEventListener('motion-start', (event) => {
      const { trigger, phase } = event.detail;
      if (trigger === 'hover' && phase === 'enter')
        twin.animate([{ scale: 1.04 }], { ...hoverTiming, fill: 'both' });
      if (trigger === 'press' && phase === 'enter')
        twin.animate(
          [
            { offset: 0, scale: scaleOf(twin) },
            { offset: 1, scale: 0.96 },
          ],
          { ...pressTiming, fill: 'both' },
        );
    });
    await userEvent.hover(el);
    expect(await until(() => near(scaleOf(twin), 1.04))).toBe(true);
    const pressing = userEvent.click(el, { delay: 1200 }).then(() => undefined);
    expect(await until(() => getBinding(el, 'press')?.active === true)).toBe(
      true,
    );
    const count = Math.ceil(pressTiming.duration / 16) + 8;
    const { samples, reference } = await sampleWithTwin(
      () => scaleOf(el),
      () => scaleOf(twin),
      count,
    );
    expectNoJump(samples, 'scale', reference);
    await pressing;
  });

  it('A2: a press started first covers a hover that comes after it', async () => {
    const el = element();
    attached(attach(el, { hover: 'st-lift', press: 'st-dip' }));
    expect(await bound(el, 'press')).toBe(true);
    el.focus();
    await userEvent.keyboard('{Space>}');
    expect(await until(() => near(scaleOf(el), 0.96))).toBe(true);
    const before = el.getAnimations().length;
    await userEvent.hover(el);
    await frames(10);
    expect(scaleOf(el)).toBeCloseTo(0.96, 3);
    expect(el.getAnimations()).toHaveLength(before);
    await userEvent.keyboard('{/Space}');
    expect(await until(() => idle(el) && near(scaleOf(el), 1.04))).toBe(true);
    expect(scaleOf(el)).toBeCloseTo(1.04, 3);
    expect(el.style.scale).toBe('');
  });

  it('A4: the events of A1 come in the order of the spec, and a listener on the parent receives none', async () => {
    const wrap = document.createElement('section');
    root.append(wrap);
    const el = document.createElement('article');
    el.tabIndex = 0;
    el.style.width = '200px';
    el.style.height = '120px';
    wrap.append(el);
    const onParent: unknown[] = [];
    wrap.addEventListener('motion-start', (event) => onParent.push(event));
    wrap.addEventListener('motion-end', (event) => onParent.push(event));
    attached(attach(el, { hover: 'st-lift', press: 'st-dip' }));
    expect(await bound(el, 'press')).toBe(true);
    const log = eventsOf(el);

    await userEvent.hover(el);
    expect(await until(() => near(scaleOf(el), 1.04))).toBe(true);
    const pressing = userEvent.click(el, { delay: 1200 }).then(() => undefined);
    expect(await until(() => near(scaleOf(el), 0.96))).toBe(true);
    await pressing;
    expect(await until(() => idle(el) && near(scaleOf(el), 1.04))).toBe(true);
    await userEvent.unhover(el);
    expect(await until(() => el.getAnimations().length === 0)).toBe(true);
    await frames(2);

    expect(log).toEqual([
      ['motion-start', 'hover', 'enter', undefined],
      ['motion-end', 'hover', 'enter', 'finished'],
      ['motion-start', 'press', 'enter', undefined],
      ['motion-end', 'press', 'enter', 'finished'],
      ['motion-start', 'press', 'exit', undefined],
      ['motion-end', 'press', 'exit', 'finished'],
      ['motion-start', 'hover', 'exit', undefined],
      ['motion-end', 'hover', 'exit', 'finished'],
    ]);
    expect(onParent).toEqual([]);
  });

  it('A4: a press that starts during the hover transition ends that transition first', async () => {
    const el = element();
    el.style.setProperty('--udx-motion-scale', '4');
    attached(attach(el, { hover: 'st-lift', press: 'st-dip' }));
    expect(await bound(el, 'press')).toBe(true);
    const log = eventsOf(el);
    await userEvent.hover(el);
    // Forty per cent of the way: the value crosses 1.016 on the way to 1.04.
    expect(await until(() => scaleOf(el) >= 1.016)).toBe(true);
    el.focus();
    await userEvent.keyboard('{Space>}');
    expect(log.slice(0, 3)).toEqual([
      ['motion-start', 'hover', 'enter', undefined],
      ['motion-end', 'hover', 'enter', 'cancelled'],
      ['motion-start', 'press', 'enter', undefined],
    ]);
    await userEvent.keyboard('{/Space}');
    expect(await until(() => near(scaleOf(el), 1.04), 600)).toBe(true);
  });

  it('A5: a touch pointer never makes hover active, and it does start a press', async () => {
    const el = element();
    attached(attach(el, { hover: 'st-lift', press: 'st-dip' }));
    expect(await bound(el, 'press')).toBe(true);
    // The browser provider has no touch input: a touch pointer event is made by hand, which is what the trigger reads.
    el.dispatchEvent(
      new PointerEvent('pointerenter', {
        pointerType: 'touch',
        bubbles: false,
      }),
    );
    await frames(5);
    expect(getBinding(el, 'hover')?.active).toBe(false);
    expect(el.getAnimations()).toHaveLength(0);
    el.dispatchEvent(
      new PointerEvent('pointerdown', {
        pointerType: 'touch',
        isPrimary: true,
        button: 0,
        pointerId: 9,
        bubbles: true,
      }),
    );
    expect(getBinding(el, 'press')?.active).toBe(true);
    window.dispatchEvent(
      new PointerEvent('pointerup', {
        pointerType: 'touch',
        isPrimary: true,
        button: 0,
        pointerId: 9,
        bubbles: true,
      }),
    );
    expect(getBinding(el, 'press')?.active).toBe(false);
  });

  it('A6: Enter and Space start the press, key up and blur end it, and a repeated keydown does not restart it', async () => {
    const el = element();
    attached(attach(el, { press: 'st-dip' }));
    expect(await bound(el, 'press')).toBe(true);
    const log = eventsOf(el);
    const starts = () =>
      log.filter((entry) => entry[0] === 'motion-start' && entry[2] === 'enter')
        .length;
    el.focus();
    // One keydown and two repeats, the key held: the press starts once, and the repeats do not restart it.
    await userEvent.keyboard('{Enter>3}');
    expect(starts()).toBe(1);
    expect(getBinding(el, 'press')?.active).toBe(true);
    await userEvent.keyboard('{/Enter}');
    expect(getBinding(el, 'press')?.active).toBe(false);
    await userEvent.keyboard('{Space>}');
    expect(getBinding(el, 'press')?.active).toBe(true);
    expect(starts()).toBe(2);
    await userEvent.keyboard('{/Space}');
    expect(getBinding(el, 'press')?.active).toBe(false);
    await userEvent.keyboard('{Enter>}');
    expect(getBinding(el, 'press')?.active).toBe(true);
    expect(starts()).toBe(3);
    el.blur();
    expect(getBinding(el, 'press')?.active).toBe(false);
    await userEvent.keyboard('{/Enter}');
  });
});

describe('the reduced path and the presence (spec §7.2, R1, R4, R5, P8, O1)', () => {
  it('R1: under the reduced policy each hold is read in the task of its event, and both events arrive before the handler returns', async () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const el = element();
    attached(attach(el, { hover: 'st-lift', press: 'st-dip' }));
    expect(await bound(el, 'press')).toBe(true);
    const log = eventsOf(el);
    const read: Array<{ events: number; scale: number }> = [];
    el.addEventListener('pointerenter', () =>
      read.push({ events: log.length, scale: scaleOf(el) }),
    );
    await userEvent.hover(el);
    expect(await until(() => read.length === 1)).toBe(true);
    expect(read[0].events).toBe(2);
    expect(read[0].scale).toBeCloseTo(1.04, 3);
    expect(onlyFinishedHolds(el)).toBe(true);
    await userEvent.click(el);
    expect(scaleOf(el)).toBeCloseTo(1.04, 3);
    expect(onlyFinishedHolds(el)).toBe(true);
    await userEvent.unhover(el);
    expect(await until(() => getBinding(el, 'hover')?.active === false)).toBe(
      true,
    );
    expect(scaleOf(el)).toBeCloseTo(1, 3);
    expect(el.getAnimations()).toHaveLength(0);
    expect(log.map((entry) => [entry[0], entry[1], entry[2]])).toEqual([
      ['motion-start', 'hover', 'enter'],
      ['motion-end', 'hover', 'enter'],
      ['motion-start', 'press', 'enter'],
      ['motion-end', 'press', 'enter'],
      ['motion-start', 'press', 'exit'],
      ['motion-end', 'press', 'exit'],
      ['motion-start', 'hover', 'exit'],
      ['motion-end', 'hover', 'exit'],
    ]);
  });

  it('R4: --udx-motion none, and a scale of 0, read as the end form', async () => {
    const motion = element();
    attached(attach(motion, { hover: 'st-lift' }));
    expect(await bound(motion, 'hover')).toBe(true);
    document.documentElement.style.setProperty('--udx-motion', 'none');
    await userEvent.hover(motion);
    expect(
      await until(() => getBinding(motion, 'hover')?.active === true),
    ).toBe(true);
    expect(scaleOf(motion)).toBeCloseTo(1.04, 3);
    expect(onlyFinishedHolds(motion)).toBe(true);
    await userEvent.unhover(motion);
    expect(
      await until(() => getBinding(motion, 'hover')?.active === false),
    ).toBe(true);
    expect(scaleOf(motion)).toBeCloseTo(1, 3);
    document.documentElement.style.removeProperty('--udx-motion');

    const scaled = element();
    scaled.style.setProperty('--udx-motion-scale', '0');
    attached(attach(scaled, { hover: 'st-lift' }));
    expect(await bound(scaled, 'hover')).toBe(true);
    await userEvent.hover(scaled);
    expect(
      await until(() => getBinding(scaled, 'hover')?.active === true),
    ).toBe(true);
    expect(scaleOf(scaled)).toBeCloseTo(1.04, 3);
    expect(onlyFinishedHolds(scaled)).toBe(true);
    await userEvent.unhover(scaled);
    expect(
      await until(() => getBinding(scaled, 'hover')?.active === false),
    ).toBe(true);
    expect(scaleOf(scaled)).toBeCloseTo(1, 3);
  });

  it('R5: the policy turning reduced during a hover transition ends it at the next read', async () => {
    const el = element();
    el.style.setProperty('--udx-motion-scale', '4');
    attached(attach(el, { hover: 'st-lift' }));
    expect(await bound(el, 'hover')).toBe(true);
    await userEvent.hover(el);
    expect(scaleOf(el)).toBeLessThan(1.04);
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    await nextFrame();
    expect(scaleOf(el)).toBeCloseTo(1.04, 3);
    expect(onlyFinishedHolds(el)).toBe(true);
  });

  it('P8: a hover on an element that is leaving creates nothing', async () => {
    const el = element();
    el.style.setProperty('--udx-motion-scale', '4');
    const presence = attached(
      attach(el, { presence: 'st-slide', hover: 'st-lift' }),
    );
    expect(await bound(el, 'hover')).toBe(true);
    await frames(3);
    const leaving = presence.setPresent(false);
    await frames(3);
    expect(el.dataset.motionPhase).toBe('exit');
    const before = el.getAnimations().length;
    // The pointer cannot reach an element that is leaving (it is inert), so the enter is made by hand.
    el.dispatchEvent(
      new PointerEvent('pointerenter', {
        pointerType: 'mouse',
        bubbles: false,
      }),
    );
    await frames(3);
    expect(el.getAnimations()).toHaveLength(before);
    expect(scaleOf(el)).toBeCloseTo(1, 3);
    expect(await leaving).toBe('finished');
  });

  it('P8: a pointer that stayed over the card lifts it at the next entry, with no second pointerenter', async () => {
    const el = element();
    const presence = attached(
      attach(el, { presence: 'st-grow', hover: 'st-lift' }),
    );
    expect(await bound(el, 'hover')).toBe(true);
    await presence.setPresent(true);
    const leaving = presence.setPresent(false);
    let enters = 0;
    el.addEventListener('pointerenter', () => {
      enters += 1;
    });
    // The pointer reaches the card while it leaves: it is inert, so the enter is made by hand, as above.
    el.dispatchEvent(
      new PointerEvent('pointerenter', {
        pointerType: 'mouse',
        bubbles: false,
      }),
    );
    expect(await leaving).toBe('finished');
    expect(scaleOf(el)).toBeCloseTo(0.5, 2);
    const log = eventsOf(el);
    expect(await presence.setPresent(true)).toBe('finished');
    expect(await until(() => idle(el) && near(scaleOf(el), 1.04))).toBe(true);
    expect(enters).toBe(1);
    // Covered by the entry, the lift dispatches its events at once (spec §3.4), and reaches its frame once the entry has ended.
    expect(log).toEqual([
      ['motion-start', 'presence', 'enter', undefined],
      ['motion-start', 'hover', 'enter', undefined],
      ['motion-end', 'hover', 'enter', 'cancelled'],
      ['motion-end', 'presence', 'enter', 'finished'],
    ]);
  });

  it('O1: detach during a hold and during a return leaves nothing inline, no animation, and no listener', async () => {
    const held = element();
    const first = attached(attach(held, { hover: 'st-lift' }));
    expect(await bound(held, 'hover')).toBe(true);
    await userEvent.hover(held);
    expect(await until(() => near(scaleOf(held), 1.04))).toBe(true);
    first.detach();
    expect(held.style.scale).toBe('');
    expect(held.getAnimations()).toHaveLength(0);
    await userEvent.unhover(held);
    await userEvent.hover(held);
    expect(held.style.scale).toBe('');
    expect(held.getAnimations()).toHaveLength(0);

    const returning = element();
    returning.style.setProperty('--udx-motion-scale', '4');
    const second = attached(attach(returning, { hover: 'st-lift' }));
    expect(await bound(returning, 'hover')).toBe(true);
    await userEvent.hover(returning);
    expect(await until(() => near(scaleOf(returning), 1.04))).toBe(true);
    await userEvent.unhover(returning);
    expect(await until(() => scaleOf(returning) < 1.03)).toBe(true);
    second.detach();
    expect(returning.style.scale).toBe('');
    expect(returning.getAnimations()).toHaveLength(0);
    await userEvent.hover(returning);
    expect(returning.style.scale).toBe('');
    expect(returning.getAnimations()).toHaveLength(0);
  });

  it('P8: the presence removed by update during its exit: the hover reaches its frame, with no second pointerenter', async () => {
    const el = element();
    el.style.setProperty('--udx-motion-scale', '4');
    const presence = attached(attach(el, { presence: 'st-slide' }));
    attached(attach(el, { hover: 'st-lift' }));
    expect(await bound(el, 'hover')).toBe(true);
    await presence.setPresent(true);
    const leaving = presence.setPresent(false);
    await frames(3);
    expect(el.dataset.motionPhase).toBe('exit');
    let enters = 0;
    el.addEventListener('pointerenter', () => {
      enters += 1;
    });
    el.dispatchEvent(
      new PointerEvent('pointerenter', {
        pointerType: 'mouse',
        bubbles: false,
      }),
    );
    expect(getBinding(el, 'hover')?.handle).toBeNull();
    presence.update({});
    expect(await leaving).toBe('cancelled');
    expect(el.dataset.motionPhase).toBeUndefined();
    expect(await until(() => near(scaleOf(el), 1.04) && idle(el))).toBe(true);
    expect(enters).toBe(1);
  });

  it('P8: the same after detach() of the presence attachment', async () => {
    const el = element();
    el.style.setProperty('--udx-motion-scale', '4');
    const presence = attached(attach(el, { presence: 'st-slide' }));
    attached(attach(el, { hover: 'st-lift' }));
    expect(await bound(el, 'hover')).toBe(true);
    await presence.setPresent(true);
    const leaving = presence.setPresent(false);
    await frames(3);
    el.dispatchEvent(
      new PointerEvent('pointerenter', {
        pointerType: 'mouse',
        bubbles: false,
      }),
    );
    expect(getBinding(el, 'hover')?.handle).toBeNull();
    presence.detach();
    expect(await leaving).toBe('cancelled');
    expect(el.dataset.motionPhase).toBeUndefined();
    expect(await until(() => near(scaleOf(el), 1.04) && idle(el))).toBe(true);
  });

  it('P8: a legacy presence that exits, then enters, claims the hover remembered during its exit', async () => {
    const el = element();
    el.style.setProperty('--udx-motion-scale', '4');
    attached(attach(el, { hover: 'st-lift' }));
    expect(await bound(el, 'hover')).toBe(true);
    el.setAttribute('data-motion-presence', 'exiting');
    el.dispatchEvent(
      new PointerEvent('pointerenter', {
        pointerType: 'mouse',
        bubbles: false,
      }),
    );
    await frames(3);
    expect(getBinding(el, 'hover')?.active).toBe(true);
    expect(getBinding(el, 'hover')?.handle).toBeNull();
    expect(scaleOf(el)).toBeCloseTo(1, 3);
    el.setAttribute('data-motion-presence', 'entering');
    await Promise.resolve();
    expect(getBinding(el, 'hover')?.handle).not.toBeNull();
    expect(await until(() => near(scaleOf(el), 1.04) && idle(el))).toBe(true);
    el.removeAttribute('data-motion-presence');
  });

  it('P8: the phase watch is gone once the state has claimed, and once it is unset', async () => {
    const el = element();
    const presence = attached(
      attach(el, { presence: 'st-slide', hover: 'st-lift' }),
    );
    expect(await bound(el, 'hover')).toBe(true);
    await presence.setPresent(true);
    const open = phaseWatchesOf(el);
    const leaving = presence.setPresent(false);
    await frames(3);
    el.dispatchEvent(
      new PointerEvent('pointerenter', {
        pointerType: 'mouse',
        bubbles: false,
      }),
    );
    expect(open()).toHaveLength(1);
    expect(await leaving).toBe('finished');
    expect(await presence.setPresent(true)).toBe('finished');
    expect(await until(() => near(scaleOf(el), 1.04) && idle(el))).toBe(true);
    expect(open()).toHaveLength(0);
    // Set during a later exit and unset before its end: the watch is gone at the unset.
    el.dispatchEvent(
      new PointerEvent('pointerleave', {
        pointerType: 'mouse',
        bubbles: false,
      }),
    );
    const leaving2 = presence.setPresent(false);
    await frames(3);
    el.dispatchEvent(
      new PointerEvent('pointerenter', {
        pointerType: 'mouse',
        bubbles: false,
      }),
    );
    expect(open()).toHaveLength(1);
    el.dispatchEvent(
      new PointerEvent('pointerleave', {
        pointerType: 'mouse',
        bubbles: false,
      }),
    );
    expect(open()).toHaveLength(0);
    expect(await leaving2).toBe('finished');
    vi.restoreAllMocks();
  });

  it('R6: the policy turning reduced during the return of a hover finishes the return at once', async () => {
    const el = element();
    el.style.setProperty('--udx-motion-scale', '4');
    attached(attach(el, { hover: 'st-lift' }));
    expect(await bound(el, 'hover')).toBe(true);
    await userEvent.hover(el);
    expect(await until(() => near(scaleOf(el), 1.04))).toBe(true);
    await userEvent.unhover(el);
    expect(await until(() => getBinding(el, 'hover')?.active === false)).toBe(
      true,
    );
    await frames(2);
    expect(scaleOf(el)).toBeGreaterThan(1.001);
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    await nextFrame();
    expect(scaleOf(el)).toBeCloseTo(1, 3);
    expect(idle(el)).toBe(true);
  });

  it('R7: after release() while its return runs, the policy turning reduced finishes the return at once', async () => {
    const el = element();
    el.style.setProperty('--udx-motion-scale', '4');
    const hover = attached(attach(el, { hover: 'st-lift' }));
    expect(await bound(el, 'hover')).toBe(true);
    await userEvent.hover(el);
    expect(await until(() => near(scaleOf(el), 1.04))).toBe(true);
    await userEvent.unhover(el);
    expect(await until(() => getBinding(el, 'hover')?.active === false)).toBe(
      true,
    );
    await frames(2);
    hover.update({});
    expect(getBinding(el, 'hover')).toBeUndefined();
    expect(scaleOf(el)).toBeGreaterThan(1.001);
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    await nextFrame();
    expect(scaleOf(el)).toBeCloseTo(1, 3);
    expect(idle(el)).toBe(true);
  });

  it('an SVG element takes the pointer for a press and not the keyboard', async () => {
    const namespace = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(namespace, 'svg');
    svg.setAttribute('width', '200');
    svg.setAttribute('height', '120');
    const shape = document.createElementNS(namespace, 'rect');
    shape.setAttribute('width', '200');
    shape.setAttribute('height', '120');
    shape.setAttribute('tabindex', '0');
    svg.append(shape);
    root.append(svg);
    attached(attach(shape, { press: 'st-dip' }));
    expect(await bound(shape, 'press')).toBe(true);
    shape.focus();
    await userEvent.keyboard('{Enter>}');
    expect(getBinding(shape, 'press')?.active).toBe(false);
    await userEvent.keyboard('{/Enter}');
    const pressing = userEvent
      .click(shape, { delay: 600 })
      .then(() => undefined);
    expect(await until(() => getBinding(shape, 'press')?.active === true)).toBe(
      true,
    );
    await pressing;
  });
});

describe('the state tween of the states entry (spec §9.2)', () => {
  defineMotion('st-spring-hover', { keyframes: { scale: 1.12 } });

  it('the states entry installs the spring of held states, and the registry plays with it', async () => {
    const { springStateTween } = await import('../state-entry.js');
    const el = element();
    attached(attach(el, { hover: 'st-spring-hover' }));
    expect(await bound(el, 'hover')).toBe(true);
    expect(stateTween()).toBe(springStateTween);
  });

  /** One frame of 60 Hz, in the spring's own seconds: the time a return is read at, paused there, so that the read is the same under load. */
  const FIRST_FRAME = 1 / 60;

  it.each([1, 4])(
    'at speed %i, a hover paused at 40 percent and left keeps the velocity of its spring, reads no rest frame, and returns at rest with nothing inline',
    async (speed) => {
      const el = element();
      el.style.setProperty('--udx-motion-scale', String(speed));
      attached(attach(el, { hover: 'st-spring-hover' }));
      expect(await bound(el, 'hover')).toBe(true);
      const timing = planTiming(readKeyframes({ scale: 1.12 }), {
        contract: 'state',
        scale: speed,
      }).groups[0].timing;
      if (typeof timing !== 'string')
        throw new Error('a state of a scale has a spring timing');
      const params = springParams(timing, 'expressive');
      // The hover's spring from rest, at `seconds` of its own time.
      const hoverAt = (seconds: number): number =>
        1.12 + springOffset(params, 1 - 1.12, 0, seconds);
      const hoverVelocityAt = (seconds: number): number =>
        springVelocity(params, 1 - 1.12, 0, seconds);
      // The first moment, in its own time, at which the hover is 40 percent of the way to 1.12.
      let at40 = 0;
      while (hoverAt(at40) < 1 + 0.4 * 0.12) at40 += 0.0001;

      await userEvent.hover(el);
      expect(
        await until(
          () =>
            el.getAnimations().length === 1 &&
            typeof el.getAnimations()[0].startTime === 'number',
        ),
      ).toBe(true);
      // About 40 percent: the transition is paused at that moment of its own time, as the spec allows, and left there.
      const hover = el.getAnimations()[0];
      hover.pause();
      hover.currentTime = at40 * 1000 * speed;
      const shown = scaleOf(el);
      expect(shown).toBeCloseTo(hoverAt(at40), 2);
      const velocity = hoverVelocityAt(at40);

      await userEvent.unhover(el);
      // The return is paused at one frame of 60 Hz of its own time, and read there: what is read does not depend on how late the
      // browser's frame comes under load (spec §7).
      const ret = el.getAnimations()[0];
      expect((ret.effect as KeyframeEffect).composite).toBe('add');
      ret.pause();
      ret.currentTime = FIRST_FRAME * 1000 * speed;
      const first = scaleOf(el);
      // Kept: the change of scale over that frame, as a share of the change the spring toward rest makes from the same state over
      // it (spec §9.2).
      const restChange =
        1 + springOffset(params, shown - 1, velocity, FIRST_FRAME) - shown;
      const kept = (first - shown) / restChange;
      expect(kept).toBeGreaterThanOrEqual(0.9);
      expect(first).toBeGreaterThan(1);
      expect(el.style.scale).toBe('');
      ret.play();

      expect(
        await until(
          () => near(scaleOf(el), 1) && el.getAnimations().length === 0,
          600,
        ),
      ).toBe(true);
      expect(el.style.scale).toBe('');
    },
  );

  defineMotion('st-spring-lift', { keyframes: { y: -40 } });
  defineMotion('st-spring-wide', { keyframes: { scaleX: 1.12, scaleY: 1.04 } });
  defineMotion('st-spring-turn', { keyframes: { rotate: '30deg' } });
  defineMotion('st-spring-dim', { keyframes: { opacity: 0.5 } });

  /** The spring a state of these keyframes plays with from rest, as the registry plans it at a motion scale. */
  function stateSpring(keyframe: StyleKeyframe, speed: number): SpringParams {
    const timing = planTiming(readKeyframes(keyframe).slice(), {
      contract: 'state',
      scale: speed,
    }).groups[0].timing;
    if (typeof timing !== 'string')
      throw new Error('a state of a spring property has a spring timing');
    return springParams(timing, 'expressive');
  }

  /** The first time, in the spring's own seconds, at which a spring from rest is 40 percent of the way to its target. */
  function timeAt40(params: SpringParams): number {
    let at40 = 0;
    while (springOffset(params, 1, 0, at40) > 0.6) at40 += 0.0001;
    return at40;
  }

  /**
   * Starts a hover of `el` and pauses it at `seconds` of the spring's own time: the animation's time is those seconds times 1000 and
   * the motion scale.
   * @param el - The element hovered.
   * @param seconds - The spring's own time at which the hover is paused.
   * @param speed - The motion scale the hover plays at.
   * @param underlying - The animations of the element that are not the hover.
   * @returns The hover's transition, paused.
   */
  async function hoverPausedAt(
    el: HTMLElement,
    seconds: number,
    speed: number,
    underlying: Animation[] = [],
  ): Promise<Animation> {
    await userEvent.hover(el);
    const hovers = () =>
      el.getAnimations().filter((animation) => !underlying.includes(animation));
    expect(
      await until(
        () =>
          hovers().length === 1 && typeof hovers()[0].startTime === 'number',
      ),
    ).toBe(true);
    const hover = hovers()[0];
    hover.pause();
    hover.currentTime = seconds * 1000 * speed;
    return hover;
  }

  /**
   * One hop on every axis of a state (spec §9.2, point 3), at speed 1: a hover paused at 40 percent of its way, a leave, and the first frame
   * of the return. Each axis is read against the analytic continuation of the spring from the value and the velocity the hover was paused at.
   * @param el - The element hovered.
   * @param params - The spring of the state.
   * @param axes - How each axis is read, the rest it returns to and the target of the hover.
   * @returns Kept, one per axis: the change of the first frame over the change the spring alone makes from the same state.
   */
  /**
   * The moments, in the spring's own seconds, a first frame may show. The timeline and the start of an animation are read to the
   * millisecond where the engine reduces the precision of its clock (WebKit gives whole milliseconds), while the value shown follows
   * the unrounded time: the elapsed time is then known to a millisecond either way, which over a frame of 16 ms moves the change a
   * spring makes by about 6 percent. Where the clock is finer than a millisecond, the elapsed time is taken as read.
   * @param time - The time of the frame, on the document timeline.
   * @param origin - The start time of the animation.
   * @param speed - The time scale of the element.
   * @returns The bounds of the elapsed time, in seconds of the spring.
   */
  function elapsedBounds(
    time: number,
    origin: number,
    speed: number,
  ): number[] {
    const precision =
      Number.isInteger(time) && Number.isInteger(origin) ? 1 : 0;
    return [-precision, 0, precision].map(
      (offset) => (time - origin + offset) / 1000 / speed,
    );
  }

  async function hopKept(
    el: HTMLElement,
    params: SpringParams,
    axes: { read: () => number[]; rest: number[]; target: number[] },
  ): Promise<number[]> {
    const at40 = timeAt40(params);
    await hoverPausedAt(el, at40, 1);
    const shown = axes.read();
    const velocity = axes.rest.map((rest, axis) =>
      springVelocity(params, rest - axes.target[axis], 0, at40),
    );
    await userEvent.unhover(el);
    await nextFrame();
    const time = Number(document.timeline.currentTime);
    const first = axes.read();
    const origin = el.getAnimations()[0].startTime;
    if (typeof origin !== 'number')
      throw new Error('the return is not running');
    return axes.rest.map((rest, axis) =>
      Math.max(
        ...elapsedBounds(time, origin, 1).map(
          (seconds) =>
            (first[axis] - shown[axis]) /
            (rest +
              springOffset(
                params,
                shown[axis] - rest,
                velocity[axis],
                seconds,
              ) -
              shown[axis]),
        ),
      ),
    );
  }

  /** The two scale axes an element shows now: 1 on each where the stylesheet sets none. */
  function scalesOf(el: Element): number[] {
    const value = getComputedStyle(el).scale;
    if (value === 'none') return [1, 1];
    const [x, y = x] = value.split(' ');
    return [Number.parseFloat(x), Number.parseFloat(y)];
  }

  /** The vertical translation an element shows now: 0 where it sets none. */
  function translateYOf(el: Element): number {
    const value = getComputedStyle(el).translate;
    if (value === 'none') return 0;
    const [, y = '0px'] = value.split(' ');
    return Number.parseFloat(y);
  }

  it.each([1, 4])(
    'at speed %i, a hover, a leave and a hover again chain on the spring: the return is a live end that follows the analytic spring, and the second hover keeps its velocity',
    async (speed) => {
      const el = element();
      el.style.setProperty('--udx-motion-scale', String(speed));
      attached(attach(el, { hover: 'st-spring-hover' }));
      expect(await bound(el, 'hover')).toBe(true);
      const params = stateSpring({ scale: 1.12 }, speed);
      const at40 = timeAt40(params);
      await hoverPausedAt(el, at40, speed);
      const s1 = scaleOf(el);
      const v1 = springVelocity(params, 1 - 1.12, 0, at40);

      await userEvent.unhover(el);
      const ret = el.getAnimations()[0];
      expect((ret.effect as KeyframeEffect).composite).toBe('add');
      await nextFrame();
      // The first moment, in the spring's own seconds, at which the return is 40 percent of the way back to rest.
      const back = 1 + 0.6 * (s1 - 1);
      let t2 = 0;
      while (1 + springOffset(params, s1 - 1, v1, t2) > back) t2 += 0.0001;
      ret.pause();
      ret.currentTime = t2 * 1000 * speed;
      expect(scaleOf(el)).toBeCloseTo(
        1 + springOffset(params, s1 - 1, v1, t2),
        3,
      );
      const s2 = scaleOf(el);
      const v2 = springVelocity(params, s1 - 1, v1, t2);

      await userEvent.hover(el);
      await nextFrame();
      const time = Number(document.timeline.currentTime);
      const origin = el.getAnimations()[0].startTime;
      if (typeof origin !== 'number')
        throw new Error('the second hover is not running');
      const first = scaleOf(el);
      const kept = Math.max(
        ...elapsedBounds(time, origin, speed).map(
          (seconds) =>
            (first - s2) /
            (1.12 + springOffset(params, s2 - 1.12, v2, seconds) - s2),
        ),
      );
      expect(kept).toBeGreaterThanOrEqual(0.9);

      await userEvent.unhover(el);
      expect(
        await until(
          () => near(scaleOf(el), 1) && el.getAnimations().length === 0,
          600,
        ),
      ).toBe(true);
      expect(el.style.scale).toBe('');
    },
  );

  it('a lift on translate, paused at 40 percent and left, keeps the velocity of its spring on the first frame of the return', async () => {
    const el = element();
    attached(attach(el, { hover: 'st-spring-lift' }));
    expect(await bound(el, 'hover')).toBe(true);
    const [kept] = await hopKept(el, stateSpring({ y: -40 }, 1), {
      read: () => [translateYOf(el)],
      rest: [0],
      target: [-40],
    });
    expect(kept).toBeGreaterThanOrEqual(0.9);
    expect(el.style.translate).toBe('');
  });

  it('a scale of two axes, paused at 40 percent and left, keeps the velocity of each axis on the first frame of the return', async () => {
    const el = element();
    attached(attach(el, { hover: 'st-spring-wide' }));
    expect(await bound(el, 'hover')).toBe(true);
    const kept = await hopKept(
      el,
      stateSpring({ scaleX: 1.12, scaleY: 1.04 }, 1),
      { read: () => scalesOf(el), rest: [1, 1], target: [1.12, 1.04] },
    );
    for (const value of kept) expect(value).toBeGreaterThanOrEqual(0.9);
    expect(el.style.scale).toBe('');
  });

  it('a return of scale follows a rest that a class changes during it, and ends at the new rest with nothing inline', async () => {
    const style = document.createElement('style');
    style.textContent = '.st-rest-high { scale: 1.2; }';
    document.head.append(style);
    styles.push(style);
    const el = element();
    attached(attach(el, { hover: 'st-spring-hover' }));
    expect(await bound(el, 'hover')).toBe(true);
    const params = stateSpring({ scale: 1.12 }, 1);
    const at40 = timeAt40(params);
    await hoverPausedAt(el, at40, 1);
    const s1 = scaleOf(el);
    const v1 = springVelocity(params, 1 - 1.12, 0, at40);
    await userEvent.unhover(el);
    const ret = el.getAnimations()[0];
    expect(await until(() => Number(ret.currentTime) >= 100)).toBe(true);
    el.classList.add('st-rest-high');
    await frames(2);
    // The rest is 1.2 from now on; the return keeps its ratio to the rest it left, and the browser multiplies the two.
    const t = Number(ret.currentTime) / 1000;
    const shown = scaleOf(el);
    expect(shown).toBeCloseTo(
      1.2 * (1 + springOffset(params, s1 - 1, v1, t)),
      3,
    );
    expect(await until(() => el.getAnimations().length === 0, 600)).toBe(true);
    expect(scaleOf(el)).toBeCloseTo(1.2, 3);
    expect(el.style.scale).toBe('');
  });

  it('a return of scale above a lower animation of scale, sought further, follows it: the underlying scale times the ratio of the return', async () => {
    const el = element();
    const control = element();
    const keyframes = [{ scale: '1' }, { scale: '2' }];
    const lower = el.animate(keyframes, {
      duration: 1000,
      easing: 'linear',
      fill: 'both',
    });
    const underlying = control.animate(keyframes, {
      duration: 1000,
      easing: 'linear',
      fill: 'both',
    });
    lower.pause();
    underlying.pause();
    attached(attach(el, { hover: 'st-spring-hover' }));
    expect(await bound(el, 'hover')).toBe(true);
    const params = stateSpring({ scale: 1.12 }, 1);
    const at40 = timeAt40(params);
    await hoverPausedAt(el, at40, 1, [lower]);
    const s1 = scaleOf(el);
    const v1 = springVelocity(params, 1 - 1.12, 0, at40);
    await userEvent.unhover(el);
    const ret = el.getAnimations().find((animation) => animation !== lower);
    if (ret === undefined) throw new Error('the return is not running');
    expect((ret.effect as KeyframeEffect).composite).toBe('add');
    expect(await until(() => Number(ret.currentTime) >= 100)).toBe(true);
    lower.currentTime = 500;
    underlying.currentTime = 500;
    await frames(2);
    const t = Number(ret.currentTime) / 1000;
    const shown = scaleOf(el);
    const base = scaleOf(control);
    expect(base).toBeCloseTo(1.5, 3);
    expect(
      Math.abs(shown - base * (1 + springOffset(params, s1 - 1, v1, t))),
    ).toBeLessThanOrEqual(NO_JUMP.referenceScale);
    expect(
      await until(
        () => el.getAnimations().every((animation) => animation === lower),
        600,
      ),
    ).toBe(true);
    expect(scaleOf(el)).toBeCloseTo(1.5, 3);
    expect(el.style.scale).toBe('');
  });

  it('a return of translate above a lower animation of translate, sought further, follows it: the underlying offset plus the offset of the return', async () => {
    const el = element();
    const control = element();
    const keyframes = [{ translate: '0px 0px' }, { translate: '0px 100px' }];
    const lower = el.animate(keyframes, {
      duration: 1000,
      easing: 'linear',
      fill: 'both',
    });
    const underlying = control.animate(keyframes, {
      duration: 1000,
      easing: 'linear',
      fill: 'both',
    });
    lower.pause();
    underlying.pause();
    attached(attach(el, { hover: 'st-spring-lift' }));
    expect(await bound(el, 'hover')).toBe(true);
    const params = stateSpring({ y: -40 }, 1);
    const at40 = timeAt40(params);
    await hoverPausedAt(el, at40, 1, [lower]);
    const s1 = translateYOf(el);
    const v1 = springVelocity(params, 0 - -40, 0, at40);
    await userEvent.unhover(el);
    const ret = el.getAnimations().find((animation) => animation !== lower);
    if (ret === undefined) throw new Error('the return is not running');
    expect((ret.effect as KeyframeEffect).composite).toBe('add');
    expect(await until(() => Number(ret.currentTime) >= 100)).toBe(true);
    lower.currentTime = 500;
    underlying.currentTime = 500;
    await frames(2);
    const t = Number(ret.currentTime) / 1000;
    const shown = translateYOf(el);
    const base = translateYOf(control);
    expect(base).toBeCloseTo(50, 3);
    expect(
      Math.abs(shown - (base + springOffset(params, s1, v1, t))),
    ).toBeLessThanOrEqual(NO_JUMP.referencePx);
    expect(
      await until(
        () => el.getAnimations().every((animation) => animation === lower),
        600,
      ),
    ).toBe(true);
    expect(translateYOf(el)).toBeCloseTo(50, 3);
    expect(el.style.translate).toBe('');
  });

  it('hover, leave, hover, leave: the element and a twin on the same tween show the same values frame by frame, and nothing is left inline', async () => {
    const el = element();
    const twin = element();
    attached(attach(el, { hover: 'st-spring-hover' }));
    expect(await bound(el, 'hover')).toBe(true);
    const tween = stateTween();
    if (tween === undefined)
      throw new Error('the states entry has not installed its tween');
    // The twin is played as the registry plays the element: each start of the hover goes through the same tween, in the same task.
    let replaced: { handle: MotionHandle; timing: Timing } | undefined;
    el.addEventListener('motion-start', (event) => {
      if (event.detail.trigger !== 'hover') return;
      const target = event.detail.phase === 'enter' ? 1.12 : 1;
      const from = scaleOf(twin);
      const timing = planTiming(readKeyframes({ scale: target }), {
        contract: 'state',
        scale: 1,
      }).groups[0].timing;
      replaced?.handle.cancel();
      const handle = tween({
        element: twin,
        keyframes: [{ scale: from }, { scale: target }],
        timing,
        delay: 0,
        scale: 1,
        ...(replaced !== undefined && { interrupted: replaced }),
      });
      replaced = handle === undefined ? undefined : { handle, timing };
      void handle?.finished.then((result) => {
        if (result === 'finished' && replaced?.handle === handle)
          replaced = undefined;
      });
    });
    const count = 240;
    const driving = (async () => {
      await userEvent.hover(el);
      await frames(30);
      await userEvent.unhover(el);
      await frames(12);
      await userEvent.hover(el);
      await frames(30);
      await userEvent.unhover(el);
    })();
    const { samples, reference } = await sampleWithTwin(
      () => scaleOf(el),
      () => scaleOf(twin),
      count,
    );
    await driving;
    expectNoJump(samples, 'scale', reference);
    expect(await until(() => el.getAnimations().length === 0, 600)).toBe(true);
    expect(el.style.scale).toBe('');
  });

  it.each([
    ['st-spring-turn', 'rotate', ['none', '0deg']],
    ['st-spring-dim', 'opacity', ['1']],
  ])(
    'a return of %s declines to candidate A: no animation adds an offset, and the element ends at rest with nothing inline',
    async (motion, property, rest) => {
      const el = element();
      attached(attach(el, { hover: motion }));
      expect(await bound(el, 'hover')).toBe(true);
      await userEvent.hover(el);
      expect(await until(() => el.getAnimations().length > 0 && idle(el))).toBe(
        true,
      );
      await userEvent.unhover(el);
      for (
        let frame = 0;
        frame < 600 && el.getAnimations().length > 0;
        frame++
      ) {
        expect(
          el
            .getAnimations()
            .every(
              (animation) =>
                (animation.effect as KeyframeEffect | null)?.composite !==
                'add',
            ),
        ).toBe(true);
        await nextFrame();
      }
      expect(el.getAnimations()).toHaveLength(0);
      expect(rest).toContain(
        getComputedStyle(el)[property as 'rotate' | 'opacity'],
      );
      expect(el.style.getPropertyValue(property)).toBe('');
    },
  );
});

describe('hold: false, the event form of a state (spec §3.4, H1)', () => {
  it('H1: hover with hold false plays once per enter and ends at rest', async () => {
    const el = element();
    attached(attach(el, { hover: { motion: 'st-shake', hold: false } }));
    expect(await bound(el, 'hover')).toBe(true);
    expect(getBinding(el, 'hover')?.contract).toBe('event');
    const log = eventsOf(el);

    await userEvent.hover(el);
    expect(
      await until(() => log.some((entry) => entry[0] === 'motion-end')),
    ).toBe(true);
    expect(getComputedStyle(el).translate).toBe('none');
    expect(el.getAnimations()).toHaveLength(0);

    await userEvent.unhover(el);
    await frames(5);
    await userEvent.hover(el);
    expect(
      await until(
        () => log.filter((entry) => entry[0] === 'motion-end').length === 2,
      ),
    ).toBe(true);
    expect(getComputedStyle(el).translate).toBe('none');
    expect(el.getAnimations()).toHaveLength(0);
    expect(log.map((entry) => [entry[0], entry[1], entry[2]])).toEqual([
      ['motion-start', 'hover', 'enter'],
      ['motion-end', 'hover', 'enter'],
      ['motion-start', 'hover', 'enter'],
      ['motion-end', 'hover', 'enter'],
    ]);
  });

  it('H1: leaving half-way plays nothing and stops nothing', async () => {
    const el = element();
    attached(attach(el, { hover: { motion: 'st-shake', hold: false } }));
    expect(await bound(el, 'hover')).toBe(true);
    const log = eventsOf(el);

    await userEvent.hover(el);
    expect(await until(() => log.length === 1)).toBe(true);
    await frames(3);
    await userEvent.unhover(el);
    expect(
      await until(() => log.some((entry) => entry[0] === 'motion-end')),
    ).toBe(true);
    expect(log.map((entry) => [entry[0], entry[1], entry[2]])).toEqual([
      ['motion-start', 'hover', 'enter'],
      ['motion-end', 'hover', 'enter'],
    ]);
    expect(log[1][3]).toBe('finished');
    expect(getComputedStyle(el).translate).toBe('none');
  });

  it('H1: an element hovered at attach plays nothing', async () => {
    const el = element();
    await userEvent.hover(el);
    const log = eventsOf(el);
    attached(attach(el, { hover: { motion: 'st-shake', hold: false } }));
    expect(await bound(el, 'hover')).toBe(true);
    await frames(10);
    expect(log).toEqual([]);
    expect(el.getAnimations()).toHaveLength(0);
    expect(getComputedStyle(el).translate).toBe('none');
  });

  it('H1: a defined state with hold false plays at level 8', async () => {
    const el = element();
    attached(
      attach(el, {
        triggers: { 'st-ping': { motion: 'st-shake', hold: false } },
      }),
    );
    expect(await bound(el, 'st-ping')).toBe(true);
    expect(getBinding(el, 'st-ping')?.contract).toBe('event');
    el.dispatchEvent(new Event('st-ping-on'));
    expect(
      claimsOf(el)
        .claims()
        .map((view) => [view.source, view.level]),
    ).toContainEqual(['st-ping', 8]);
    el.dispatchEvent(new Event('st-ping-off'));
    expect(await until(() => el.getAnimations().length === 0)).toBe(true);
    expect(getComputedStyle(el).translate).toBe('none');
  });

  it('H1: reduced motion plays nothing', async () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const el = element();
    attached(attach(el, { hover: { motion: 'st-shake', hold: false } }));
    expect(await bound(el, 'hover')).toBe(true);
    const log = eventsOf(el);
    await userEvent.hover(el);
    expect(await until(() => log.length === 2)).toBe(true);
    expect(el.getAnimations()).toHaveLength(0);
    expect(getComputedStyle(el).translate).toBe('none');
  });

  it('H1: a motion that ends away from rest is reported', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const el = element();
    attached(attach(el, { hover: { motion: 'st-away', hold: false } }));
    expect(await bound(el, 'hover')).toBe(true);
    const log = eventsOf(el);
    await userEvent.hover(el);
    expect(
      await until(() => log.some((entry) => entry[0] === 'motion-end')),
    ).toBe(true);
    expect(
      warn.mock.calls
        .map(([message]) => String(message))
        .filter((message) => message.includes('ends away from rest')),
    ).toHaveLength(1);
    warn.mockRestore();
  });

  it('changing hold on an attachment attaches the trigger again: a new binding, and the held motion returns', async () => {
    const el = element();
    const attachment = attached(
      attach(el, { hover: { motion: 'st-lift', hold: true } }),
    );
    expect(await bound(el, 'hover')).toBe(true);
    const held = getBinding(el, 'hover');
    expect(held?.contract).toBe('state');
    await userEvent.hover(el);
    expect(await until(() => near(scaleOf(el), 1.04))).toBe(true);

    attachment.update({ hover: { motion: 'st-lift', hold: false } });
    expect(getBinding(el, 'hover')).not.toBe(held);
    expect(getBinding(el, 'hover')?.contract).toBe('event');
    expect(await until(() => near(scaleOf(el), 1))).toBe(true);
  });
});
