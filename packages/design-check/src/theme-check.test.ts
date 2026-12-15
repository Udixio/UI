// theme-check on small projects in a temporary directory: a theme.config.ts and the @udixio/theme of this repository,
// linked into the project's node_modules. The theme is read in a child process, from the project, as the command does.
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
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, it, onTestFinished } from 'vitest';
import type { Finding } from './finding';
import { formatFinding } from './finding';
import { checkTheme, runThemeCheck } from './theme-check';
import { loadThemeSnapshot } from './theme-snapshot';

// The packages folder of this repository: the theme the fixtures link to is in it.
const PACKAGES = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

// The packages a project can use to read its config (the loaders the command knows).
const LOADER_PACKAGES = new Set(['jiti', 'tsx']);

// Installs of the theme for the projects: one with jiti only, one with tsx only, one with neither. A config is then read
// with the loader the project has, and only with that one. Each install holds the built @udixio/theme, copied with a stub
// package.json that points at its dist only (the bare import of a package resolves to its source under vitest, which is
// another realm), and the dependencies of the theme.
let jitiInstallDir = '';
let tsxInstallDir = '';
let bareInstallDir = '';

// tsx is a dependency of packages/mcp, not of this package: the tsx-only install links the workspace's tsx from there.
const TSX_DIR = dirname(
  createRequire(join(PACKAGES, 'mcp', 'package.json')).resolve(
    'tsx/package.json',
  ),
);

async function createInstall(loaders: readonly string[]): Promise<string> {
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
  const themeModules = join(PACKAGES, 'theme', 'node_modules');
  for (const entry of await readdir(themeModules))
    if (
      !entry.startsWith('.') &&
      entry !== '@udixio' &&
      (!LOADER_PACKAGES.has(entry) || loaders.includes(entry))
    )
      await symlink(join(themeModules, entry), join(modules, entry), 'dir');
  if (loaders.includes('tsx'))
    await symlink(TSX_DIR, join(modules, 'tsx'), 'dir');
  return dir;
}

beforeAll(async () => {
  jitiInstallDir = await createInstall(['jiti']);
  tsxInstallDir = await createInstall(['tsx']);
  bareInstallDir = await createInstall([]);
});

afterAll(async () => {
  for (const dir of [jitiInstallDir, tsxInstallDir, bareInstallDir])
    await rm(dir, { recursive: true, force: true });
});

// A project in a temporary directory with these files, linked to an install of the theme.
async function projectWith(
  files: Readonly<Record<string, string>>,
  install = jitiInstallDir,
): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'theme-check-'));
  onTestFinished(() => rm(dir, { recursive: true, force: true }));
  await symlink(
    join(install, 'node_modules'),
    join(dir, 'node_modules'),
    'dir',
  );
  await writeFile(join(dir, 'package.json'), '{"type":"module"}');
  for (const [path, text] of Object.entries(files))
    await writeFile(join(dir, path), text);
  return dir;
}

// A project whose theme.config.ts exports the object given to defineConfig, with the imports the fixtures use.
const project = (body: string, install = jitiInstallDir): Promise<string> =>
  projectWith(
    {
      'theme.config.ts':
        "import { Color, Variants, defineConfig } from '@udixio/theme';\n" +
        'export default defineConfig(' +
        body +
        ');\n',
    },
    install,
  );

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
  const loaded = await loadThemeSnapshot(dir);
  if (loaded.status !== 'ok') assert.fail('the theme is installed');
  const coral = loaded.snapshot.roles.find((role) => role.name === 'coral');
  assert.ok(coral);
  const [finding] = await checkTheme(dir);
  assert.match(
    detailOf(finding),
    new RegExp('dark ' + coral.dark.hex + ' \\(hue'),
  );
});

it('reads the config in a child process: a config that ends the process is a theme that could not be read', async () => {
  const dir = await project('(process.exit(7), {})');
  const done = await run(dir);
  assert.equal(done.code, 3);
  assert.match(
    done.stderr,
    /could not be read: the child process ended with exit code 7/,
  );
});

// A config that imports a module without its extension: only a loader that resolves such imports reads it.
const extensionlessImport = (install: string): Promise<string> =>
  projectWith(
    {
      'palettes.ts':
        "import { Color } from '@udixio/theme';\nexport const moss = Color.fromHex('#4F7942');\n",
      'theme.config.ts':
        "import { Color, Variants, defineConfig } from '@udixio/theme';\n" +
        "import { moss } from './palettes';\n" +
        "export default defineConfig({ sourceColor: Color.fromHex('#635BFF'), variant: Variants.Udixio, palettes: { moss } });\n",
    },
    install,
  );

const MOSS_READING = [
  'INFO theme-palette moss: harmonised (given as a Color: hue kept, chroma from the source)',
];

it('reads the config with jiti when the project has jiti: an import without its extension', async () => {
  const dir = await extensionlessImport(jitiInstallDir);
  assert.deepEqual(
    (await checkTheme(dir)).map((finding) => formatFinding(finding)),
    MOSS_READING,
  );
});

it('reads the config with tsx when the project has tsx and no jiti: an import without its extension', async () => {
  const dir = await extensionlessImport(tsxInstallDir);
  assert.deepEqual(
    (await checkTheme(dir)).map((finding) => formatFinding(finding)),
    MOSS_READING,
  );
});

it('without a loader, an import without its extension is a theme that could not be read', async () => {
  const dir = await extensionlessImport(bareInstallDir);
  await assert.rejects(checkTheme(dir), /could not be read/);
});

it('a config that logs while it loads does not break the reading: the log is not the theme', async () => {
  const dir = await projectWith({
    'theme.config.ts':
      "import { Color, Variants, defineConfig } from '@udixio/theme';\n" +
      "console.log('loading the theme');\n" +
      "export default defineConfig({ sourceColor: Color.fromHex('#635BFF'), variant: Variants.Udixio, palettes: { tertiary: Color.fromHex('#00D4FF') } });\n",
  });
  assert.deepEqual(
    (await checkTheme(dir)).map((finding) => formatFinding(finding)),
    [
      'INFO theme-palette tertiary: harmonised (given as a Color: hue kept, chroma from the source)',
    ],
  );
});

// The test runner sets NODE_PATH to its own dependencies, where tsx may be found: this case guards that the child
// resolves its loader from the project only.
it("reads the config with Node's type stripping when the project has no loader", async () => {
  const dir = await project(
    "{ sourceColor: Color.fromHex('#635BFF'), variant: Variants.Udixio, palettes: { tertiary: Color.fromHex('#00D4FF') } }",
    bareInstallDir,
  );
  await writeFile(
    join(dir, 'theme.config.ts'),
    "import { Color, Variants, defineConfig } from '@udixio/theme';\n" +
      "type Role = 'tertiary';\nconst role: Role = 'tertiary';\n" +
      "export default defineConfig({ sourceColor: Color.fromHex('#635BFF'), variant: Variants.Udixio, palettes: { [role]: Color.fromHex('#00D4FF') } });\n",
  );
  assert.deepEqual(
    (await checkTheme(dir)).map((finding) => formatFinding(finding)),
    [
      'INFO theme-palette tertiary: harmonised (given as a Color: hue kept, chroma from the source)',
    ],
  );
});

it('without a loader, a config that Node cannot strip (an enum) is a theme that could not be read', async () => {
  const dir = await project(
    "{ sourceColor: Color.fromHex('#635BFF'), variant: Variants.Udixio, palettes: { tertiary: Color.fromHex('#00D4FF') } }",
    bareInstallDir,
  );
  await writeFile(
    join(dir, 'theme.config.ts'),
    "import { Color, Variants, defineConfig } from '@udixio/theme';\n" +
      "enum Role { Tertiary = 'tertiary' }\n" +
      "export default defineConfig({ sourceColor: Color.fromHex('#635BFF'), variant: Variants.Udixio, palettes: { [Role.Tertiary]: Color.fromHex('#00D4FF') } });\n",
  );
  const done = await run(dir);
  assert.equal(done.code, 3);
  assert.match(done.stderr, /enum is not supported/);
});

// Runs the command in-process and returns what it printed, each line followed by a newline as the terminal shows it.
async function run(projectDir: string) {
  const stdout: string[] = [];
  const stderr: string[] = [];
  const code = await runThemeCheck(projectDir, {
    stdout: (line) => stdout.push(line),
    stderr: (line) => stderr.push(line),
  });
  const text = (lines: string[]) => lines.map((line) => line + '\n').join('');
  return { code, stdout: text(stdout), stderr: text(stderr) };
}

it('the command prints the findings and exits 0; a folder that does not exist is a usage error', async () => {
  const dir = await project(
    "{ sourceColor: Color.fromHex('#635BFF'), variant: Variants.Udixio, palettes: { tertiary: Color.fromHex('#00D4FF') } }",
  );
  const done = await run(dir);
  assert.equal(done.code, 0, done.stderr);
  assert.match(done.stdout, /INFO theme-palette tertiary: harmonised/);
  assert.match(done.stdout, /theme: 0 warnings\n$/);
  const missing = await run(join(dir, 'nowhere'));
  assert.equal(missing.code, 2);
  assert.match(missing.stderr, /no such project folder/);
});

it('a project without @udixio/theme has no theme to check: INFO theme-unavailable, not a failure', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'theme-check-'));
  onTestFinished(() => rm(dir, { recursive: true, force: true }));
  await writeFile(join(dir, 'package.json'), '{"type":"module"}');
  assert.deepEqual(
    (await checkTheme(dir)).map((finding) => formatFinding(finding)),
    [
      'INFO theme-unavailable @udixio/theme: not installed in the project, so there is no theme to check',
    ],
  );
});
it('an accepted WARN is printed as INFO accepted with its reason, and is not counted as a warning', async () => {
  const dir = await project(
    "{ sourceColor: Color.fromHex('#635BFF'), variant: Variants.Udixio, palettes: { coral: Color.from({ hue: 27, chroma: 75, tone: 60 }) } }",
  );
  await mkdir(join(dir, '.udixio'), { recursive: true });
  await writeFile(
    join(dir, '.udixio', 'design.json'),
    JSON.stringify({
      accept: [
        {
          kind: 'theme-error-like',
          where: 'coral',
          reason: 'the coral is the brand red',
        },
      ],
    }),
  );
  const done = await run(dir);
  assert.equal(done.code, 0, done.stderr);
  assert.match(
    done.stdout,
    /INFO accepted theme-error-like coral: the coral is the brand red\n/,
  );
  assert.doesNotMatch(done.stdout, /WARN theme-error-like/);
  assert.match(done.stdout, /theme: 0 warnings\n$/);
});

it('a design.json whose accept entry has no reason stops the theme check with exit 3, and names the entry', async () => {
  const dir = await project(
    "{ sourceColor: Color.fromHex('#635BFF'), variant: Variants.Udixio }",
  );
  await mkdir(join(dir, '.udixio'), { recursive: true });
  await writeFile(
    join(dir, '.udixio', 'design.json'),
    JSON.stringify({ accept: [{ kind: 'theme-error-like' }] }),
  );
  const done = await run(dir);
  assert.equal(done.code, 3);
  assert.match(done.stderr, /accept\[0\] needs a "reason"/);
});
