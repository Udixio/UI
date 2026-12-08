// The steps of the scroll pass, judged over plain numbers: no browser.
import { describe, expect, it } from 'vitest';
import {
  filmstripPositions,
  MAX_SCROLL_FRAMES,
  noScrollReason,
  SCROLL_OVERLAP_PX,
  SCROLL_STEP_RATIO,
  scrollSteps,
} from './probe-scroll';

const VIEWPORT = 900;
// The distance a step moves the viewport by: the viewport less the overlap with the last one.
const STEP = VIEWPORT - SCROLL_OVERLAP_PX;

describe('scrollSteps: the tops the scroll pass stops at', () => {
  it('goes through the page one viewport at a time, each step overlapping the last, and ends on the last viewport', () => {
    expect(scrollSteps(0, 3000, VIEWPORT)).toEqual([0, STEP, 2 * STEP, 2100]);
  });

  it('needs one step for an extent no taller than the viewport', () => {
    expect(scrollSteps(200, 800, VIEWPORT)).toEqual([200]);
    expect(scrollSteps(0, 0, VIEWPORT)).toEqual([0]);
  });

  it('covers a section taller than the viewport from its top to its bottom', () => {
    const tops = scrollSteps(1000, 3700, VIEWPORT);
    expect(tops[0]).toBe(1000);
    expect(tops[tops.length - 1]).toBe(3700 - VIEWPORT);
  });

  it('moves by a viewport less the overlap at each step, but the last one', () => {
    const tops = scrollSteps(0, 5000, VIEWPORT);
    const gaps = tops.slice(1).map((top, index) => top - tops[index]);
    expect(gaps.slice(0, -1)).toEqual(gaps.slice(0, -1).map(() => STEP));
    expect(gaps[gaps.length - 1]).toBeLessThanOrEqual(STEP);
  });
});

describe('filmstripPositions: rounding', () => {
  const VIEW = 800;

  it('does not give two equal positions after rounding: a fractional section a fraction of a pixel tall is one position', () => {
    expect(filmstripPositions(4000, VIEW, { top: 0.1, bottom: 0.3 })).toEqual([
      0,
    ]);
  });

  it('rounds the positions of a fractional section, each taken once, the first and the last at its ends', () => {
    expect(
      filmstripPositions(4000, VIEW, { top: 1000.4, bottom: 1500.6 }),
    ).toEqual([200, 386, 572, 758, 943, 1129, 1315, 1501]);
  });
});

describe('noScrollReason: why a scroll filmstrip has no second frame', () => {
  const VIEW = 800;

  it('says the page does not scroll when the page cannot, with or without a section', () => {
    expect(noScrollReason(600, VIEW, false)).toBe('the page does not scroll');
    expect(noScrollReason(600, VIEW, true)).toBe('the page does not scroll');
  });

  it('says the section does not scroll for a section that is one position on a page that scrolls', () => {
    expect(noScrollReason(4000, VIEW, true)).toBe(
      'the section does not scroll',
    );
  });
});

describe('filmstripPositions: the positions of the scroll filmstrip', () => {
  // A viewport of 800 pixels: a step of the filmstrip is a quarter of it, 200 pixels.
  const VIEW = 800;
  const STEP = VIEW * SCROLL_STEP_RATIO;

  it('is one position when the page does not scroll, or the section has no distance to go', () => {
    expect(filmstripPositions(600, VIEW)).toEqual([0]);
    expect(filmstripPositions(VIEW, VIEW)).toEqual([0]);
    expect(filmstripPositions(600, VIEW, { top: 100, bottom: 300 })).toEqual([
      0,
    ]);
  });

  it('takes a frame every quarter of the viewport, the first at the top of the page and the last at its bottom', () => {
    expect(filmstripPositions(1600, VIEW)).toEqual([0, 200, 400, 600, 800]);
  });

  it('spaces the frames evenly when the distance is not a whole number of quarters, each step shorter than a quarter', () => {
    expect(filmstripPositions(1000, VIEW)).toEqual([0, 200]);
    expect(filmstripPositions(1100, VIEW)).toEqual([0, 150, 300]);
  });

  it('keeps the quarter step for a scroll of exactly the maximum of frames', () => {
    const positions = filmstripPositions(
      VIEW + (MAX_SCROLL_FRAMES - 1) * STEP,
      VIEW,
    );
    expect(positions).toHaveLength(MAX_SCROLL_FRAMES);
    const steps = positions
      .slice(1)
      .map((position, index) => position - positions[index]);
    expect(steps).toEqual(Array(MAX_SCROLL_FRAMES - 1).fill(STEP));
  });

  it('takes at most MAX_SCROLL_FRAMES frames, grows the step, and still takes the first and the last position', () => {
    const distance = 6000;
    const positions = filmstripPositions(VIEW + distance, VIEW);
    expect(positions).toHaveLength(MAX_SCROLL_FRAMES);
    expect(positions[0]).toBe(0);
    expect(positions[positions.length - 1]).toBe(distance);
    const grown = distance / (MAX_SCROLL_FRAMES - 1);
    expect(grown).toBeGreaterThan(STEP);
    for (let index = 1; index < positions.length; index++)
      expect(
        Math.abs(positions[index] - positions[index - 1] - grown),
      ).toBeLessThanOrEqual(1);
  });

  it('frames a section from the position where its top edge is at the bottom of the viewport, to the one where its bottom edge is at the top', () => {
    const positions = filmstripPositions(4000, VIEW, {
      top: 1000,
      bottom: 1500,
    });
    expect(positions[0]).toBe(1000 - VIEW);
    expect(positions[positions.length - 1]).toBe(1500);
  });

  it('clamps a section that starts at the top of the page: its first position is the top of the page', () => {
    expect(filmstripPositions(4000, VIEW, { top: 100, bottom: 700 })).toEqual([
      0, 175, 350, 525, 700,
    ]);
  });

  it('clamps a section that ends past the bottom of the page: its last position is the bottom of the page', () => {
    expect(filmstripPositions(4000, VIEW, { top: 3500, bottom: 4500 })).toEqual(
      [2700, 2867, 3033, 3200],
    );
  });

  it('is the whole page when no section is given', () => {
    expect(filmstripPositions(1600, VIEW, null)).toEqual(
      filmstripPositions(1600, VIEW),
    );
  });
});
