import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { attach, getBinding, type Attachment } from '../attach.js';
import { defineMotion } from '../define-motion.js';
import '../index.js';

// A hover plays only when the browser says a pointer is over the element (spec §3.2, `hover`; README, "Hover, focus and press"):
// at bind, by `:hover`; afterwards, by `pointerenter`. These cases guard the bind: a pointer elsewhere plays nothing, and an
// element under the pointer holds the hover, as the model says. Playwright's pointer starts at the origin of the page, so an element
// that covers the origin is under it even when no test has moved the pointer.

defineMotion('hb-lift', { keyframes: { scale: 1.04 } });

const made: Attachment[] = [];
const boxes: HTMLElement[] = [];

/** A fixed box on the page, removed after the test. */
function box(css: string): HTMLElement {
  const el = document.createElement('div');
  el.style.cssText = `position: fixed; ${css}`;
  document.body.append(el);
  boxes.push(el);
  return el;
}

/** Moves the pointer onto a small box at `left`, `top`, then removes the box: the pointer rests there over nothing. */
async function pointerAt(left: number, top: number): Promise<void> {
  const dot = box(`left: ${left}px; top: ${top}px; width: 4px; height: 4px;`);
  await userEvent.hover(dot);
  dot.remove();
}

/** The hover motions and pointer entries an element receives from now on. */
function eventsOf(el: Element): string[] {
  const log: string[] = [];
  el.addEventListener('pointerenter', () => log.push('pointerenter'));
  for (const type of ['motion-start', 'motion-end'] as const)
    el.addEventListener(type, (event) => {
      if ((event as CustomEvent).detail.trigger === 'hover') log.push(type);
    });
  return log;
}

const nextFrame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/** Waits `count` frames, long enough for the states entry to land and for a hover to start. */
async function frames(count = 30): Promise<void> {
  for (let frame = 0; frame < count; frame++) await nextFrame();
}

/** Whether the element shows the hover: its binding is active and its scale is the motion's. */
const holds = (el: HTMLElement): boolean =>
  getBinding(el, 'hover')?.active === true &&
  getComputedStyle(el).scale === '1.04';

afterEach(() => {
  for (const attachment of made.splice(0)) attachment.detach();
  for (const el of boxes.splice(0)) el.remove();
});

describe('a hover bound with the pointer elsewhere plays nothing', () => {
  it('the pointer rests away from the element', async () => {
    await pointerAt(600, 400);
    const el = box('left: 0; top: 0; width: 200px; height: 120px;');
    const log = eventsOf(el);
    made.push(attach(el, { hover: 'hb-lift' }));
    await frames();
    expect(el.matches(':hover')).toBe(false);
    expect(log).toEqual([]);
    expect(getBinding(el, 'hover')?.active).toBe(false);
    expect(el.getAnimations()).toHaveLength(0);
  });

  it('the pointer rests at the origin of the page, the element away from it', async () => {
    await pointerAt(0, 0);
    const el = box('left: 300px; top: 300px; width: 200px; height: 120px;');
    const log = eventsOf(el);
    made.push(attach(el, { hover: 'hb-lift' }));
    await frames();
    expect(log).toEqual([]);
    expect(getBinding(el, 'hover')?.active).toBe(false);
    expect(el.getAnimations()).toHaveLength(0);
  });
});

describe('a hover bound on an element under the pointer holds, as the model says', () => {
  it('an element already hovered at bind holds from its first set', async () => {
    await pointerAt(50, 50);
    const el = box('left: 0; top: 0; width: 200px; height: 120px;');
    const log = eventsOf(el);
    await frames(10);
    expect(el.matches(':hover')).toBe(true);
    made.push(attach(el, { hover: 'hb-lift' }));
    await frames();
    expect(holds(el)).toBe(true);
    expect(log).toContain('motion-start');
  });

  it('an element put under the pointer in the task of the bind holds once the browser reports the pointer over it', async () => {
    await pointerAt(50, 50);
    const el = box('left: 0; top: 0; width: 200px; height: 120px;');
    const log = eventsOf(el);
    expect(el.matches(':hover')).toBe(false);
    made.push(attach(el, { hover: 'hb-lift' }));
    await frames();
    expect(log.slice(0, 2)).toEqual(['pointerenter', 'motion-start']);
    expect(holds(el)).toBe(true);
  });
});
