// The colors of the home page's theme act: what the engine gives each step of the theme file.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Color } from '@udixio/theme';
import {
  BRAND,
  contrastRatio,
  loadThemeSteps,
  OCEAN,
  THEME_STEP_IDS,
  themeRoles,
} from '../src/components/home/themeSteps.ts';

const color = (hex) => Color.fromHex(hex);
/** The swatches that the page offers (SourceColors.tsx). */
const SWATCHES = [
  '#D0BCFE',
  '#FF5A36',
  '#FFC400',
  '#7BD13B',
  '#00C2A8',
  '#2F6BFF',
];
const hueGap = (a, b) => Math.abs(((a - b + 540) % 360) - 180);

test('the contrast ratio is the one of WCAG', () => {
  assert.equal(
    contrastRatio(color('#000000'), color('#FFFFFF')).toFixed(1),
    '21.0',
  );
  assert.equal(
    contrastRatio(color('#767676'), color('#FFFFFF')).toFixed(2),
    '4.54',
  );
});

test('the roles are the class names of a theme with nothing but a color', async () => {
  const roles = await themeRoles(color('#D0BCFE'));
  assert.equal(new Set(roles).size, roles.length);
  for (const role of ['primary', 'on-primary-container', 'surface-container'])
    assert.ok(roles.includes(role), role);
  assert.ok(!roles.some((role) => role.includes('brand')));
});

test('every variant reads the color its own way, and follows the color and the mode', async () => {
  const mode = { sourceColor: color('#D0BCFE'), isDark: true };
  const colorsOf = await loadThemeSteps(mode);
  const variants = ['tonalSpot', 'neutral', 'vibrant', 'expressive', 'udixio'];
  const palette = (colors) =>
    ['primary', 'secondary', 'tertiary']
      .map((role) => colors.theme[`--color-${role}`])
      .join();
  const first = colorsOf(mode);
  assert.equal(new Set(variants.map((id) => palette(first[id]))).size, 5);

  const other = colorsOf({ ...mode, sourceColor: color('#00C2A8') });
  const light = colorsOf({ ...mode, isDark: false });
  for (const id of THEME_STEP_IDS) {
    assert.notEqual(palette(other[id]), palette(first[id]), id);
    assert.notEqual(palette(light[id]), palette(first[id]), id);
  }
  assert.deepEqual(colorsOf(mode), first, 'a color picked again is the same');
});

test('the brand color has its roles, in its own hue', async () => {
  const mode = { sourceColor: color('#D0BCFE'), isDark: true };
  const { udixio, brand } = (await loadThemeSteps(mode))(mode);
  for (const role of ['brand', 'on-brand', 'brand-container'])
    assert.equal(udixio.theme[`--color-${role}`], undefined);
  assert.ok(
    hueGap(color(brand.theme['--color-brand']).hue, color(BRAND).hue) < 8,
  );
  for (const role of ['on-brand', 'brand-container', 'on-brand-container'])
    assert.match(brand.theme[`--color-${role}`], /^#[0-9a-f]{6}$/i);
});

test('the sub-theme takes the hue of its color', async () => {
  const mode = { sourceColor: color('#FF5A36'), isDark: true };
  const { subTheme } = (await loadThemeSteps(mode))(mode);
  assert.ok(
    hueGap(color(subTheme.ocean['--color-primary']).hue, color(OCEAN).hue) < 12,
  );
  assert.notEqual(
    subTheme.theme['--color-primary'],
    subTheme.ocean['--color-primary'],
  );
});

test('a higher contrast level moves the text away from its background, whatever the color and the mode', async () => {
  const colorsOf = await loadThemeSteps({
    sourceColor: color(SWATCHES[0]),
    isDark: true,
  });
  const wheel = Array.from(
    { length: 24 },
    (_, index) => Color.from({ hue: index * 15, chroma: 60, tone: 60 }).hex,
  );
  for (const hex of [...SWATCHES, '#000000', '#FFFFFF', ...wheel])
    for (const isDark of [true, false]) {
      const { standard, contrast } = colorsOf({
        sourceColor: color(hex),
        isDark,
      });
      assert.ok(standard.contrast >= 4.5, `${hex} ${isDark}`);
      assert.ok(
        contrast.contrast > standard.contrast + 1,
        `${hex} ${isDark}: ${standard.contrast} to ${contrast.contrast}`,
      );
    }
});
