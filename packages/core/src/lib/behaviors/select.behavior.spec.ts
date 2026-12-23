import { describe, expect, it } from 'vitest';
import { findSelectedOption } from './select.behavior';

const options = [
  { value: 'fr', label: 'France' },
  { value: '', label: 'Not listed' },
];

describe('findSelectedOption', () => {
  it('finds the option of a value, the empty string included', () => {
    expect(findSelectedOption(options, 'fr')).toBe(options[0]);
    expect(findSelectedOption(options, '')).toBe(options[1]);
  });

  it('finds none for null or for a value outside the options', () => {
    expect(findSelectedOption(options, null)).toBeUndefined();
    expect(findSelectedOption(options, 'be')).toBeUndefined();
  });
});
