import { describe, expect, it } from 'vitest';
import { createFinding } from './finding';
import { labelPlace, placeEnd } from './finding-label';

describe('placeEnd', () => {
  it('is where the first colon and space outside quotes is', () => {
    expect(placeEnd('a.cta "Start" (section 2): covered')).toBe(
      'a.cta "Start" (section 2)'.length,
    );
  });

  it('does not stop at a colon inside the quoted text of the place', () => {
    const where = '"Plans: from 9 euros" (section 3)';
    expect(placeEnd(where + ': clipped by div')).toBe(where.length);
  });

  it('is the length of a message that has no detail', () => {
    expect(placeEnd('section 2')).toBe('section 2'.length);
  });
});

describe('labelPlace', () => {
  it('inserts the label after the place and before the detail', () => {
    const finding = createFinding(
      'FAIL',
      'small-control',
      'button.x "Close" (section 3)',
      '12x12 (needs 24x24)',
    );
    expect(labelPlace(finding, '[390px]')).toEqual({
      level: 'FAIL',
      kind: 'small-control',
      message: 'button.x "Close" (section 3) [390px]: 12x12 (needs 24x24)',
    });
  });

  it('labels a finding whose place quotes a colon', () => {
    const finding = createFinding('WARN', 'x', '"a: b"', 'detail');
    expect(labelPlace(finding, '(tab Two)').message).toBe(
      '"a: b" (tab Two): detail',
    );
  });
});
