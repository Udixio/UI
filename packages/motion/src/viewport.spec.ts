import { describe, expect, it } from 'vitest';
import { viewAmountOf } from './viewport.js';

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
