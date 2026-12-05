import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { attach, type Attachment } from '../attach.js';
import { claimsOf } from '../claims.js';
import { defineMotion } from '../define-motion.js';
import { defineTrigger } from '../trigger.js';

// A driver with no timeline is driven by the progress its trigger sets (spec §3.7): until its first progress, the element keeps its own
// style and has no animation. The triggers of this file are defined here: one sets no progress in its watch, and the cases call the setter
// it is given, as a pointer's move does; the other sets a progress in its watch, and is driven from its attach, as a measured scroll is.

defineMotion('drv-tilt', { keyframes: [{ rotate: -8 }, { rotate: 8 }] });

/** The setter the silent driver was last watched with: a test calls it as its trigger would. */
let setSilent: ((progress: number) => void) | undefined;

defineTrigger('drv-silent', {
  contract: 'driver',
  watch(_element, set) {
    setSilent = set;
    return () => undefined;
  },
});
defineTrigger('drv-initial', {
  contract: 'driver',
  watch(_element, set) {
    set(0.25);
    return () => undefined;
  },
});

let root: HTMLElement;
const made: Attachment[] = [];

beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
});

afterEach(() => {
  for (const attachment of made.splice(0)) attachment.detach();
  root.remove();
});

/** Keeps an attachment the test made, so that it is detached after the test. */
function attached<T extends Attachment>(attachment: T): T {
  made.push(attachment);
  return attachment;
}

/** An element under the root of the test. */
function element(): HTMLElement {
  const el = document.createElement('div');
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

/** Frames until `done` holds, at most `cap` of them; returns whether it holds. */
async function until(done: () => boolean, cap = 240): Promise<boolean> {
  for (let frame = 0; frame < cap && !done(); frame++) await nextFrame();
  return done();
}

/** The rotation of an element in degrees: `none` is 0. */
function rotationOf(el: Element): number {
  const text = getComputedStyle(el).rotate;
  return text === 'none' ? 0 : Number.parseFloat(text);
}

/** The claims of an element that the trigger of a given name holds. */
const claimsFrom = (el: HTMLElement, trigger: string) =>
  claimsOf(el)
    .claims()
    .filter((view) => view.source === trigger);

describe('a driver with no timeline is driven by the progress its trigger sets (spec §3.7)', () => {
  it('a defined driver that sets no progress in its watch drives nothing until it sets one', async () => {
    const el = element();
    el.style.rotate = '3deg';
    attached(attach(el, { triggers: { 'drv-silent': 'drv-tilt' } }));
    await frames(3);
    expect(el.getAnimations()).toHaveLength(0);
    expect(rotationOf(el)).toBeCloseTo(3, 1);
    expect(claimsFrom(el, 'drv-silent')).toEqual([]);

    setSilent?.(0.5);
    expect(claimsFrom(el, 'drv-silent')).toHaveLength(1);
    expect(await until(() => Math.abs(rotationOf(el)) <= 0.5)).toBe(true);
  });

  it('a defined driver that sets a progress in its watch is driven from its attach', async () => {
    const el = element();
    attached(attach(el, { triggers: { 'drv-initial': 'drv-tilt' } }));
    expect(claimsFrom(el, 'drv-initial')).toHaveLength(1);
    // A quarter of the way from -8 to 8 degrees.
    expect(await until(() => Math.abs(rotationOf(el) + 4) <= 0.5)).toBe(true);
  });

  it('getAnimations() is empty after detach, before and after the first progress', async () => {
    const el = element();
    const before = attached(
      attach(el, { triggers: { 'drv-silent': 'drv-tilt' } }),
    );
    expect(el.getAnimations()).toHaveLength(0);
    before.detach();
    expect(el.getAnimations()).toHaveLength(0);

    const after = attached(
      attach(el, { triggers: { 'drv-silent': 'drv-tilt' } }),
    );
    setSilent?.(0.5);
    expect(el.getAnimations().length).toBeGreaterThan(0);
    after.detach();
    expect(el.getAnimations()).toHaveLength(0);
  });

  it('a progress a trigger sets after its detach makes no claim', async () => {
    const el = element();
    const att = attached(
      attach(el, { triggers: { 'drv-silent': 'drv-tilt' } }),
    );
    att.detach();
    setSilent?.(0.5);
    await frames(2);
    expect(claimsFrom(el, 'drv-silent')).toEqual([]);
    expect(el.getAnimations()).toHaveLength(0);
  });
});
