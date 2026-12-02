import { describe, expect, it } from 'vitest';
import { timesAxesApart } from './axis-split-request.js';

describe('timesAxesApart', () => {
  it('is true when a key of timingBy names an axis: x, y, scaleX or scaleY', () => {
    for (const key of ['x', 'y', 'scaleX', 'scaleY'])
      expect(timesAxesApart({ [key]: { duration: 100 } })).toBe(true);
  });

  it('is false for translate, scale, opacity, an empty object and no timingBy', () => {
    expect(timesAxesApart({ translate: { duration: 100 } })).toBe(false);
    expect(timesAxesApart({ scale: { duration: 100 } })).toBe(false);
    expect(timesAxesApart({ opacity: { duration: 100 } })).toBe(false);
    expect(timesAxesApart({})).toBe(false);
    expect(timesAxesApart(undefined)).toBe(false);
  });
});
