// What the theme engine gives the home page, and the colors that the page takes from it at each step.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Color } from '@udixio/theme';
import { runEngine, sourceOf } from '../src/components/home/engine.ts';
import { paintOfStep } from '../src/components/home/paint.ts';
import { STEP } from '../src/components/home/steps.ts';

const START = { hue: 25, own: {}, contrast: 0 };
const hueGap = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5]
    .map((at) => parseInt(hex.slice(at, at + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
};
const contrastOf = ({ variables }) =>
  ratio(variables['--color-outline'], variables['--color-surface']);

test('the hue of the wheel is the hue of the theme', async () => {
  for (const hue of [25, 180, 300]) {
    const theme = await runEngine({ ...START, hue });
    assert.equal(theme.source, sourceOf(hue));
    assert.ok(hueGap(Color.fromHex(theme.source).hue, hue) < 6, `${hue}`);
    assert.ok(hueGap(theme.palettes.primary.hue, hue) < 6, `${hue}`);
  }
});

test('a palette that is given its own hue leaves the others alone', async () => {
  const before = await runEngine(START);
  const after = await runEngine({ ...START, own: { tertiary: 220 } });
  assert.ok(hueGap(after.palettes.tertiary.hue, 220) < 1);
  assert.notEqual(
    after.variables['--color-tertiary'],
    before.variables['--color-tertiary'],
  );
  for (const name of ['primary', 'secondary', 'neutral'])
    assert.deepEqual(after.palettes[name], before.palettes[name], name);
});

test('the contrast moves the roles along their palettes', async () => {
  const themes = await Promise.all(
    [-1, 0, 1].map((contrast) => runEngine({ ...START, contrast })),
  );
  const [low, normal, high] = themes.map(contrastOf);
  assert.ok(low < normal && normal < high, `${low} < ${normal} < ${high}`);
  assert.deepEqual(themes[0].palettes, themes[2].palettes);
});

test('the words of every step can be read, whatever the reader sets', async () => {
  const problems = [];
  for (const dark of [false, true]) {
    const [blue, pink, yellow] = await Promise.all(
      ['#1D4DFF', '#FF5470', '#E8A200'].map((source) =>
        runEngine({ ...START, dark }, source),
      ),
    );
    const settings = [0, 60, 120, 180, 240, 300].flatMap((hue) =>
      [-1, 0, 0.5, 1].map((contrast) => ({ ...START, hue, contrast, dark })),
    );
    for (const setting of settings) {
      const theme = await runEngine(setting);
      const { hue, contrast } = setting;
      const world = { switch: blue, date: pink, kind: yellow, reader: theme };
      for (const [name, step] of Object.entries(STEP))
        for (const on of [false, true]) {
          const paint = paintOfStep(step, { world, theme, on, open: false });
          const words = ratio(paint['--ink'], paint['--ground']);
          if (words < 4.5)
            problems.push(
              `${name}, hue ${hue}, contrast ${contrast}, dark ${dark}: ${words}`,
            );
          if (step !== STEP.date && step !== STEP.kind) continue;
          const carried = ratio(paint['--on-disc'], paint['--disc']);
          if (carried < 4.5)
            problems.push(`${name}, dark ${dark}: the disc ${carried}`);
        }
    }
  }
  assert.deepEqual(problems, []);
});
