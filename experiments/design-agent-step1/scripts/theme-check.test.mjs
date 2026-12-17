// theme-check on small projects in a temporary directory: a theme.config.ts and the shared install of step 0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { ROOT, STEP0_ROOT } from './experiment.mjs';
import { checkTheme, formatFinding } from './theme-check.mjs';
import { loadTheme } from '../tools/eslint-plugin-udixio/theme-color-keys.mjs';

const execFileAsync = promisify(execFile);
const THEME_CHECK = join(ROOT, 'scripts', 'theme-check.mjs');

// A project whose theme.config.ts has the given body (the object given to defineConfig).
async function project(t, body) {
  const dir = await mkdtemp(join(tmpdir(), 'theme-check-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await symlink(
    join(STEP0_ROOT, 'shared', 'node_modules'),
    join(dir, 'node_modules'),
    'dir',
  );
  await writeFile(join(dir, 'package.json'), '{"type":"module"}');
  await writeFile(
    join(dir, 'theme.config.ts'),
    "import { defineConfig } from '@udixio/tailwind';\n" +
      "import { Color, Variants } from '@udixio/theme';\n" +
      'export default defineConfig(' +
      body +
      ');\n',
  );
  return dir;
}

const kindsOf = (findings) =>
  findings.map((finding) => finding.kind + ' ' + finding.role);
const warningsOf = (findings) =>
  findings.filter((finding) => finding.level === 'WARN');

test('a custom palette that sits next to the error role reads as an error, in light or in dark', async (t) => {
  const dir = await project(
    t,
    "{ sourceColor: Color.fromHex('#635BFF'), variant: Variants.Udixio, palettes: { coral: Color.from({ hue: 27, chroma: 75, tone: 60 }) } }",
  );
  const findings = await checkTheme(dir);
  assert.deepEqual(kindsOf(warningsOf(findings)), ['theme-error-like coral']);
  assert.match(
    formatFinding(findings[0]),
    /^WARN theme-error-like coral: reads as an error: light #[0-9a-f]{6} \(hue 27, chroma 75\) against the error #[0-9a-f]{6} \(hue 12, chroma 60\)/,
  );
});

test('a tertiary far from the error role in hue and in chroma is fine', async (t) => {
  const dir = await project(
    t,
    "{ sourceColor: Color.fromHex('#635BFF'), variant: Variants.Udixio, palettes: { tertiary: Color.from({ hue: 221, chroma: 40, tone: 60 }) } }",
  );
  assert.deepEqual(warningsOf(await checkTheme(dir)), []);
});

test('each palette is reported as harmonised when given as a Color and as exact when given as hue/chroma, with no WARN for a role that differs', async (t) => {
  const dir = await project(
    t,
    "{ sourceColor: Color.fromHex('#635BFF'), variant: Variants.Udixio, palettes: { tertiary: Color.fromHex('#00D4FF'), moss: () => ({ hue: 130, chroma: 40 }) } }",
  );
  const findings = await checkTheme(dir);
  assert.deepEqual(
    findings.map((finding) => formatFinding(finding)),
    [
      'INFO theme-palette tertiary: harmonised (given as a Color: hue kept, chroma from the source)',
      'INFO theme-palette moss: exact (given as hue/chroma)',
    ],
  );
});

test('a token at the given colour tone that resolves to it is an INFO; one at another tone says what it resolves to', async (t) => {
  const dir = await project(
    t,
    "{ sourceColor: Color.fromHex('#635BFF'), variant: Variants.Udixio, palettes: { tertiary: Color.fromHex('#00D4FF') }, colors: { signatureCyan: Color.fromPalette('tertiary', { tone: () => Color.fromHex('#00D4FF').tone }), signatureMist: Color.fromPalette('tertiary', { tone: () => 95 }) } }",
  );
  const findings = await checkTheme(dir);
  assert.deepEqual(warningsOf(findings), []);
  assert.deepEqual(
    findings.slice(1).map((finding) => formatFinding(finding)),
    [
      'INFO theme-palette-token tertiary: signatureCyan (tertiary at tone 79) resolves to the given colour #00d4ff',
      'INFO theme-palette-token tertiary: signatureMist (tertiary at tone 95) resolves to #dcf5ff (the given colour is #00d4ff)',
    ],
  );
});

test('a token at the given colour tone of a harmonised palette that does not resolve to it is a WARN with both hexes and the fix', async (t) => {
  const dir = await project(
    t,
    "{ sourceColor: Color.fromHex('#635BFF'), variant: Variants.Udixio, palettes: { moss: Color.fromHex('#4F7942') }, colors: { mossPure: Color.fromPalette('moss', { tone: () => Color.fromHex('#4F7942').tone }), mossPale: Color.fromPalette('moss', { tone: () => 90 }) } }",
  );
  const findings = await checkTheme(dir);
  assert.deepEqual(
    warningsOf(findings).map((finding) => finding.kind + ' ' + finding.role),
    ['theme-palette-token moss'],
  );
  assert.match(
    formatFinding(warningsOf(findings)[0]),
    /^WARN theme-palette-token moss: mossPure \(moss at tone 47\) is meant to be the exact colour but resolves to #[0-9a-f]{6}, not the given #4f7942 \(the palette is harmonised\); fix: give the palette as \(\) => \(\{ hue: c\.hue, chroma: c\.chroma \}\)/,
  );
  assert.match(
    findings.at(-1).detail,
    /^mossPale \(moss at tone 90\) resolves to #[0-9a-f]{6} \(the given colour is #4f7942\)$/,
  );
});

test('a token named or commented "exact" at another tone also warns when the palette is harmonised', async (t) => {
  const dir = await project(
    t,
    "{ sourceColor: Color.fromHex('#635BFF'), variant: Variants.Udixio, palettes: { moss: Color.fromHex('#4F7942') }, colors: {\n// The exact moss, lighter.\nmossLight: Color.fromPalette('moss', { tone: () => 80 }) } }",
  );
  assert.deepEqual(
    warningsOf(await checkTheme(dir)).map((finding) => finding.role),
    ['moss'],
  );
});

test('the same token on a palette given as hue/chroma resolves to the given colour: exact, no WARN', async (t) => {
  const dir = await project(
    t,
    "{ sourceColor: Color.fromHex('#635BFF'), variant: Variants.Udixio, palettes: { moss: () => ({ hue: Color.fromHex('#4F7942').hue, chroma: Color.fromHex('#4F7942').chroma }) }, colors: { mossPure: Color.fromPalette('moss', { tone: () => Color.fromHex('#4F7942').tone }) } }",
  );
  const findings = await checkTheme(dir);
  assert.deepEqual(warningsOf(findings), []);
  assert.equal(
    formatFinding(findings[1]),
    'INFO theme-palette-token moss: mossPure (moss at tone 47) resolves to #4f7942, exact in hue and chroma',
  );
});

test('the dark scheme of a role is the one the generator emits: the main role in dark, not a nested light read', async (t) => {
  const dir = await project(
    t,
    "{ sourceColor: Color.fromHex('#635BFF'), variant: Variants.Udixio, palettes: { coral: Color.from({ hue: 27, chroma: 75, tone: 60 }) } }",
  );
  const { theme } = await loadTheme(dir);
  theme.context.darkMode = true;
  const darkCoral = theme.colors.get('coral').hex;
  const [finding] = await checkTheme(dir);
  assert.match(finding.detail, new RegExp('dark ' + darkCoral + ' \\(hue'));
});

async function run(args) {
  try {
    const { stdout, stderr } = await execFileAsync(process.execPath, [
      THEME_CHECK,
      ...args,
    ]);
    return { code: 0, stdout, stderr };
  } catch (error) {
    return { code: error.code, stdout: error.stdout, stderr: error.stderr };
  }
}

test('the command prints the findings and exits 0, 2 on a usage mistake, 3 when the theme cannot be loaded', async (t) => {
  const dir = await project(
    t,
    "{ sourceColor: Color.fromHex('#635BFF'), variant: Variants.Udixio, palettes: { tertiary: Color.fromHex('#00D4FF') } }",
  );
  const done = await run([dir]);
  assert.equal(done.code, 0, done.stderr);
  assert.match(done.stdout, /INFO theme-palette tertiary: harmonised/);
  assert.match(done.stdout, /theme: 0 warnings\n$/);
  assert.equal((await run([])).code, 2);
  const missing = await run([join(dir, 'nowhere')]);
  assert.equal(missing.code, 3);
  assert.match(missing.stderr, /theme-check error:/);
});
