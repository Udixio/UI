import { describe, expect, it } from 'vitest';
import { isZeroLength, lengthNumberOf, lengthOf } from './length.js';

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

describe('the number of a length string', () => {
  it.each([['-2.5px', -2.5], ['1e2%', 100], ['.5rem', 0.5], ['+3.vw', 3]])('reads the number of %s as %s', (value, number) => {
    expect(lengthNumberOf(value)).toBe(number);
  });

  it.each(['10PX', 'calc(1px)', '10 px', '50', '1e999px', 'var(--a)', ''])('does not read %j as a length', (value) => {
    expect(lengthNumberOf(value)).toBeUndefined();
  });
});
