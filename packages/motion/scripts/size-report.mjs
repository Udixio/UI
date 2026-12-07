/**
 * Measures the weight of @udixio/motion and of the motion part of each adapter, and writes size-report.json: the file
 * the documentation prints (apps/doc/src/lib/motion-facts.ts reads it). The lines of .size-limit.mjs measure and limit nothing:
 * this report is the alert, what the bundles weigh (spec §6.6).
 *
 * - Entries: `size-limit --json`, the tool and the bundle of the lines of .size-limit.mjs, gzipped at level 9. Each figure is one
 *   entry alone: its own code and the shared code it imports, so the figures of entries that share code overlap. Two kinds of line
 *   are the exceptions, both explained in .size-limit.mjs: `engine`, the files of the engine entry alone, gzipped one by one, and
 *   the entries that add to a page with the core (`states`, `drivers`, `axis-split`, `continuous`, `scope`), which
 *   measure what each adds to the core.
 * - Adapters: every module of the motion part of an adapter (lib/motion, and for React the useMotion* hooks of
 *   lib/hooks), bundled with esbuild (ESM, minified, tree-shaken) with `@udixio/*`, `react`, `@angular/*` and `svelte`
 *   external, gzipped at level 9. They are measured on the TypeScript source: Angular's decorators and Svelte's runes are
 *   not compiled by their own compilers, so an application's bundle can differ from these figures.
 *
 * - Tree-shaking (treeShaking, plainPage): the seven scenarios of scripts/tree-shake-bundle.mjs bundled by each of the four
 *   bundlers from the default build, each gzipped, and the plain page: the files its three mapped entries load at once, as
 *   requests, bytes and gzipped bytes. The scenarios are the measure of spec §7.6; they are read here and gate nothing.
 *
 * Usage (after `vite build`, or `npx nx build @udixio/motion --skip-sync` from the root):
 *   node scripts/size-report.mjs           writes size-report.json
 *   node scripts/size-report.mjs --check   fails when the committed size-report.json is stale
 * The node test scripts/size-report.test.mjs runs the same comparison. With the 28 bundles of the tree-shaking scenarios it takes
 * about 19 seconds.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { gzipSync } from 'node:zlib';
import { measureScenarios, plainPageLoad } from './tree-shake-bundle.mjs';

const require = createRequire(import.meta.url);
const packageDir = fileURLToPath(new URL('..', import.meta.url));
const repoDir = fileURLToPath(new URL('../../../', import.meta.url));
export const reportPath = join(packageDir, 'size-report.json');

// The esbuild that size-limit uses: the one @size-limit/esbuild depends on, so both measures agree.
const esbuild = createRequire(
  require.resolve('@size-limit/esbuild', { paths: [packageDir] }),
)('esbuild');
const sizeLimitBin = join(dirname(require.resolve('size-limit')), 'bin.js');

const TEST_FILE = /\.(spec|test|integration|fixture)\.|\.d\.ts$/;
const motionModules = (dir, pattern = /\.tsx?$/) =>
  readdirSync(join(repoDir, dir))
    .filter((file) => pattern.test(file) && !TEST_FILE.test(file))
    .sort()
    .map((file) => join(dir, file));

/** The motion part of each adapter, as files of its source. */
export const ADAPTER_FILES = {
  react: [
    ...motionModules('packages/ui-react/src/lib/motion'),
    ...motionModules('packages/ui-react/src/lib/hooks', /^useMotion.*\.tsx?$/),
  ],
  angular: motionModules('packages/ui-angular/src/lib/motion'),
  svelte: motionModules('packages/ui-svelte/src/lib/motion'),
};

/** The gzipped size, in bytes, of each line of .size-limit.mjs, as size-limit measures it. */
function measureEntries() {
  let stdout;
  try {
    stdout = execFileSync(process.execPath, [sizeLimitBin, '--json'], {
      cwd: packageDir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (error) {
    // size-limit exits non-zero when it fails a check, after printing the same JSON.
    if (typeof error.stdout !== 'string' || !error.stdout.trim()) throw error;
    stdout = error.stdout;
  }
  const result = JSON.parse(stdout);
  // size-limit prints `{ "error": … }` instead of the lines when it cannot run, for one when its config throws.
  if (!Array.isArray(result))
    throw new Error(`size-limit failed: ${result.error ?? stdout}`);
  return Object.fromEntries(result.map(({ name, size }) => [name, size]));
}

/** The gzipped size, in bytes, of one adapter's motion part: an esbuild bundle of its files, as one module. */
async function measureAdapter(framework) {
  const contents = ADAPTER_FILES[framework]
    .map((file) => `export * from ${JSON.stringify(join(repoDir, file))};`)
    .join('\n');
  const result = await esbuild.build({
    stdin: {
      contents,
      resolveDir: repoDir,
      sourcefile: `${framework}-motion.ts`,
      loader: 'ts',
    },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'browser',
    target: 'esnext',
    minify: true,
    treeShaking: true,
    jsx: 'automatic',
    logLevel: 'silent',
    external: [
      '@udixio/*',
      'react',
      'react-dom',
      'react/*',
      'react-dom/*',
      '@angular/*',
      'svelte',
      'svelte/*',
    ],
    tsconfigRaw: {
      compilerOptions: {
        experimentalDecorators: true,
        useDefineForClassFields: false,
      },
    },
  });
  return gzipSync(result.outputFiles[0].contents, { level: 9 }).length;
}

/** Measures every entry, every adapter, the tree-shaking scenarios and the plain page. The result is what size-report.json holds. */
export async function measure() {
  const adapters = {};
  for (const framework of Object.keys(ADAPTER_FILES))
    adapters[framework] = await measureAdapter(framework);
  return {
    generatedBy: 'scripts/size-report.mjs',
    node: process.version,
    entries: measureEntries(),
    adapters,
    treeShaking: await measureScenarios(),
    plainPage: plainPageLoad(),
  };
}

export const render = (report) => `${JSON.stringify(report, null, 2)}\n`;

/**
 * True when the committed sizes differ from the sizes measured now. The Node.js version is recorded for reference and
 * is not compared: a stale file is one whose numbers are no longer the numbers of the package.
 */
/**
 * Gzip output differs by a few bytes between zlib builds (the CI runs another Node than a laptop), so a size counts as
 * unchanged within 1 % or 16 bytes, whichever is larger. A real change of the code moves a size by far more, and the doc
 * prints kB with two decimals. The names must match exactly.
 */
export const TOLERANCE = { ratio: 0.01, bytes: 16 };

function sameSize(a, b) {
  return (
    Math.abs(a - b) <=
    Math.max(TOLERANCE.bytes, Math.ceil(Math.max(a, b) * TOLERANCE.ratio))
  );
}

function sameSizes(committed, measured) {
  const names = Object.keys(committed);
  if (!isDeepStrictEqual(names, Object.keys(measured))) return false;
  return names.every((name) => sameSize(committed[name], measured[name]));
}

/** The scenario sizes of every bundler as one table, named `bundler/scenario`, in the order of the report. */
function flatTreeShaking(treeShaking) {
  return Object.fromEntries(
    Object.entries(treeShaking).flatMap(([bundler, scenarios]) =>
      Object.entries(scenarios).map(([scenario, bytes]) => [
        `${bundler}/${scenario}`,
        bytes,
      ]),
    ),
  );
}

/** The plain page: its request count must match exactly, its sizes count as the other sizes do. */
function samePlainPage(committed, measured) {
  return (
    committed.requests === measured.requests &&
    sameSize(committed.bytes, measured.bytes) &&
    sameSize(committed.gzipBytes, measured.gzipBytes)
  );
}

export function isStale(committedText, report) {
  const committed = JSON.parse(committedText);
  // A file written before the tree-shaking keys existed has no figures to compare: it is stale.
  if (committed.treeShaking === undefined || committed.plainPage === undefined)
    return true;
  return (
    !sameSizes(committed.entries, report.entries) ||
    !sameSizes(committed.adapters, report.adapters) ||
    !sameSizes(
      flatTreeShaking(committed.treeShaking),
      flatTreeShaking(report.treeShaking),
    ) ||
    !samePlainPage(committed.plainPage, report.plainPage)
  );
}

async function main() {
  const report = await measure();
  if (process.argv.includes('--check')) {
    if (isStale(readFileSync(reportPath, 'utf8'), report)) {
      console.error(
        'size-report.json is stale: run `node scripts/size-report.mjs` in packages/motion and commit the file.',
      );
      process.exitCode = 1;
    }
    return;
  }
  writeFileSync(reportPath, render(report));
  const rows = [
    ...Object.entries(report.entries),
    ...Object.entries(report.adapters).map(([name, bytes]) => [
      `adapter ${name}`,
      bytes,
    ]),
    ...Object.entries(flatTreeShaking(report.treeShaking)).map(
      ([name, bytes]) => [`tree ${name}`, bytes],
    ),
    ['plain page (bytes)', report.plainPage.bytes],
    ['plain page (gzip)', report.plainPage.gzipBytes],
  ];
  const width = Math.max(...rows.map(([name]) => name.length));
  for (const [name, bytes] of rows)
    console.log(
      `${name.padEnd(width)} ${(bytes / 1000).toFixed(2).padStart(7)} kB`,
    );
  console.log(`plain page requests ${report.plainPage.requests}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
