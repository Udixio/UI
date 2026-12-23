import { describe, expect, it } from 'vitest';
import { loader, Variants } from '../src';

const variants = Object.values(Variants);

const load = (variant: (typeof variants)[number], isDark: boolean) =>
  loader(
    {
      sourceColor: '#6750A4',
      variant,
      isDark,
      palettes: { brand: '#FF5722' },
    },
    false,
  );

describe.each(variants.map((variant) => [variant.name, variant] as const))(
  'a custom palette with the %s variant',
  (_name, variant) => {
    it.each([false, true])(
      'resolves every color (dark: %s)',
      async (isDark) => {
        const { colors } = await load(variant, isDark);
        for (const [, color] of colors.getAll()) {
          expect(color.hex).toMatch(/^#[0-9a-f]{6}$/i);
        }
        expect(
          colors.get('onBrand').contrastWith(colors.get('brand')),
        ).toBeGreaterThanOrEqual(4.5);
      },
    );
  },
);

describe('the dim colors of a custom palette', () => {
  it.each([
    ['brandDim', 'brand'],
    ['brandFixedDim', 'brandFixed'],
  ])('%s is darker than %s', async (dim, base) => {
    const { colors } = await load(Variants.TonalSpot, false);
    expect(colors.get(dim).tone).toBeLessThan(colors.get(base).tone);
  });
});
