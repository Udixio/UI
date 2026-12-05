// theme-check on small projects in a temporary directory: a theme.config.ts and the @udixio/theme and @udixio/tailwind
// of this repository, linked into the project's node_modules.
import assert from 'node:assert/strict';
import {
  cp,
  mkdir,
  mkdtemp,
  readdir,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, it, onTestFinished } from 'vitest';
import type { Finding } from './finding';
import { formatFinding } from './finding';
import { loadTheme } from './theme-color-keys';
import { checkTheme, runThemeCheck } from './theme-check';

// The packages folder of this repository: the packages the fixtures link to are in it.
const PACKAGES = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

// The shared install the projects link, built once for this file (like a shared node_modules). It holds the built
// @udixio/theme and the theme's own dependencies, and @udixio/tailwind linked to this repository. The built theme is a
// copy of its dist, and its stub package.json points at that dist only: the bare import of a package resolves to its
// source under vitest (the "development" condition), which holds other Color classes than the built loader, so a
// config would not be accepted. A copy under node_modules is loaded as an installed package, so the config and the
// loader share one Color class.
let installDir = '';

async function createInstall(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'theme-check-install-'));
  const modules = join(dir, 'node_modules');
  const scope = join(modules, '@udixio');
  await mkdir(join(scope, 'theme'), { recursive: true });
  await cp(join(PACKAGES, 'theme', 'dist'), join(scope, 'theme', 'dist'), {
    recursive: true,
  });
  await writeFile(
    join(scope, 'theme', 'package.json'),
    JSON.stringify({
      name: '@udixio/theme',
      type: 'module',
      exports: {
        './package.json': './package.json',
        '.': { import: './dist/node.js' },
      },
    }),
  );
  await symlink(join(PACKAGES, 'tailwind'), join(scope, 'tailwind'), 'dir');
  const themeModules = join(PACKAGES, 'theme', 'node_modules');
  for (const entry of await readdir(themeModules))
    if (!entry.startsWith('.'))
      await symlink(join(themeModules, entry), join(modules, entry), 'dir');
  return dir;
}

beforeAll(async () => {
  installDir = await createInstall();
});

afterAll(() => rm(installDir, { recursive: true, force: true }));

// A project whose theme.config.ts has the given body (the object given to defineConfig).
async function project(body: string): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'theme-check-'));
  onTestFinished(() => rm(dir, { recursive: true, force: true }));
  await symlink(
    join(installDir, 'node_modules'),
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

// The role of a finding is the place it is about: the part of its message before the detail.
const roleOf = (finding: Finding): string =>
  finding.message.slice(0, finding.message.indexOf(': '));
// The detail of a finding: the part of its message after the place.
const detailOf = (finding: Finding): string =>
  finding.message.slice(finding.message.indexOf(': ') + 2);

const kindsOf = (findings: Finding[]) =>
  findings.map((finding) => finding.kind + ' ' + roleOf(finding));
const warningsOf = (findings: Finding[]) =>
  findings.filter((finding) => finding.level === 'WARN');

it('a custom palette that sits next to the error role reads as an error, in light or in dark', async () => {
  const dir = await project(
    "{ sourceColor: Color.fromHex('#635BFF'), variant: Variants.Udixio, palettes: { coral: Color.from({ hue: 27, chroma: 75, tone: 60 }) } }",
  );
  const findings = await checkTheme(dir);
  assert.deepEqual(kindsOf(warningsOf(findings)), ['theme-error-like coral']);
  assert.match(
    formatFinding(findings[0]),
    /^WARN theme-error-like coral: reads as an error: light #[0-9a-f]{6} \(hue 27, chroma 75\) against the error #[0-9a-f]{6} \(hue 12, chroma 60\)/,
  );
});

it('a tertiary far from the error role in hue and in chroma is fine', async () => {
  const dir = await project(
    "{ sourceColor: Color.fromHex('#635BFF'), variant: Variants.Udixio, palettes: { tertiary: Color.from({ hue: 221, chroma: 40, tone: 60 }) } }",
  );
  assert.deepEqual(warningsOf(await checkTheme(dir)), []);
});

it('each palette is reported as harmonised when given as a Color and as exact when given as hue/chroma, with no WARN for a role that differs', async () => {
  const dir = await project(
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

it('a token at the given colour tone that resolves to it is an INFO; one at another tone says what it resolves to', async () => {
  const dir = await project(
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

it('a token at the given colour tone of a harmonised palette that does not resolve to it is a WARN with both hexes and the fix', async () => {
  const dir = await project(
    "{ sourceColor: Color.fromHex('#635BFF'), variant: Variants.Udixio, palettes: { moss: Color.fromHex('#4F7942') }, colors: { mossPure: Color.fromPalette('moss', { tone: () => Color.fromHex('#4F7942').tone }), mossPale: Color.fromPalette('moss', { tone: () => 90 }) } }",
  );
  const findings = await checkTheme(dir);
  assert.deepEqual(
    warningsOf(findings).map((finding) => finding.kind + ' ' + roleOf(finding)),
    ['theme-palette-token moss'],
  );
  assert.match(
    formatFinding(warningsOf(findings)[0]),
    /^WARN theme-palette-token moss: mossPure \(moss at tone 47\) is meant to be the exact colour but resolves to #[0-9a-f]{6}, not the given #4f7942 \(the palette is harmonised\); fix: give the palette as \(\) => \(\{ hue: c\.hue, chroma: c\.chroma \}\)/,
  );
  const [last] = findings.slice(-1);
  assert.match(
    detailOf(last),
    /^mossPale \(moss at tone 90\) resolves to #[0-9a-f]{6} \(the given colour is #4f7942\)$/,
  );
});

it('a token named or commented "exact" at another tone also warns when the palette is harmonised', async () => {
  const dir = await project(
    "{ sourceColor: Color.fromHex('#635BFF'), variant: Variants.Udixio, palettes: { moss: Color.fromHex('#4F7942') }, colors: {\n// The exact moss, lighter.\nmossLight: Color.fromPalette('moss', { tone: () => 80 }) } }",
  );
  assert.deepEqual(warningsOf(await checkTheme(dir)).map(roleOf), ['moss']);
});

it('the same token on a palette given as hue/chroma resolves to the given colour: exact, no WARN', async () => {
  const dir = await project(
    "{ sourceColor: Color.fromHex('#635BFF'), variant: Variants.Udixio, palettes: { moss: () => ({ hue: Color.fromHex('#4F7942').hue, chroma: Color.fromHex('#4F7942').chroma }) }, colors: { mossPure: Color.fromPalette('moss', { tone: () => Color.fromHex('#4F7942').tone }) } }",
  );
  const findings = await checkTheme(dir);
  assert.deepEqual(warningsOf(findings), []);
  assert.equal(
    formatFinding(findings[1]),
    'INFO theme-palette-token moss: mossPure (moss at tone 47) resolves to #4f7942, exact in hue and chroma',
  );
});

it('the dark scheme of a role is the one the generator emits: the main role in dark, not a nested light read', async () => {
  const dir = await project(
    "{ sourceColor: Color.fromHex('#635BFF'), variant: Variants.Udixio, palettes: { coral: Color.from({ hue: 27, chroma: 75, tone: 60 }) } }",
  );
  const { theme } = await loadTheme(dir);
  theme.context.darkMode = true;
  const darkCoral = theme.colors.get('coral').hex;
  const [finding] = await checkTheme(dir);
  assert.match(detailOf(finding), new RegExp('dark ' + darkCoral + ' \\(hue'));
});

// Runs the command in-process and returns what it printed, each line followed by a newline as the terminal shows it.
async function run(args: string[]) {
  const stdout: string[] = [];
  const stderr: string[] = [];
  const code = await runThemeCheck(args, {
    stdout: (line) => stdout.push(line),
    stderr: (line) => stderr.push(line),
  });
  const text = (lines: string[]) => lines.map((line) => line + '\n').join('');
  return { code, stdout: text(stdout), stderr: text(stderr) };
}

it('the command prints the findings and exits 0, 2 on a usage mistake, 3 when the theme cannot be loaded', async () => {
  const dir = await project(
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
