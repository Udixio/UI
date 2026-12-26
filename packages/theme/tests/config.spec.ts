import { describe, expect, it } from 'vitest';

import { Color } from '../src/color/color.js';
import { defineConfig } from '../src/config/define-config.js';
import { loader } from '../src/loader/loader.js';
import { variant } from '../src/variant/variant.js';
import { Variants } from '../src/variant/variants/index.js';

describe('theme configuration', () => {
  it('accepts simple hex values for the source, colors and palettes', async () => {
    const api = await loader(
      defineConfig({
        sourceColor: '#6750A4',
        colors: {
          brand: '#FF5722',
          brandAlias: Color.alias('brand'),
          highlight: Color.fromPalette('accent', {
            tone: () => 60,
          }),
        },
        palettes: {
          accent: '#E91E63',
        },
      }),
      false,
    );

    expect(api.context.sourceColor).toBeInstanceOf(Color);
    expect(api.context.sourceColor.hex).toBe('#6750a4');
    expect(api.colors.get('brand').hex).toBe('#ff5722');
    expect(api.colors.get('brandAlias').hex).toBe('#ff5722');
    expect(api.colors.get('highlight').tone).toBe(60);
    expect(api.palettes.get('accent').hue).toBeCloseTo(
      Color.fromHex('#E91E63').hue,
      0,
    );
  });

  // `Variants.Fidelity` does not exist: where nothing checks the types, it reads as undefined.
  it.each([
    ['undefined', undefined],
    ['null', null],
    ['"udixio"', 'udixio'],
  ])(
    'refuses a variant that is %s, and names the ones to use',
    async (label, value) => {
      const config = { sourceColor: '#6750A4', variant: value as never };
      const message = new RegExp(
        `\`variant\` is ${label}, .*Variants\\.Udixio.*leave the option out`,
      );

      expect(() => defineConfig(config)).toThrow(message);
      await expect(loader(config, false)).rejects.toThrow(message);
    },
  );

  it('takes the default variant of the engine when the option is left out', async () => {
    const api = await loader(defineConfig({ sourceColor: '#6750A4' }), false);

    expect(api.context.variant).toBe(Variants.TonalSpot);
  });

  it('accepts a variant made by the user', async () => {
    const own = variant({
      name: 'own',
      palettes: Variants.TonalSpot.paletteCallbacks,
      customPalettes: Variants.TonalSpot.customPalettes,
      colors: Variants.TonalSpot.colors,
    });
    const api = await loader(
      defineConfig({ sourceColor: '#6750A4', variant: own }),
      false,
    );

    expect(api.context.variant).toBe(own);
  });

  it('normalizes dynamic hex source colors when the context reads them', async () => {
    const sourceColor = (context: { isDark: boolean }) =>
      context.isDark ? '#A08EC4' : '#6750A4';
    const api = await loader(defineConfig({ sourceColor }), false);

    expect(api.context.rawSourceColor).toBe(sourceColor);
    expect(api.context.sourceColor.hex).toBe('#6750a4');

    api.context.update({ isDark: true });

    expect(api.context.sourceColor.hex).toBe('#a08ec4');
  });

  it('also accepts Color instances for advanced configuration', async () => {
    const brand = Color.fromHex('#FF5722');
    const api = await loader(
      defineConfig({
        sourceColor: brand,
        colors: { brand },
        palettes: { accent: brand },
      }),
      false,
    );

    expect(api.context.sourceColor).toBe(brand);
    expect(api.colors.get('brand')).toBe(brand);
    expect(api.palettes.get('accent').hue).toBeCloseTo(brand.hue, 0);
  });

  it('initializes a shared dynamic Color independently for each theme', async () => {
    const highlight = Color.fromPalette('accent', { tone: () => 60 });
    const first = await loader(
      defineConfig({
        sourceColor: '#6750A4',
        colors: { highlight },
        palettes: { accent: '#E91E63' },
      }),
      false,
    );
    const second = await loader(
      defineConfig({
        sourceColor: '#6750A4',
        colors: { highlight },
        palettes: { accent: '#00A896' },
      }),
      false,
    );

    expect(first.colors.get('highlight').hue).not.toBeCloseTo(
      second.colors.get('highlight').hue,
      0,
    );
  });

  it('invalidates dynamic colors when a palette is overridden', async () => {
    const api = await loader(
      defineConfig({
        sourceColor: '#6750A4',
        palettes: { accent: '#E91E63' },
        colors: {
          highlight: Color.fromPalette('accent', { tone: () => 50 }),
        },
      }),
      false,
    );
    const highlight = api.colors.get('highlight');
    const before = highlight.hex;

    api.palettes.override({ accent: Color.fromHex('#00A896') });

    expect(highlight.hex).not.toBe(before);
  });

  it('invalidates generated variant colors when the source changes', async () => {
    const api = await loader(defineConfig({ sourceColor: '#6750A4' }), false);
    const primary = api.colors.get('primary');
    const primaryPalette = api.palettes.get('primary');
    const before = primary.hex;

    api.context.update({ sourceColor: '#B3261E' });

    expect(primaryPalette.hue).not.toBeCloseTo(Color.fromHex('#6750A4').hue, 0);
    expect(primary.hex).not.toBe(before);
  });

  it('keeps a variant palette current while an override hides it', async () => {
    const greenSource = '#A7D292';
    const redSource = '#FFB3AA';
    const blueOverride = '#9CCAFB';
    const api = await loader(
      defineConfig({
        sourceColor: greenSource,
        palettes: { primary: blueOverride },
      }),
      false,
    );

    expect(api.palettes.get('primary').hue).toBeCloseTo(
      Color.fromHex(blueOverride).hue,
      0,
    );

    api.context.update({ sourceColor: redSource });
    api.palettes.sync(undefined);

    expect(api.palettes.get('primary').hue).toBeCloseTo(
      Color.fromHex(redSource).hue,
      0,
    );
  });

  it('composes palette overrides with the active variant base', async () => {
    const api = await loader(
      defineConfig({
        sourceColor: '#6750A4',
        palettes: {
          tertiary: (_context, base) => {
            if (!base) throw new Error('Expected an inherited palette base');
            return { ...base, chroma: base.chroma + 10 };
          },
        },
      }),
      false,
    );

    const inheritedBefore = api.context.variant.palettesFor(
      api.context,
    ).tertiary;
    expect(api.palettes.get('tertiary').hue).toBeCloseTo(
      inheritedBefore.hue,
      8,
    );
    expect(api.palettes.get('tertiary').chroma).toBeCloseTo(
      inheritedBefore.chroma + 10,
      8,
    );

    api.context.update({ sourceColor: '#B3261E' });

    const inheritedAfter = api.context.variant.palettesFor(
      api.context,
    ).tertiary;
    expect(api.palettes.get('tertiary').hue).toBeCloseTo(inheritedAfter.hue, 8);
    expect(api.palettes.get('tertiary').chroma).toBeCloseTo(
      inheritedAfter.chroma + 10,
      8,
    );

    api.palettes.override({
      tertiary: (_context, base) => {
        if (!base) throw new Error('Expected an inherited palette base');
        return { ...base, chroma: base.chroma + 20 };
      },
    });

    expect(api.palettes.get('tertiary').chroma).toBeCloseTo(
      inheritedAfter.chroma + 20,
      8,
    );

    api.context.update({ variant: Variants.Vibrant });

    const inheritedVibrant = api.context.variant.palettesFor(
      api.context,
    ).tertiary;
    expect(api.palettes.get('tertiary').hue).toBeCloseTo(
      inheritedVibrant.hue,
      8,
    );
    expect(api.palettes.get('tertiary').chroma).toBeCloseTo(
      inheritedVibrant.chroma + 20,
      8,
    );

    api.palettes.sync(undefined);

    expect(api.palettes.get('tertiary').hue).toBeCloseTo(
      inheritedVibrant.hue,
      8,
    );
    expect(api.palettes.get('tertiary').chroma).toBeCloseTo(
      inheritedVibrant.chroma,
      8,
    );
  });

  it('modifies an existing dynamic color without freezing its source', async () => {
    const api = await loader(
      defineConfig({
        sourceColor: '#6750A4',
        colors: {
          surface: (color) => color.withTone(color.tone + 2),
        },
      }),
      false,
    );

    const surface = api.colors.get('surface');
    expect(surface.tone).toBe(100);

    api.context.update({ isDark: true });

    expect(surface.tone).toBeCloseTo(6, 0);
  });

  it('reapplies configured colors when the variant changes', async () => {
    const api = await loader(
      defineConfig({
        sourceColor: '#6750A4',
        colors: {
          brand: '#FF5722',
          surface: (color) => color.withTone(color.tone + 2),
        },
      }),
      false,
    );

    api.context.update({ variant: Variants.Vibrant });

    expect(api.colors.get('brand').hex).toBe('#ff5722');
    expect(api.colors.get('surface').tone).toBeCloseTo(99, 0);
  });

  it('runs default customizations before palette resolution rules', async () => {
    const constrained = Color.fromPalette('accent', {
      tone: () => 50,
      adjustTone: ({ tone }) => Math.min(60, tone),
      chromaMultiplier: () => 2,
    });

    const api = await loader(
      defineConfig({
        sourceColor: '#6750A4',
        colors: {
          before: constrained.transform((color) =>
            color.withTone(color.tone + 20).withChroma(10),
          ),
          after: constrained.afterResolution().withTone(80).withChroma(10),
          callbackAfter: constrained,
        },
        palettes: {
          accent: '#E91E63',
        },
      }),
      false,
    );

    expect(api.colors.get('before').tone).toBe(60);
    expect(api.colors.get('before').chroma).toBeCloseTo(20, 0);
    expect(api.colors.get('after').tone).toBeCloseTo(80, 0);
    expect(api.colors.get('after').chroma).toBeCloseTo(10, 0);

    api.colors.addColors({
      callbackAfter: (color) =>
        color.afterResolution((resolved) =>
          resolved.withTone(Math.min(100, resolved.tone + 20)),
        ),
    });

    expect(api.colors.get('callbackAfter').tone).toBeCloseTo(70, 0);
  });
});

describe('colors.syncConfiguredColors', () => {
  it('replaces the configured layer instead of stacking it', async () => {
    const api = await loader({
      sourceColor: '#6750A4',
      colors: { surface: (color) => color.withTone(90) },
    });
    expect(api.colors.get('surface').tone).toBeCloseTo(90, 0);

    api.colors.syncConfiguredColors({
      surface: (color) => color.withTone(80),
    });
    expect(api.colors.get('surface').tone).toBeCloseTo(80, 0);

    api.colors.syncConfiguredColors(undefined);
    const fresh = await loader({ sourceColor: '#6750A4' });
    expect(api.colors.get('surface').tone).toBeCloseTo(
      fresh.colors.get('surface').tone,
      3,
    );
  });
});
