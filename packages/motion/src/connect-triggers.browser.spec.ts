import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { getBinding } from './attach.js';
import { getMotion } from './bind.js';
import { connectMotion } from './connect.js';
import { defineMotion } from './define-motion.js';
import './engine-entry.js';
import { defineTrigger } from './trigger.js';

// The engine is loaded by the import above, as a page that defines a trigger has it. The attributes entry loads on the first
// trigger attribute the scanner meets; each test waits for what the scanner does on the frames that follow.

defineMotion('trig-rise', {
  keyframes: [
    { opacity: 0, y: 24 },
    { opacity: 1, y: 0 },
  ],
});
defineMotion('trig-lift', { keyframes: { y: -4 } });
defineMotion('trig-parallax', { keyframes: { y: -20 } });
defineMotion('trig-appear', {
  verb: 'appear',
  keyframes: [{ opacity: 0 }, { opacity: 1 }],
});

let root: HTMLElement;
let disconnect: (() => void) | undefined;

/** Connects the scanner to the test root; cleanup disconnects it. */
function connect(options: { development?: boolean } = {}): void {
  disconnect = connectMotion({ root, ...options });
}

/** An element written as markup: its attributes are the ones the scanner reads. */
function markup(html: string): HTMLElement {
  const template = document.createElement('template');
  template.innerHTML = html;
  return template.content.firstElementChild as HTMLElement;
}

const nextFrame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/** Waits, frame by frame, until the condition holds: the scanner reads each change in the frames that follow. */
async function until(condition: () => boolean): Promise<void> {
  for (let frame = 0; frame < 90 && !condition(); frame++) await nextFrame();
  expect(condition()).toBe(true);
}

beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
});

afterEach(() => {
  disconnect?.();
  disconnect = undefined;
  root.remove();
  vi.restoreAllMocks();
});

describe('the scanner of the trigger attributes', () => {
  it('leaves content painted before the scan in its rest, with no animation', async () => {
    const seed = markup('<p data-motion-presence="trig-rise">seed</p>');
    root.append(seed);
    connect();
    await until(() => seed.getAttribute('data-motion-phase') === 'rest');
    expect(seed.getAnimations()).toHaveLength(0);
    expect(seed.style.opacity).toBe('');
  });

  it('plays the entry of an element inserted after the scan, at once', async () => {
    const seed = markup('<p data-motion-presence="trig-rise">seed</p>');
    root.append(seed);
    connect();
    await until(() => seed.getAttribute('data-motion-phase') === 'rest');
    const item = markup('<li data-motion-presence="trig-rise">item</li>');
    root.append(item);
    await Promise.resolve();
    expect(getComputedStyle(item).opacity).toBe('0');
    expect(getComputedStyle(item).translate).toBe('0px 24px');
    await nextFrame();
    expect(Number(getComputedStyle(item).opacity)).toBeLessThan(1);
    // The clock of the entry, read at its own time: the first keyframe is painted first, and no time before its end is at rest.
    const [entry] = item.getAnimations();
    entry.pause();
    entry.currentTime = 0;
    expect(getComputedStyle(item).opacity).toBe('0');
    const end = Number(entry.effect?.getComputedTiming().endTime);
    entry.currentTime = end / 2;
    expect(Number(getComputedStyle(item).opacity)).toBeLessThan(1);
    entry.currentTime = end;
    expect(getComputedStyle(item).opacity).toBe('1');
  });

  it('scans a trigger defined after connect, and reads its declared option', async () => {
    const seen: Array<Record<string, unknown>> = [];
    connect();
    defineTrigger('trig-ping', {
      contract: 'state',
      options: ['count'],
      watch: (_element, _set, options) => {
        seen.push({ ...(options as Record<string, unknown>) });
        return () => undefined;
      },
    });
    const el = markup(
      '<p data-motion-trig-ping="trig-lift" data-motion-trig-ping-count="2">x</p>',
    );
    root.append(el);
    await until(() => seen.length > 0);
    expect(seen.at(-1)).toEqual({ count: '2' });
    el.setAttribute('data-motion-trig-ping-count', '3');
    await until(() => seen.length > 1);
    expect(seen.at(-1)).toEqual({ count: '3' });
  });

  it('updates the scroll when its range changes, without a new element', async () => {
    connect();
    const el = markup(
      '<img data-motion-scroll="trig-parallax" data-motion-scroll-range="cover" alt="">',
    );
    root.append(el);
    await until(() => getBinding(el, 'scroll') !== undefined);
    const before = getBinding(el, 'scroll');
    el.setAttribute('data-motion-scroll-range', 'entry');
    await until(
      () =>
        getBinding(el, 'scroll') !== undefined &&
        getBinding(el, 'scroll') !== before,
    );
  });

  it('reports an undeclared option of a defined trigger once, in development', async () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    defineTrigger('trig-report', {
      contract: 'state',
      options: ['count'],
      watch: () => () => undefined,
    });
    connect({ development: true });
    const el = markup(
      '<p data-motion-trig-report="trig-lift" data-motion-trig-report-speed="3">x</p>',
    );
    root.append(el);
    const reported = () =>
      error.mock.calls.filter(([message]) =>
        String(message).includes('data-motion-trig-report-speed'),
      );
    await until(() => reported().length > 0);
    el.setAttribute('data-motion-trig-report-count', '1');
    await nextFrame();
    await nextFrame();
    expect(reported()).toHaveLength(1);
  });

  it('does not react to the attributes the package writes itself', async () => {
    connect();
    const el = markup('<p data-motion-hover="trig-lift">x</p>');
    root.append(el);
    await until(() => getBinding(el, 'hover') !== undefined);
    const before = getBinding(el, 'hover');
    el.setAttribute('data-motion-phase', 'rest');
    el.setAttribute('data-motion-dragging', '');
    await nextFrame();
    await nextFrame();
    expect(getBinding(el, 'hover')).toBe(before);
  });

  it('lets a legacy presence exit: the old mark it writes in data-motion-presence does not show it again', async () => {
    const el = markup('<li data-motion="trig-appear">x</li>');
    root.append(el);
    connect();
    const presence = getMotion(el, 'presence');
    expect(presence).toBeDefined();
    expect(await presence?.setPresent(false)).toBe('finished');
    await nextFrame();
    expect(presence?.present).toBe(false);
    expect(el.getAttribute('data-motion-presence')).not.toBe('entering');
  });

  it('detaches an element removed from the root: no animation is left, and a later pointer event creates none', async () => {
    connect();
    const el = markup('<p data-motion-hover="trig-lift">x</p>');
    root.append(el);
    await until(() => getBinding(el, 'hover') !== undefined);
    await userEvent.hover(el);
    await until(() => el.getAnimations().length > 0);
    el.remove();
    await nextFrame();
    expect(el.getAnimations()).toHaveLength(0);
    el.dispatchEvent(new PointerEvent('pointerenter'));
    await nextFrame();
    expect(el.getAnimations()).toHaveLength(0);
  });

  it('detaches an element whose last trigger attribute is removed', async () => {
    connect();
    const el = markup('<p data-motion-hover="trig-lift">x</p>');
    root.append(el);
    await until(() => getBinding(el, 'hover') !== undefined);
    el.removeAttribute('data-motion-hover');
    await until(() => getBinding(el, 'hover') === undefined);
  });
});
