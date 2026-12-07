import { describe, expect, it } from 'vitest';
import type { MotionElement } from './contract.js';
import { paintFrame, restingFields } from './play.js';

/** A stand-in for the element a frame is written to: the writers keep to its inline style. */
const element = () =>
  ({ style: { translate: '' } }) as unknown as MotionElement;

describe('the frame writers of x and y', () => {
  it('writes a string length as written, so that -50% stays a percentage', () => {
    const target = element();
    paintFrame(target, { x: '-50%' }, 'external');
    expect(target.style.translate).toBe('-50% 0px');
  });

  it('writes a number in px beside a string length', () => {
    const target = element();
    paintFrame(target, { x: '-50%', y: 8 }, 'external');
    expect(target.style.translate).toBe('-50% 8px');
  });

  it('releases x and y at rest when each is a zero length, in any unit', () => {
    expect(restingFields({ x: '0%', y: 0 })).toEqual(['x', 'y']);
    expect(restingFields({ x: '-0px' })).toEqual(['x', 'y']);
  });

  it('keeps translate inline while x is not a zero length', () => {
    expect(restingFields({ x: '-50%', y: 0 })).not.toContain('x');
    expect(restingFields({ x: '1px' })).toEqual([]);
  });
});
