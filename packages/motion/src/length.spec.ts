import { describe, expect, it } from 'vitest';
import { isZeroLength, lengthOf } from './length.js';

describe('the length of a frame', () => {
  it('writes a number in px, and a string as written', () => {
    expect(lengthOf(-24)).toBe('-24px');
    expect(lengthOf('-50%')).toBe('-50%');
  });

  it.each([0, -0, '0px', '-0%', '+0.0rem', '00vh'])(
    'takes %s as a zero length',
    (value) => {
      expect(isZeroLength(value)).toBe(true);
    },
  );

  it.each([1, '0.1px', '1%', 'calc(0px)', '0PX'])(
    'does not take %s as a zero length',
    (value) => {
      expect(isZeroLength(value)).toBe(false);
    },
  );
});
