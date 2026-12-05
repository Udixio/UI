import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { attach, getBinding, type Attachment } from '../attach.js';
import { claimsOf } from '../claims.js';
import { defineMotion } from '../define-motion.js';
import { driversModule } from '../feature-loader.js';

// The pointer trigger (spec §3.7): the place of a real pointer over an area drives the motion along an axis. The areas are the element
// itself (by default), another element, and the window. A hover on the same element holds the motion, and its release hands it back
// to the pointer with no jump (P2). The box of an element area is read on enter and kept: a motion that moves the element does not move
// the box the pointer is read in, and a scroll or a resize re-reads it.

defineMotion('pointer-slide-x', { keyframes: [{ x: 0 }, { x: 100 }] });
defineMotion('pointer-slide-y', { keyframes: [{ y: 0 }, { y: 100 }] });
defineMotion('pointer-hover-lift', { keyframes: { x: -10 } });
defineMotion('pointer-tilt', { keyframes: [{ rotate: -8 }, { rotate: 8 }] });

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

/** The rotation of an element in degrees: `none` is 0. */
function rotationOf(el: Element): number {
  const text = getComputedStyle(el).rotate;
  return text === 'none' ? 0 : Number.parseFloat(text);
}

/**
 * A point of the viewport, `dx` and `dy` px from the top-left of an element's box, taken now. The page is fixed to the viewport, so the point
 * is the place to hover on the page whatever the element does afterwards.
 */
function viewPointAt(
  el: Element,
  dx: number,
  dy: number,
): { x: number; y: number } {
  const box = el.getBoundingClientRect();
  return { x: box.left + dx, y: box.top + dy };
}

let page: HTMLElement;
let attachments: Attachment[];

beforeEach(() => {
  page = document.createElement('div');
  Object.assign(page.style, { position: 'fixed', inset: '0' });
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

/** A block of 100 by 100 px, below the stage, that moves under the pointer's own motion and sits outside the area. */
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
    // The points are taken before the motion moves the element: a fixed place of the screen.
    const [start, middle, end] = [5, 100, 199].map((dx) =>
      viewPointAt(el, dx, 50),
    );
    for (const [point, expected] of [
      [start, 2.5],
      [middle, 50],
      [end, 99.5],
    ] as const) {
      await userEvent.hover(page, { position: { ...point } });
      await frames(2);
      expect(Math.abs(translateOf(el, 'x') - expected)).toBeLessThanOrEqual(1);
    }
  });

  it('another element is the area along y: its places drive the motion, and outside it the progress stays', async () => {
    const area = stage();
    const mover = block(page, 300, 300, 100, 100);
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
      await userEvent.hover(page, { position: viewPointAt(area, 150, y) });
      await frames(2);
      expect(Math.abs(translateOf(mover, 'y') - expected)).toBeLessThanOrEqual(
        1,
      );
    }
    await userEvent.hover(page, { position: viewPointAt(away, 50, 50) });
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

describe('the box of an element area is kept (spec §3.7, ruling of 2026-12-03)', () => {
  it('a pointer held still over a moved element reads the same progress on each frame: the box is the one read on enter', async () => {
    const el = block(stage(), 0, 0, 200, 100);
    attachments.push(attach(el, { pointer: { motion: 'pointer-slide-x' } }));
    expect(await until(() => driversModule() !== undefined)).toBe(true);
    // Entered at 50 px of a box at rest, 200 px wide: 25 %, that is 25 px of the motion.
    const at = viewPointAt(el, 50, 50);
    let moves = 0;
    el.addEventListener('pointermove', () => {
      moves += 1;
    });
    await userEvent.hover(page, { position: { ...at } });
    await frames(2);
    expect(Math.abs(translateOf(el, 'x') - 25)).toBeLessThanOrEqual(1);
    for (let frame = 0; frame < 6; frame++) {
      await userEvent.hover(page, { position: { ...at } });
      await frames(1);
      expect(Math.abs(translateOf(el, 'x') - 25)).toBeLessThanOrEqual(1);
    }
    // The pointer was moved over the element, so the check was not a check of nothing.
    expect(moves).toBeGreaterThanOrEqual(6);
  });

  it('a scroll of an ancestor between two moves re-reads the box of the area', async () => {
    const scroller = document.createElement('div');
    Object.assign(scroller.style, {
      position: 'relative',
      width: '300px',
      height: '200px',
      margin: '20px',
      overflow: 'auto',
    });
    const area = document.createElement('div');
    Object.assign(area.style, {
      position: 'relative',
      width: '300px',
      height: '100px',
    });
    const content = document.createElement('div');
    content.style.height = '400px';
    scroller.append(area, content);
    page.append(scroller);
    const mover = outside();
    attachments.push(
      attach(mover, {
        pointer: { motion: 'pointer-slide-y', area, axis: 'y' },
      }),
    );
    expect(await until(() => driversModule() !== undefined)).toBe(true);

    const first = viewPointAt(area, 150, 50);
    await userEvent.hover(page, { position: { ...first } });
    await frames(2);
    expect(Math.abs(translateOf(mover, 'y') - 50)).toBeLessThanOrEqual(1);

    // The area moves 20 px up the screen; the same screen place is now 70 px into it.
    scroller.scrollTop = 20;
    await frames(3);
    await userEvent.hover(page, {
      position: { x: first.x + 10, y: first.y },
    });
    await frames(2);
    const top = area.getBoundingClientRect().top;
    const place = first.y - top;
    expect(Math.abs(translateOf(mover, 'y') - place)).toBeLessThanOrEqual(1);
  });

  it('a resize of the area between two moves re-reads its box', async () => {
    const area = stage();
    const mover = outside();
    attachments.push(
      attach(mover, { pointer: { motion: 'pointer-slide-x', area } }),
    );
    expect(await until(() => driversModule() !== undefined)).toBe(true);

    const first = viewPointAt(area, 75, 50);
    await userEvent.hover(page, { position: { ...first } });
    await frames(2);
    expect(Math.abs(translateOf(mover, 'x') - 25)).toBeLessThanOrEqual(1);

    // Half as wide: the same screen place is now 76 px of 150, half of the area.
    area.style.width = '150px';
    await frames(3);
    const second = { x: first.x + 1, y: first.y };
    await userEvent.hover(page, { position: { ...second } });
    await frames(2);
    const left = area.getBoundingClientRect().left;
    const place = ((second.x - left) / 150) * 100;
    expect(Math.abs(translateOf(mover, 'x') - place)).toBeLessThanOrEqual(1);
  });
});

describe('a hover on the same channel covers the pointer driver, and its release hands it back (spec §3.7, P2)', () => {
  it('the hover holds the motion while it lasts, and the release returns to the driver live, with no jump', async () => {
    // The pointer is left where the last case put it: a neutral place first, so that the hover is engaged by the motion alone.
    await userEvent.hover(page, { position: { x: 5, y: 5 } });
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

    // The pointer is over the area, clear of both: 200 px of 300 is 66.7 px of motion for each. The place is kept well away from the
    // edge of el, which the motion moves under it.
    await userEvent.hover(page, {
      position: { ...viewPointAt(area, 200, 50) },
    });
    expect(
      await until(() => Math.abs(translateOf(el, 'x') - 200 / 3) <= 1),
    ).toBe(true);
    expect(Math.abs(translateOf(twin, 'x') - 200 / 3)).toBeLessThanOrEqual(1);

    // Over el, which the driver has moved by its own progress, the hover holds x at -10 px: el moves (translate + 10) px to the left under
    // the pointer, which must still be over it once held, or the hover is released (WebKit hit-tests a still pointer again as el moves,
    // and any engine does at the next move). The pointer goes to the middle of what el covers both now and once held, so its place over
    // the area is (translate of el + that offset) of 300, and the twin follows it.
    const moved = translateOf(el, 'x');
    const into = (100 - (moved + 10)) / 2;
    const point = viewPointAt(el, into, 50);
    await userEvent.hover(page, { position: { ...point } });
    expect(await until(() => Math.abs(translateOf(el, 'x') + 10) <= 1)).toBe(
      true,
    );
    // Once the transition of the hover has settled, the pointer is still over el, which the hover still holds.
    expect(
      await until(() =>
        el.getAnimations().every((anim) => anim.playState !== 'running'),
      ),
    ).toBe(true);
    expect(document.elementFromPoint(point.x, point.y)).toBe(el);
    expect(Math.abs(translateOf(el, 'x') + 10)).toBeLessThanOrEqual(1);
    const along = moved + into;
    expect(
      Math.abs(translateOf(twin, 'x') - (along / 300) * 100),
    ).toBeLessThanOrEqual(1);

    // The pointer leaves el for the area: the hover is released, and el returns to the place of the pointer, as the twin does.
    await userEvent.hover(page, {
      position: { ...viewPointAt(area, 250, 50) },
    });
    expect(
      await until(
        () =>
          el.getAnimations().length === twin.getAnimations().length &&
          Math.abs(translateOf(el, 'x') - translateOf(twin, 'x')) <= 1,
        300,
      ),
    ).toBe(true);

    // The positions are past el, which the driver has moved to 83 px: the hover must not take them.
    for (const x of [220, 260, 290]) {
      await userEvent.hover(page, {
        position: { ...viewPointAt(area, x, 50) },
      });
      await frames(2);
      expect(
        Math.abs(translateOf(el, 'x') - translateOf(twin, 'x')),
      ).toBeLessThanOrEqual(1);
    }
  });
});

describe('before the first move (spec §3.7, P3)', () => {
  it('P3: before the first move the element has its own style and no animation', async () => {
    const el = block(stage(), 0, 0, 200, 100);
    el.style.rotate = '3deg';
    attachments.push(attach(el, { pointer: { motion: 'pointer-tilt' } }));
    expect(await until(() => driversModule() !== undefined)).toBe(true);
    await frames(3);
    expect(el.getAnimations()).toHaveLength(0);
    expect(rotationOf(el)).toBeCloseTo(3, 1);
    expect(
      claimsOf(el)
        .claims()
        .filter((view) => view.source === 'pointer'),
    ).toEqual([]);
  });

  it('P3: the first move drives the motion from the place of the pointer', async () => {
    const el = block(stage(), 0, 0, 200, 100);
    el.style.rotate = '3deg';
    attachments.push(attach(el, { pointer: { motion: 'pointer-tilt' } }));
    expect(await until(() => driversModule() !== undefined)).toBe(true);
    await frames(3);
    expect(el.getAnimations()).toHaveLength(0);
    // The middle of the box is the middle of the keyframes, 0 degrees: the element's own style is 3.
    await userEvent.hover(page, { position: viewPointAt(el, 100, 50) });
    await frames(2);
    expect(el.getAnimations().length).toBeGreaterThan(0);
    expect(Math.abs(rotationOf(el))).toBeLessThanOrEqual(0.5);
  });

  it('P3: after a move and a leave the progress stays', async () => {
    const el = block(stage(), 0, 0, 200, 100);
    attachments.push(attach(el, { pointer: { motion: 'pointer-tilt' } }));
    expect(await until(() => driversModule() !== undefined)).toBe(true);
    // Three quarters of the box: 4 degrees.
    await userEvent.hover(page, { position: viewPointAt(el, 150, 50) });
    await frames(2);
    expect(Math.abs(rotationOf(el) - 4)).toBeLessThanOrEqual(0.5);
    // The pointer leaves the box to the right, over the stage: no move reaches the element.
    await userEvent.hover(page, { position: viewPointAt(el, 260, 50) });
    await frames(3);
    expect(Math.abs(rotationOf(el) - 4)).toBeLessThanOrEqual(0.5);
  });

  it('P3: a reduced policy that ends before any move drives nothing, and the first move then drives', async () => {
    document.documentElement.dataset.motionPolicy = 'reduce';
    const el = block(stage(), 0, 0, 200, 100);
    el.style.rotate = '3deg';
    attachments.push(attach(el, { pointer: { motion: 'pointer-tilt' } }));
    expect(await until(() => driversModule() !== undefined)).toBe(true);
    delete document.documentElement.dataset.motionPolicy;
    await frames(3);
    expect(el.getAnimations()).toHaveLength(0);
    expect(rotationOf(el)).toBeCloseTo(3, 1);
    await userEvent.hover(page, { position: viewPointAt(el, 150, 50) });
    await frames(2);
    expect(Math.abs(rotationOf(el) - 4)).toBeLessThanOrEqual(0.5);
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

describe('a window without a ResizeObserver (spec §3.7)', () => {
  it('the pointer binds without the re-reads of a resize, throws nothing, and detach removes its listeners', async () => {
    vi.stubGlobal('ResizeObserver', undefined);
    try {
      const area = stage();
      const el = block(area, 0, 0, 200, 100);
      const attachment = attach(el, {
        pointer: { motion: 'pointer-slide-x', area },
      });
      attachments.push(attachment);
      expect(await until(() => driversModule() !== undefined)).toBe(true);
      await userEvent.hover(area, { position: { x: 150, y: 50 } });
      await frames(3);
      expect(el.getAnimations().length).toBeGreaterThan(0);

      attachment.detach();
      await userEvent.hover(area, { position: { x: 60, y: 50 } });
      await frames(3);
      expect(el.getAnimations()).toHaveLength(0);
      expect(el.style.translate).toBe('');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
