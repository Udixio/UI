import { afterEach, describe, expect, it, vi } from 'vitest';
import { rootBoxOf, viewAmountOf } from './viewport.js';

describe('viewAmountOf', () => {
  it('reads an amount from 0 to 1 as it is, and an absent one as any part, without a report', () => {
    const reports: string[] = [];
    expect(viewAmountOf(0.5, (message) => reports.push(message))).toBe(0.5);
    expect(viewAmountOf(0, (message) => reports.push(message))).toBe(0);
    expect(viewAmountOf(undefined, (message) => reports.push(message))).toBe(0);
    expect(reports).toEqual([]);
  });

  it.each([
    [1.5, 1],
    [-1, 0],
    [Number.NaN, 0],
  ])(
    'reads %s as %s, throws nothing, and reports it once',
    (value, expected) => {
      const reports: string[] = [];
      expect(viewAmountOf(value, (message) => reports.push(message))).toBe(
        expected,
      );
      expect(reports).toHaveLength(1);
      expect(reports[0]).toContain('inView amount');
    },
  );
});

/** A box as the browser gives it: the four edges are read from its left, top, width and height. */
class FakeRect {
  readonly right: number;
  readonly bottom: number;

  constructor(
    readonly left: number,
    readonly top: number,
    readonly width: number,
    readonly height: number,
  ) {
    this.right = left + width;
    this.bottom = top + height;
  }
}

describe('rootBoxOf', () => {
  /** The viewport is 1000 px wide and 800 px high, without its scrollbars. */
  function stubViewport(): void {
    vi.stubGlobal('DOMRectReadOnly', FakeRect);
    vi.stubGlobal('document', {
      documentElement: { clientWidth: 1000, clientHeight: 800 },
    });
  }

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('is the viewport, short of 10 % of its height at the bottom, on the block axis by default', () => {
    stubViewport();
    const box = rootBoxOf({}, 'block');
    expect([box.left, box.top, box.right, box.bottom]).toEqual([
      0, 0, 1000, 720,
    ]);
  });

  it('is the viewport, short of 10 % of its width at the right, on the inline axis by default', () => {
    stubViewport();
    const box = rootBoxOf({}, 'inline');
    expect([box.left, box.top, box.right, box.bottom]).toEqual([
      0, 0, 900, 800,
    ]);
  });

  it('grows by a margin in pixels, and by a percentage of the width or of the height of the root', () => {
    stubViewport();
    // Two values: the top and bottom sides, then the left and right ones.
    const box = rootBoxOf({ margin: '10px -5%' }, 'block');
    expect([box.left, box.top, box.right, box.bottom]).toEqual([
      50, -10, 950, 810,
    ]);
  });

  it('reads a margin of one, three or four values as the shorthand of the observer does', () => {
    stubViewport();
    const one = rootBoxOf({ margin: '20px' }, 'block');
    expect([one.left, one.top, one.right, one.bottom]).toEqual([
      -20, -20, 1020, 820,
    ]);
    const three = rootBoxOf({ margin: '0px 0px 5px' }, 'block');
    expect([three.top, three.bottom]).toEqual([0, 805]);
    const four = rootBoxOf({ margin: '1px 2px 3px 4px' }, 'block');
    expect([four.left, four.top, four.right, four.bottom]).toEqual([
      -4, -1, 1002, 803,
    ]);
  });

  it('is the box of the root element, grown by the margin of the view', () => {
    stubViewport();
    const root = {
      getBoundingClientRect: () => new FakeRect(100, 50, 400, 200),
    } as unknown as Element;
    const box = rootBoxOf({ root }, 'block');
    // The default block margin takes 10 % of the root's height, 20 px, off its bottom edge.
    expect([box.left, box.top, box.right, box.bottom]).toEqual([
      100, 50, 500, 230,
    ]);
  });
});
