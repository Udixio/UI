// The colors of the home page's theme act: what the engine gives each step of the theme file.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Color } from '@udixio/theme';
import {
  BRAND,
  loadThemeSteps,
  THEME_STEP_IDS,
  themeRoles,
} from '../src/components/home/themeSteps.ts';

const color = (hex) => Color.fromHex(hex);
const hueGap = (a, b) => Math.abs(((a - b + 540) % 360) - 180);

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
  const variants = ['neutral', 'expressive', 'udixio'];
  const palette = (colors) =>
    ['primary', 'secondary', 'tertiary']
      .map((role) => colors[`--color-${role}`])
      .join();
  const first = colorsOf(mode);
  assert.equal(new Set(variants.map((id) => palette(first[id]))).size, 3);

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
    assert.equal(udixio[`--color-${role}`], undefined);
  assert.ok(hueGap(color(brand['--color-brand']).hue, color(BRAND).hue) < 8);
  for (const role of ['on-brand', 'brand-container', 'on-brand-container'])
    assert.match(brand[`--color-${role}`], /^#[0-9a-f]{6}$/i);
});

test('the finished file raises the contrast of every step before it', async () => {
  const mode = { sourceColor: color('#D0BCFE'), isDark: true };
  const { brand, file } = (await loadThemeSteps(mode))(mode);
  const gap = (theme) =>
    Math.abs(
      color(theme['--color-tertiary']).tone -
        color(theme['--color-on-tertiary']).tone,
    );
  assert.ok(gap(file) > gap(brand), `${gap(brand)} to ${gap(file)}`);
});
