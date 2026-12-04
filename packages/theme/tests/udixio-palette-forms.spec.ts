import { describe, expect, it } from 'vitest';

import { Color } from '../src/color/color.base.js';
import { defineConfig } from '../src/config/index.js';
import { loader } from '../src/loader/loader.js';
import { Variants } from '../src/variant/variants/index.js';

const SOURCE = '#635BFF';
const BRAND = '#00D4FF';

const channels = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** Equal to the expected hex, allowing one step per channel for rounding. */
const isWithinRounding = (actual: string, expected: string) =>
  channels(actual).every(
    (channel, i) => Math.abs(channel - channels(expected)[i]) <= 1,
  );

const setup = async () =>
  loader(defineConfig({ sourceColor: SOURCE, variant: Variants.Udixio }), true);

describe('udixio tertiary palette: harmonised or exact', () => {
  it('harmonised form keeps the colour hue and takes the source chroma', async () => {
    const brand = Color.fromHex(BRAND);
    const api = await setup();
    api.palettes.override({ tertiary: brand });

    const palette = api.palettes.get('tertiary');
    expect(palette.hue).toBeCloseTo(brand.hue, 3);
    expect(palette.chroma).toBeCloseTo(api.context.sourceColor.chroma, 3);
    expect(palette.chroma).not.toBeCloseTo(brand.chroma, 1);
  });

  it('exact form copies the colour hue and chroma', async () => {
    const brand = Color.fromHex(BRAND);
    const api = await setup();
    api.palettes.override({
      tertiary: () => ({ hue: brand.hue, chroma: brand.chroma }),
    });

    const palette = api.palettes.get('tertiary');
    expect(palette.hue).toBeCloseTo(brand.hue, 3);
    expect(palette.chroma).toBeCloseTo(brand.chroma, 3);
  });

  it('a token is the brand colour only when the palette is exact', async () => {
    const brand = Color.fromHex(BRAND);
    const api = await setup();
    api.palettes.override({
      tertiary: () => ({ hue: brand.hue, chroma: brand.chroma }),
    });
    api.colors.update(
      'brand',
      Color.fromPalette('tertiary', { tone: () => brand.tone }),
    );

    expect(isWithinRounding(api.colors.get('brand').hex, BRAND)).toBe(true);
  });

  it('the config example gives an exact brand token', async () => {
    const brand = Color.fromHex(BRAND);
    const api = await loader(
      defineConfig({
        sourceColor: SOURCE,
        variant: Variants.Udixio,
        palettes: {
          brandPalette: () => ({ hue: brand.hue, chroma: brand.chroma }),
        },
        colors: {
          brand: Color.fromPalette('brandPalette', { tone: () => brand.tone }),
        },
      }),
      true,
    );

    expect(isWithinRounding(api.colors.get('brand').hex, BRAND)).toBe(true);
  });

  it('the same token drifts from a brand colour off the gamut edge when the palette is harmonised', async () => {
    const brand = Color.fromHex('#2E7D32');
    const exact = await setup();
    exact.palettes.override({
      tertiary: () => ({ hue: brand.hue, chroma: brand.chroma }),
    });
    exact.colors.update(
      'brand',
      Color.fromPalette('tertiary', { tone: () => brand.tone }),
    );

    const harmonised = await setup();
    harmonised.palettes.override({ tertiary: brand });
    harmonised.colors.update(
      'brand',
      Color.fromPalette('tertiary', { tone: () => brand.tone }),
    );

    expect(isWithinRounding(exact.colors.get('brand').hex, '#2E7D32')).toBe(
      true,
    );
    expect(harmonised.colors.get('brand').hex).not.toBe(
      exact.colors.get('brand').hex,
    );
  });

  it('a custom palette main role takes the primary tone', async () => {
    const api = await loader(
      defineConfig({
        sourceColor: SOURCE,
        variant: Variants.Udixio,
        palettes: { brand: Color.fromHex(BRAND) },
      }),
      true,
    );

    expect(api.colors.get('brand').tone).toBeCloseTo(
      api.colors.get('primary').tone,
      5,
    );
  });

  it('the tertiary role is the palette at the primary tone, clamped to 20–80', async () => {
    const api = await loader(
      defineConfig({ sourceColor: '#FFFFFF', variant: Variants.Udixio }),
      true,
    );

    expect(api.colors.get('primary').tone).toBeLessThan(20);
    expect(api.colors.get('tertiary').tone).toBeCloseTo(20, 5);
  });
});
