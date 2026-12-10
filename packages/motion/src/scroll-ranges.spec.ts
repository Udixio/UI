import { describe, expect, it } from 'vitest';
import type { ViewRangeName } from './attach.js';
import {
  parseScrollRange,
  parseViewRange,
  scrollRangeProgress,
  scrollRangeText,
  viewProgress,
  viewRangeText,
} from './scroll-ranges.js';

/** The geometry of a subject whose start edge is `start`, of `size`, in a scrollport of `viewport` (800 px here). */
const at = (start: number, size: number, viewport = 800) => ({
  start,
  size,
  viewport,
});

describe('viewProgress', () => {
  // Each name's start edge at its 0 % and its 100 %, for a scrollport of 800 px: a subject 200 px tall (shorter) and 1200 px (taller).
  const ends: [name: ViewRangeName, size: number, from: number, to: number][] =
    [
      ['cover', 200, 800, -200],
      ['contain', 200, 600, 0],
      ['entry', 200, 800, 600],
      ['exit', 200, 0, -200],
      ['entry-crossing', 200, 800, 600],
      ['exit-crossing', 200, 0, -200],
      ['cover', 1200, 800, -1200],
      ['contain', 1200, 0, -400],
      ['entry', 1200, 800, 0],
      ['exit', 1200, -400, -1200],
      ['entry-crossing', 1200, 800, -400],
      ['exit-crossing', 1200, 0, -1200],
    ];

  it.each(ends)(
    '%s, a subject of %d px: 0 where the range starts, 1 where it ends, half-way between',
    (name, size, from, to) => {
      const range = parseViewRange(name);
      expect(viewProgress(at(from, size), range)).toBe(0);
      expect(viewProgress(at(to, size), range)).toBe(1);
      expect(viewProgress(at((from + to) / 2, size), range)).toBe(0.5);
    },
  );

  it('an offset pair runs between the two offsets it names', () => {
    // 'entry 0%' is at 800 px, 'cover 50%' at 300 px for a subject of 200 px.
    const range = parseViewRange(['entry 0%', 'cover 50%']);
    expect(viewProgress(at(800, 200), range)).toBe(0);
    expect(viewProgress(at(550, 200), range)).toBe(0.5);
    expect(viewProgress(at(300, 200), range)).toBe(1);
  });

  it('is clamped beyond the range, and a range of no length is a step at its point', () => {
    const range = parseViewRange(['cover 50%', 'cover 50%']);
    expect(viewProgress(at(301, 200), range)).toBe(0);
    expect(viewProgress(at(300, 200), range)).toBe(1);
    expect(viewProgress(at(-5000, 200), parseViewRange('cover'))).toBe(1);
    expect(viewProgress(at(5000, 200), parseViewRange('cover'))).toBe(0);
  });
});

describe('parseViewRange', () => {
  it('reads a name as its 0 % and its 100 %, and a pair as its two offsets', () => {
    expect(parseViewRange('cover')).toEqual([
      { name: 'cover', percent: 0 },
      { name: 'cover', percent: 100 },
    ]);
    expect(parseViewRange(['entry 0%', 'cover 50%'])).toEqual([
      { name: 'entry', percent: 0 },
      { name: 'cover', percent: 50 },
    ]);
  });

  it('names the pair form when a pair is written as one string', () => {
    expect(() =>
      parseViewRange('entry 0%, cover 50%' as ViewRangeName),
    ).toThrow("['entry 0%', 'cover 50%']");
  });

  it('refuses cross, enter and scroll, bare or in an offset, and an offset without its percentage', () => {
    expect(() => parseViewRange('cross' as ViewRangeName)).toThrow(TypeError);
    expect(() => parseViewRange('enter' as ViewRangeName)).toThrow(TypeError);
    expect(() => parseViewRange('scroll' as ViewRangeName)).toThrow(TypeError);
    expect(() => parseViewRange(['cross 0%', 'cover 100%'])).toThrow(TypeError);
    expect(() => parseViewRange(['enter 0%', 'cover 100%'])).toThrow(TypeError);
    expect(() => parseViewRange(['scroll 0%', 'cover 100%'])).toThrow(
      TypeError,
    );
    expect(() => parseViewRange(['entry', 'cover 50%'])).toThrow(TypeError);
  });
});

describe('parseScrollRange', () => {
  it('reads scroll as 0 % to 100 %, and bare and prefixed offsets as percentages or lengths', () => {
    expect(parseScrollRange('scroll')).toEqual([
      { percent: 0 },
      { percent: 100 },
    ]);
    expect(parseScrollRange(['0%', '50%'])).toEqual([
      { percent: 0 },
      { percent: 50 },
    ]);
    expect(parseScrollRange(['scroll 10%', '400px'])).toEqual([
      { percent: 10 },
      { px: 400 },
    ]);
  });

  it('names the pair form when a pair is written as one string', () => {
    expect(() => parseScrollRange('0%, 400px' as 'scroll')).toThrow(
      "['0%', '400px']",
    );
  });

  it('refuses a view name, bare or in an offset', () => {
    expect(() => parseScrollRange('cover' as 'scroll')).toThrow(TypeError);
    expect(() => parseScrollRange(['cover 0%', '50%'])).toThrow(TypeError);
    expect(() => parseScrollRange(['entry 0%', '50%'])).toThrow(TypeError);
    expect(() => parseScrollRange(['0%', 'scroll'])).toThrow(TypeError);
  });
});

describe('scrollRangeProgress', () => {
  it('is 0 at the start and 1 at the end of ["scroll 10%", "400px"] over 1000 px, and half-way between', () => {
    const range = parseScrollRange(['scroll 10%', '400px']);
    expect(scrollRangeProgress(100, 1000, range)).toBe(0);
    expect(scrollRangeProgress(250, 1000, range)).toBe(0.5);
    expect(scrollRangeProgress(400, 1000, range)).toBe(1);
    expect(scrollRangeProgress(0, 1000, range)).toBe(0);
    expect(scrollRangeProgress(900, 1000, range)).toBe(1);
  });

  it('reads a percentage of the room: ["0%", "50%"] ends at 500 px of 1000', () => {
    const range = parseScrollRange(['0%', '50%']);
    expect(scrollRangeProgress(250, 1000, range)).toBe(0.5);
    expect(scrollRangeProgress(500, 1000, range)).toBe(1);
  });
});

describe('the ranges as a native timeline takes them', () => {
  it('writes a view range as a name with its percentage, and a scroll range as its percentages and lengths', () => {
    expect(viewRangeText(parseViewRange('exit'))).toEqual([
      'exit 0%',
      'exit 100%',
    ]);
    expect(viewRangeText(parseViewRange(['entry 0%', 'cover 50%']))).toEqual([
      'entry 0%',
      'cover 50%',
    ]);
    expect(scrollRangeText(parseScrollRange('scroll'))).toEqual(['0%', '100%']);
    expect(scrollRangeText(parseScrollRange(['scroll 10%', '400px']))).toEqual([
      '10%',
      '400px',
    ]);
  });
});
