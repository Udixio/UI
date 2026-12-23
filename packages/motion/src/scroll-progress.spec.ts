import { describe, expect, it } from 'vitest';
import {
  documentScrollPosition,
  documentScrollProgress,
} from './scroll-progress.js';

/**
 * A window over a document of 2000 by 1500 px, in a viewport of 800 by 500 px, scrolled to `x` and `y`. The window is a DOM object that
 * this node test does not have: the measure reads its scroll position, its viewport and the root's scroll size, and nothing else.
 */
function windowAt(x: number, y: number): Window {
  return {
    scrollX: x,
    scrollY: y,
    innerWidth: 500,
    innerHeight: 800,
    document: { documentElement: { scrollWidth: 1500, scrollHeight: 2000 } },
  } as unknown as Window;
}

describe('documentScrollProgress', () => {
  it('is 0 at the top, 1 at the bottom of the block room, half-way between, and clamped beyond', () => {
    expect(documentScrollProgress(windowAt(0, 0), 'block')).toBe(0);
    expect(documentScrollProgress(windowAt(0, 600), 'block')).toBe(0.5);
    expect(documentScrollProgress(windowAt(0, 1200), 'block')).toBe(1);
    expect(documentScrollProgress(windowAt(0, 5000), 'block')).toBe(1);
  });

  it('reads the magnitude of a negative inline scroll, as a right-to-left page scrolls to negative positions', () => {
    expect(documentScrollProgress(windowAt(-500, 0), 'inline')).toBe(0.5);
    expect(documentScrollProgress(windowAt(0, 0), 'inline')).toBe(0);
  });

  it('is 0 when the document cannot scroll along the axis', () => {
    const still = {
      scrollX: 0,
      scrollY: 0,
      innerWidth: 500,
      innerHeight: 2000,
      document: { documentElement: { scrollWidth: 500, scrollHeight: 2000 } },
    } as unknown as Window;
    expect(documentScrollProgress(still, 'block')).toBe(0);
    expect(documentScrollProgress(still, 'inline')).toBe(0);
  });
});

describe('documentScrollPosition', () => {
  it('gives the window position and the room the progress divides, per axis', () => {
    expect(documentScrollPosition(windowAt(-500, 600), 'block')).toEqual({
      position: 600,
      room: 1200,
    });
    expect(documentScrollPosition(windowAt(-500, 0), 'inline')).toEqual({
      position: 500,
      room: 1000,
    });
  });
});
