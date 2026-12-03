import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { attach, getBinding, type Attachment } from '../attach.js';
import { defineMotion } from '../define-motion.js';
import { driversModule } from '../feature-loader.js';

// The pointer trigger (spec §3.7): the place of a real pointer over an area drives the motion along an axis. The areas are the element
// itself (by default), another element, and the window. A hover on the same element holds the motion, and its release hands it back
// to the pointer with no jump (P2).

defineMotion('pointer-slide-x', { keyframes: [{ x: 0 }, { x: 100 }] });
defineMotion('pointer-slide-y', { keyframes: [{ y: 0 }, { y: 100 }] });
defineMotion('pointer-hover-lift', { keyframes: { x: -10 } });

const nextFrame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/** Frames, `count` of them. */
async function frames(count: number): Promise<void> {
  for (let i = 0; i < count; i++) await nextFrame();
}

/** Frames until `done` holds, at most `cap` of them; returns whether it holds. */
async function until(done: () => boolean, cap = 240): Promise<boolean> {
  for (let i = 0; i < cap && !done(); i++) await nextFrame();
  return done();
}

/** The translate of an element along an axis, in px: `none` is 0. */
function translateOf(el: Element, axis: 'x' | 'y'): number {
  const text = getComputedStyle(el).translate.trim();
  if (text === 'none') return 0;
  const [x = '0', y = '0'] = text.split(/\s+/);
  return Number.parseFloat(axis === 'x' ? x : y);
}

let page: HTMLElement;
let attachments: Attachment[];

beforeEach(() => {
  page = document.createElement('div');
  document.body.append(page);
  attachments = [];
});

afterEach(() => {
  for (const attachment of attachments) attachment.detach();
  page.remove();
  delete document.documentElement.dataset.motionPolicy;
});

/** A stage of 300 by 200 px, the area of the pointer; its children are placed inside it. */
function stage(): HTMLElement {
  const el = document.createElement('div');
  Object.assign(el.style, {
    position: 'relative',
    width: '300px',
    height: '200px',
    margin: '20px',
  });
  page.append(el);
  return el;
}

/** A block of `width` by `height` px at `left` and `top` of its positioned parent. */
function block(
  parent: HTMLElement,
  left: number,
  top: number,
  width: number,
  height: number,
): HTMLElement {
  const el = document.createElement('div');
  Object.assign(el.style, {
    position: 'absolute',
    left: `${left}px`,
    top: `${top}px`,
    width: `${width}px`,
    height: `${height}px`,
  });
  parent.append(el);
  return el;
}

/** A block of 100 by 100 px, below the stage, that the pointer can reach outside the area. */
function outside(): HTMLElement {
  const el = document.createElement('div');
  Object.assign(el.style, {
    position: 'relative',
    width: '100px',
    height: '100px',
    margin: '20px',
  });
  page.append(el);
  return el;
}

describe('the place of the pointer drives the motion (spec §3.7, P1)', () => {
  it('the element is its own area by default: 0 %, 50 % and 100 % of its box drive the motion along x', async () => {
    const el = block(stage(), 0, 0, 200, 100);
    attachments.push(attach(el, { pointer: { motion: 'pointer-slide-x' } }));
    expect(await until(() => driversModule() !== undefined)).toBe(true);
    for (const [x, expected] of [
      [5, 2.5],
      [100, 50],
      [199, 99.5],
    ] as const) {
      await userEvent.hover(el, { position: { x, y: 50 } });
      await frames(2);
      expect(Math.abs(translateOf(el, 'x') - expected)).toBeLessThanOrEqual(1);
    }
  });

  it('another element is the area along y: its places drive the motion, and outside it the progress stays', async () => {
    const area = stage();
    const mover = block(page, 0, 0, 100, 100);
    const away = outside();
    attachments.push(
      attach(mover, {
        pointer: { motion: 'pointer-slide-y', area, axis: 'y' },
      }),
    );
    expect(await until(() => driversModule() !== undefined)).toBe(true);
    for (const [y, expected] of [
      [0, 0],
      [100, 50],
      [199, 99.5],
    ] as const) {
      await userEvent.hover(area, { position: { x: 150, y } });
      await frames(2);
      expect(Math.abs(translateOf(mover, 'y') - expected)).toBeLessThanOrEqual(
        1,
      );
    }
    await userEvent.hover(away, { position: { x: 50, y: 50 } });
    await frames(3);
    expect(Math.abs(translateOf(mover, 'y') - 99.5)).toBeLessThanOrEqual(1);
  });

  it('the window is the area: the viewport drives the motion along x, from its left edge to its right one', async () => {
    const cover = document.createElement('div');
    Object.assign(cover.style, { position: 'fixed', inset: '0' });
    page.append(cover);
    const el = block(cover, 20, 20, 100, 100);
    attachments.push(
      attach(el, { pointer: { motion: 'pointer-slide-x', area: 'window' } }),
    );
    expect(await until(() => driversModule() !== undefined)).toBe(true);
    const width = window.innerWidth;
    for (const [x, expected] of [
      [0, 0],
      [Math.round(width / 2), 50],
      [width - 1, 100],
    ] as const) {
      await userEvent.hover(cover, { position: { x, y: 300 } });
      await frames(2);
      expect(Math.abs(translateOf(el, 'x') - expected)).toBeLessThanOrEqual(1);
    }
  });
});

describe('a hover on the same channel covers the pointer driver, and its release hands it back (spec §3.7, P2)', () => {
  it('the hover holds the motion while it lasts, and the release returns to the driver live, with no jump', async () => {
    const area = stage();
    const el = block(area, 0, 0, 100, 100);
    const twin = block(area, 200, 0, 100, 100);
    const pointer = { motion: 'pointer-slide-x', area } as const;
    attachments.push(
      attach(el, { hover: 'pointer-hover-lift', pointer }),
      attach(twin, { pointer }),
    );
    expect(await until(() => driversModule() !== undefined)).toBe(true);
    expect(await until(() => getBinding(el, 'hover') !== undefined)).toBe(true);

    // The pointer is over the area, beside both: the place of 150 px of 300 is 50 px for each.
    await userEvent.hover(area, { position: { x: 150, y: 50 } });
    expect(await until(() => Math.abs(translateOf(el, 'x') - 50) <= 1)).toBe(
      true,
    );
    expect(Math.abs(translateOf(twin, 'x') - 50)).toBeLessThanOrEqual(1);

    // Over el, which the driver has moved by its own progress, the hover holds x at -10 px. The pointer is 50 px into el, so its place
    // over the area is (translate of el + 50 px) of 300, and the twin follows it.
    const moved = translateOf(el, 'x');
    await userEvent.hover(el, { position: { x: 50, y: 50 } });
    expect(await until(() => Math.abs(translateOf(el, 'x') + 10) <= 1)).toBe(
      true,
    );
    await frames(3);
    const along = moved + 50;
    expect(
      Math.abs(translateOf(twin, 'x') - (along / 300) * 100),
    ).toBeLessThanOrEqual(1);

    // The pointer leaves el for the area: the hover is released, and el returns to the place of the pointer, as the twin does.
    await userEvent.hover(area, { position: { x: 250, y: 50 } });
    expect(
      await until(
        () =>
          el.getAnimations().length === twin.getAnimations().length &&
          Math.abs(translateOf(el, 'x') - translateOf(twin, 'x')) <= 1,
        300,
      ),
    ).toBe(true);

    // From then on, el moves as the twin does, at every place of the pointer over the area.
    // The positions are past el, which the driver has moved to 83 px: the hover must not take them.
    for (const x of [220, 260, 290]) {
      await userEvent.hover(area, { position: { x, y: 50 } });
      await frames(2);
      expect(
        Math.abs(translateOf(el, 'x') - translateOf(twin, 'x')),
      ).toBeLessThanOrEqual(1);
    }
  });
});

describe('the reduced policy and detach (spec §3.7)', () => {
  it('reduced motion shows nothing: the pointer creates no animation and the element stays at rest', async () => {
    document.documentElement.dataset.motionPolicy = 'reduce';
    const area = stage();
    const el = block(area, 0, 0, 200, 100);
    attachments.push(
      attach(el, { pointer: { motion: 'pointer-slide-x', area } }),
    );
    expect(await until(() => driversModule() !== undefined)).toBe(true);
    await userEvent.hover(area, { position: { x: 150, y: 50 } });
    await frames(3);
    expect(el.getAnimations()).toHaveLength(0);
    expect(translateOf(el, 'x')).toBe(0);
  });

  it('detach removes the listener and the animation: a pointer over the area afterwards moves nothing', async () => {
    const area = stage();
    const el = block(area, 0, 0, 200, 100);
    const attachment = attach(el, {
      pointer: { motion: 'pointer-slide-x', area },
    });
    expect(await until(() => driversModule() !== undefined)).toBe(true);
    await userEvent.hover(area, { position: { x: 150, y: 50 } });
    await frames(3);
    expect(el.getAnimations().length).toBeGreaterThan(0);

    attachment.detach();
    await userEvent.hover(area, { position: { x: 60, y: 50 } });
    await frames(3);
    expect(el.getAnimations()).toHaveLength(0);
    expect(el.style.translate).toBe('');
  });
});
