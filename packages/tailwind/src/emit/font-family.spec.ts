import { describe, expect, it } from 'vitest';
import { fontFamilyValue } from './font-family';

describe('fontFamilyValue', () => {
  it('quotes family names and leaves the generic families bare', () => {
    expect(
      fontFamilyValue([
        'Inter',
        'system-ui',
        'sans-serif',
        'Serif',
        'monospace',
      ]),
    ).toBe('"Inter", system-ui, sans-serif, Serif, monospace');
  });

  it('keeps var() references and already quoted names as they are', () => {
    expect(fontFamilyValue(['var(--font-brand)', "'Roboto Flex'"])).toBe(
      "var(--font-brand), 'Roboto Flex'",
    );
  });
});
