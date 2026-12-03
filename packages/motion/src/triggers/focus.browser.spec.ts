import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { attach, getBinding, type Attachment } from '../attach.js';
import { claimsOf } from '../claims.js';
import { defineMotion } from '../define-motion.js';
import '../engine-entry.js';
import { expectNoJump, sampleFrames } from '../test-utils/no-jump.js';

// The first case of this file that binds a focus meets a cold states entry: the cases wait for it with `bound`.

defineMotion('fo-focus', { keyframes: { scale: 1.04 } });
defineMotion('fo-hover', { keyframes: { scale: 1.1 } });
defineMotion('fo-press', { keyframes: { scale: 0.96 } });

let root: HTMLElement;
let parking: HTMLElement;
const made: Attachment[] = [];

/** Keeps an attachment the test made, so that it is detached after the test. */
function attached<T extends Attachment>(attachment: T): T {
  made.push(attachment);
  return attachment;
}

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
  document.documentElement.removeAttribute('data-motion-policy');
  root.remove();
});

/** A 200 by 120 px element under the root, focusable so that the keyboard reaches it. */
function element(tag = 'article'): HTMLElement {
  const el = document.createElement(tag);
  el.tabIndex = 0;
  el.style.display = 'block';
  el.style.width = '200px';
  el.style.height = '120px';
  root.append(el);
  return el;
}

/** A button under the root: focus moves from it to the element of a test, by Tab or by script. */
function helper(): HTMLButtonElement {
  const button = document.createElement('button');
  button.textContent = 'Before';
  root.append(button);
  return button;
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

/** Frames until the trigger `name` on the element is bound, which waits for the states entry to land. */
const bound = (el: Element, name: string): Promise<boolean> =>
  until(() => getBinding(el, name) !== undefined);

/** The pointer the press of a test is held with: `userEvent` has no pointer held across steps, so it is dispatched by hand. */
const PRESS_POINTER = 7;

/** A primary mouse pointer goes down on the element, and starts its press. */
function pointerDown(el: Element): void {
  el.dispatchEvent(
    new PointerEvent('pointerdown', {
      pointerType: 'mouse',
      isPrimary: true,
      button: 0,
      pointerId: PRESS_POINTER,
      bubbles: true,
    }),
  );
}

/** The primary mouse pointer goes up, and ends the press. */
function pointerUp(): void {
  window.dispatchEvent(
    new PointerEvent('pointerup', {
      pointerType: 'mouse',
      isPrimary: true,
      button: 0,
      pointerId: PRESS_POINTER,
      bubbles: true,
    }),
  );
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

describe('focus, on :focus-visible (spec §3.2, F1 to F3)', () => {
  it('F1: Tab to a link holds the frame, and a mouse click on it holds nothing', async () => {
    const link = document.createElement('a');
    link.href = '#focus-link';
    link.textContent = 'Docs';
    link.style.display = 'inline-block';
    link.addEventListener('click', (event) => event.preventDefault());
    root.append(link);
    attached(attach(link, { focus: 'fo-focus' }));
    expect(await bound(link, 'focus')).toBe(true);

    await userEvent.tab();
    expect(document.activeElement).toBe(link);
    expect(await until(() => near(scaleOf(link), 1.04))).toBe(true);
    expect(getBinding(link, 'focus')?.active).toBe(true);
    expect(link.style.scale).toBe('');

    link.blur();
    expect(await until(() => link.getAnimations().length === 0)).toBe(true);
    expect(scaleOf(link)).toBeCloseTo(1, 3);

    await userEvent.click(link);
    expect(document.activeElement).toBe(link);
    await frames(20);
    expect(scaleOf(link)).toBeCloseTo(1, 3);
    expect(getBinding(link, 'focus')?.active).toBe(false);
    expect(link.getAnimations()).toHaveLength(0);
  });

  it('F2: with within, focus moving between two children holds the frame throughout', async () => {
    const group = document.createElement('fieldset');
    group.style.display = 'block';
    group.style.width = '240px';
    const first = document.createElement('input');
    const second = document.createElement('input');
    group.append(first, second);
    root.append(group);
    attached(attach(group, { focus: { motion: 'fo-focus', within: true } }));
    expect(await bound(group, 'focus')).toBe(true);

    const log = eventsOf(group);
    await userEvent.tab();
    expect(document.activeElement).toBe(first);
    // The enter of the hold ends once its spring has settled: the frames read after it are the held frame.
    expect(
      await until(() => log.some((entry) => entry[0] === 'motion-end')),
    ).toBe(true);
    const settled = log.length;

    await userEvent.tab();
    expect(document.activeElement).toBe(second);
    const shown = await sampleFrames(() => scaleOf(group), 20);
    expect(shown.every((sample) => near(sample.value, 1.04))).toBe(true);
    expect(getBinding(group, 'focus')?.active).toBe(true);
    expect(log.slice(settled).filter((entry) => entry[2] === 'exit')).toEqual(
      [],
    );
  });

  it('F2: with within, focus leaving the group ends the state', async () => {
    const group = document.createElement('fieldset');
    group.style.display = 'block';
    group.style.width = '240px';
    const input = document.createElement('input');
    group.append(input);
    root.append(group);
    const outside = helper();
    attached(attach(group, { focus: { motion: 'fo-focus', within: true } }));
    expect(await bound(group, 'focus')).toBe(true);

    await userEvent.tab();
    expect(document.activeElement).toBe(input);
    expect(await until(() => near(scaleOf(group), 1.04))).toBe(true);
    outside.focus();
    expect(getBinding(group, 'focus')?.active).toBe(false);
    expect(await until(() => group.getAnimations().length === 0)).toBe(true);
    expect(scaleOf(group)).toBeCloseTo(1, 3);
  });

  it('F2: with within, focus on a child in a shadow tree holds the state, and its leaving ends it', async () => {
    const host = document.createElement('div');
    root.append(host);
    const shadow = host.attachShadow({ mode: 'open' });
    const group = document.createElement('fieldset');
    group.style.display = 'block';
    group.style.width = '240px';
    const input = document.createElement('input');
    group.append(input);
    shadow.append(group);
    const outside = helper();
    attached(attach(group, { focus: { motion: 'fo-focus', within: true } }));
    expect(await bound(group, 'focus')).toBe(true);

    await userEvent.tab();
    // The document reports the host as its active element: the focus is the shadow root's.
    expect(document.activeElement).toBe(host);
    expect(shadow.activeElement).toBe(input);
    expect(getBinding(group, 'focus')?.active).toBe(true);
    expect(await until(() => near(scaleOf(group), 1.04))).toBe(true);
    outside.focus();
    expect(getBinding(group, 'focus')?.active).toBe(false);
    expect(await until(() => group.getAnimations().length === 0)).toBe(true);
    expect(scaleOf(group)).toBeCloseTo(1, 3);
  });

  it('F2: with within, a focused child removed from the group ends the state', async () => {
    const group = document.createElement('fieldset');
    group.style.display = 'block';
    group.style.width = '240px';
    const first = document.createElement('input');
    const second = document.createElement('input');
    group.append(first, second);
    root.append(group);
    attached(attach(group, { focus: { motion: 'fo-focus', within: true } }));
    expect(await bound(group, 'focus')).toBe(true);

    await userEvent.tab();
    expect(document.activeElement).toBe(first);
    expect(await until(() => near(scaleOf(group), 1.04))).toBe(true);
    // The focus is lost with the child, and no focusout names the group: the state ends all the same.
    first.remove();
    expect(
      await until(() => getBinding(group, 'focus')?.active === false),
    ).toBe(true);
    expect(await until(() => group.getAnimations().length === 0)).toBe(true);
    expect(scaleOf(group)).toBeCloseTo(1, 3);
  });

  it('F2: a focused element removed from the page ends its own state', async () => {
    const el = element();
    attached(attach(el, { focus: 'fo-focus' }));
    expect(await bound(el, 'focus')).toBe(true);
    await userEvent.tab();
    expect(document.activeElement).toBe(el);
    expect(await until(() => near(scaleOf(el), 1.04))).toBe(true);
    el.remove();
    expect(await until(() => getBinding(el, 'focus')?.active === false)).toBe(
      true,
    );
  });

  it('an element focused at attach holds at once', async () => {
    const el = element();
    await userEvent.tab();
    expect(document.activeElement).toBe(el);
    attached(attach(el, { focus: 'fo-focus' }));
    expect(await bound(el, 'focus')).toBe(true);
    expect(getBinding(el, 'focus')?.active).toBe(true);
    expect(await until(() => near(scaleOf(el), 1.04))).toBe(true);
  });

  it('reduced motion shows the end frame at once, with no animation running', async () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const el = element();
    attached(attach(el, { focus: 'fo-focus' }));
    expect(await bound(el, 'focus')).toBe(true);
    await userEvent.tab();
    expect(getBinding(el, 'focus')?.active).toBe(true);
    expect(scaleOf(el)).toBeCloseTo(1.04, 3);
    expect(
      el
        .getAnimations()
        .every((animation) => animation.playState === 'finished'),
    ).toBe(true);
  });

  it('getAnimations() is empty after detach, and nothing is left inline', async () => {
    const el = element();
    const attachment = attached(attach(el, { focus: 'fo-focus' }));
    expect(await bound(el, 'focus')).toBe(true);
    await userEvent.tab();
    expect(await until(() => near(scaleOf(el), 1.04))).toBe(true);
    attachment.detach();
    expect(await until(() => el.getAnimations().length === 0)).toBe(true);
    expect(el.style.scale).toBe('');
    expect(scaleOf(el)).toBeCloseTo(1, 3);
  });

  // Each order starts the hover, the focus and the press in turn. A focus is a keyboard focus (Tab from the helper button), a press
  // a primary pointer held on the element, and a hover the pointer over it. The top is the press, then the focus, then the hover.
  const ORDERS = [
    ['hover', 'focus', 'press'],
    ['hover', 'press', 'focus'],
    ['focus', 'hover', 'press'],
    ['focus', 'press', 'hover'],
    ['press', 'hover', 'focus'],
    ['press', 'focus', 'hover'],
  ] as const;

  for (const order of ORDERS) {
    it(`F3: hover, focus and press on scale, started as ${order.join(', then ')}: the top is press, then focus, then hover`, async () => {
      const before = helper();
      const el = element();
      attached(
        attach(el, { hover: 'fo-hover', focus: 'fo-focus', press: 'fo-press' }),
      );
      expect(await bound(el, 'press')).toBe(true);

      for (const step of order) {
        if (step === 'hover') await userEvent.hover(el);
        if (step === 'focus') {
          before.focus();
          await userEvent.tab();
        }
        if (step === 'press') pointerDown(el);
      }
      expect(await until(() => near(scaleOf(el), 0.96))).toBe(true);
      await frames(20);
      expect(scaleOf(el)).toBeCloseTo(0.96, 3);
      expect(
        claimsOf(el)
          .claims()
          .map((view) => [view.source, view.level]),
      ).toEqual(
        expect.arrayContaining([
          ['press', 7],
          ['focus', 6],
          ['hover', 5],
        ]),
      );

      // Each release returns to the next state from the value shown: read in the task of the release, the scale is still the pressed one.
      const pressed = scaleOf(el);
      pointerUp();
      expectNoJump([{ t: 0, value: scaleOf(el) }], 'scale', [
        { t: 0, value: pressed },
      ]);
      expect(await until(() => near(scaleOf(el), 1.04))).toBe(true);

      before.focus();
      expect(await until(() => near(scaleOf(el), 1.1))).toBe(true);

      await userEvent.unhover(el);
      expect(await until(() => el.getAnimations().length === 0)).toBe(true);
      expect(scaleOf(el)).toBeCloseTo(1, 3);
      expect(el.style.scale).toBe('');
    });
  }
});

describe('hold: false, the event form of a focus and of a press (spec §3.4)', () => {
  it('focus with hold false plays once per focus, and nothing holds', async () => {
    const outside = helper();
    const el = element();
    attached(attach(el, { focus: { motion: 'fo-focus', hold: false } }));
    expect(await bound(el, 'focus')).toBe(true);
    expect(getBinding(el, 'focus')?.contract).toBe('event');
    const log = eventsOf(el);

    outside.focus();
    await userEvent.tab();
    expect(document.activeElement).toBe(el);
    expect(
      await until(() => log.some((entry) => entry[0] === 'motion-end')),
    ).toBe(true);
    expect(scaleOf(el)).toBeCloseTo(1, 3);
    expect(el.getAnimations()).toHaveLength(0);

    outside.focus();
    await userEvent.tab();
    expect(
      await until(
        () => log.filter((entry) => entry[0] === 'motion-end').length === 2,
      ),
    ).toBe(true);
    expect(log.map((entry) => [entry[0], entry[1], entry[2]])).toEqual([
      ['motion-start', 'focus', 'enter'],
      ['motion-end', 'focus', 'enter'],
      ['motion-start', 'focus', 'enter'],
      ['motion-end', 'focus', 'enter'],
    ]);
    expect(scaleOf(el)).toBeCloseTo(1, 3);
  });

  it('an element focused at attach plays nothing', async () => {
    const el = element();
    await userEvent.tab();
    expect(document.activeElement).toBe(el);
    const log = eventsOf(el);
    attached(attach(el, { focus: { motion: 'fo-focus', hold: false } }));
    expect(await bound(el, 'focus')).toBe(true);
    await frames(10);
    expect(log).toEqual([]);
    expect(el.getAnimations()).toHaveLength(0);
    expect(scaleOf(el)).toBeCloseTo(1, 3);
  });

  it('press with hold false plays once per press, and nothing holds while the pointer stays down', async () => {
    const el = element();
    attached(attach(el, { press: { motion: 'fo-press', hold: false } }));
    expect(await bound(el, 'press')).toBe(true);
    expect(getBinding(el, 'press')?.contract).toBe('event');
    const log = eventsOf(el);

    pointerDown(el);
    expect(
      await until(() => log.some((entry) => entry[0] === 'motion-end')),
    ).toBe(true);
    expect(scaleOf(el)).toBeCloseTo(1, 3);
    pointerUp();
    await frames(5);
    expect(log.map((entry) => [entry[0], entry[1], entry[2]])).toEqual([
      ['motion-start', 'press', 'enter'],
      ['motion-end', 'press', 'enter'],
    ]);
    expect(el.getAnimations()).toHaveLength(0);
  });

  it('hold toggled by update re-attaches the focus, and its contract follows', async () => {
    const el = element();
    const attachment = attached(
      attach(el, { focus: { motion: 'fo-focus', hold: true } }),
    );
    expect(await bound(el, 'focus')).toBe(true);
    await userEvent.tab();
    expect(await until(() => near(scaleOf(el), 1.04))).toBe(true);
    const held = getBinding(el, 'focus');
    expect(held?.contract).toBe('state');

    // Without the hold, the focus it finds plays nothing: the hold gives way at once.
    attachment.update({ focus: { motion: 'fo-focus', hold: false } });
    expect(getBinding(el, 'focus')).not.toBe(held);
    expect(getBinding(el, 'focus')?.contract).toBe('event');
    // The release of the hold settles with its own motion: its scale is read once the animation has ended.
    expect(await until(() => el.getAnimations().length === 0)).toBe(true);
    expect(scaleOf(el)).toBeCloseTo(1, 3);

    attachment.update({ focus: { motion: 'fo-focus', hold: true } });
    expect(getBinding(el, 'focus')?.contract).toBe('state');
    expect(await until(() => near(scaleOf(el), 1.04))).toBe(true);
  });
});
