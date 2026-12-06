// The steps of the scroll pass, judged over plain numbers: no browser.
import { describe, expect, it } from 'vitest';
import { SCROLL_OVERLAP_PX, scrollSteps } from './probe-scroll';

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
