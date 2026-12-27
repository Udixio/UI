import { describe, expect, it } from 'vitest';
import { movedBy } from './sample-clock.js';

describe('movedBy', () => {
  it('is the difference of the two reads of a value that does not loop', () => {
    expect(movedBy(10, 90)).toBe(80);
  });

  it('goes through the end of a lap, not back over the whole of it', () => {
    expect(movedBy(99.9, 0.1, 100)).toBeCloseTo(0.2, 6);
    expect(movedBy(0.1, 99.9, 100)).toBeCloseTo(-0.2, 6);
  });

  it('is the difference inside a lap', () => {
    expect(movedBy(25, 25.2, 100)).toBeCloseTo(0.2, 6);
  });
});
