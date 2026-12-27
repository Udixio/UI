import { describe, expect, it } from 'vitest';
import { loader, serializeThemeContext, Variants } from '../src';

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

describe('a palette of the variant replaced in the configuration', () => {
  it.each(['primary', 'secondary', 'tertiary', 'neutral', 'error'])(
    '%s keeps the colors of the variant when the recipe is the same',
    async (key) => {
      const hexes = async (palettes = {}) => {
        const { colors } = await loader(
          { sourceColor: '#0b5fff', variant: Variants.Udixio, palettes },
          false,
        );
        return [...colors.getAll()].map(([name, color]) => [name, color.hex]);
      };
      expect(await hexes({ [key]: (_context, base) => base })).toEqual(
        await hexes(),
      );
    },
  );
});

describe('a custom palette taken out at runtime', () => {
  it('takes its colors with it, and can come back', async () => {
    const api = await load(Variants.Udixio, false);
    api.palettes.sync({});
    expect([...api.colors.getAll().keys()]).not.toContain('brandContainer');
    for (const [, color] of api.colors.getAll()) {
      expect(color.hex).toMatch(/^#[0-9a-f]{6}$/i);
    }
    api.palettes.sync({ brand: '#FF5722' });
    expect(api.colors.get('onBrandContainer').hex).toMatch(/^#/);
  });
});

describe('serializeThemeContext', () => {
  it('holds a configured color in both modes, whichever is current', async () => {
    const api = await loader(
      {
        sourceColor: '#6750A4',
        variant: Variants.Udixio,
        isDark: true,
        colors: ({ context }) => ({
          primary: (color) =>
            color.afterResolution((resolved) =>
              resolved.withTone(context.isDark ? 80 : 30),
            ),
        }),
      },
      false,
    );
    const { colors, colorsByMode } = serializeThemeContext(api);
    expect(colorsByMode?.light.primary.tone).toBeCloseTo(30, 0);
    expect(colorsByMode?.dark.primary.tone).toBeCloseTo(80, 0);
    expect(colors).toEqual(colorsByMode?.dark);
    expect(api.context.isDark).toBe(true);
  });
});
