/**
 * Measures the two reference pages of the weight comparison (docs/superpowers/reports/2026-11-29-motion-weight-comparison.md)
 * from the built dist/. Each page of scripts/pages/ is bundled with esbuild (ESM, minified, tree-shaken, code splitting, React
 * external) and gzipped at level 9. Its two figures are what it loads once its first animation has run:
 * - `afterFirstAnimationBytes`: the files its static imports reach (its entry and their chunks), gzipped together;
 * - `chunkBytes`: the same files gzipped one by one and summed, as a browser downloads them.
 * A dynamic import is not followed: a chunk the page loads through `import()`, even on its first animation, is not counted,
 * and the figure is below that load where the animation still arrives through one. `@udixio/motion` resolves to the given
 * dist/, through the `import` condition of its exports.
 * Weight is measured and reported, never a limit (spec §3.11).
 *
 * Usage (after `npx vite build` in packages/motion):
 *   node scripts/page-weight.mjs          prints a table
 *   node scripts/page-weight.mjs --json   prints the rows as JSON
 * The node test scripts/page-weight.test.mjs measures the same pages.
 */
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, extname, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

const require = createRequire(import.meta.url);
const packageDir = fileURLToPath(new URL('..', import.meta.url));
const packageJson = JSON.parse(
  readFileSync(join(packageDir, 'package.json'), 'utf8'),
);
export const defaultDist = join(packageDir, 'dist');
export const PAGES_DIR = fileURLToPath(new URL('./pages/', import.meta.url));
/** The pages of the report's table, the React page first. */
export const PAGE_FILES = [
  'react-presence-hover.tsx',
  'plain-attach-states.js',
];

// The esbuild that size-limit uses, as scripts/size-report.mjs takes it, so that the measures agree.
const esbuild = createRequire(
  require.resolve('@size-limit/esbuild', { paths: [packageDir] }),
)('esbuild');
const PACKAGE = '@udixio/motion';
const DIST_PREFIX = './dist/';

/** The file of `dist` that `@udixio/motion` or one of its subpaths loads, as the `import` condition of its exports names it. */
export function distFileOf(specifier, dist) {
  const target =
    packageJson.exports['.' + specifier.slice(PACKAGE.length)]?.import;
  if (typeof target !== 'string' || !target.startsWith(DIST_PREFIX))
    throw new Error(
      `${PACKAGE} has no import condition in dist/ for ${specifier}`,
    );
  return join(dist, target.slice(DIST_PREFIX.length));
}

/** The esbuild plugin that resolves the package from the given dist/, so that a page measures the build and not the source. */
const motionFromDist = (dist) => ({
  name: 'motion-from-dist',
  setup(build) {
    build.onResolve({ filter: /^@udixio\/motion(\/|$)/ }, ({ path }) => ({
      path: distFileOf(path, dist),
    }));
  },
});

/** The outputs an entry loads at once: itself, then the chunks its static imports reach. */
function staticClosureOf(outputs, entry) {
  const seen = new Set();
  const queue = [entry];
  while (queue.length > 0) {
    const key = queue.shift();
    if (seen.has(key)) continue;
    seen.add(key);
    for (const imported of outputs[key].imports) {
      if (imported.kind === 'import-statement' && !imported.external)
        queue.push(imported.path);
    }
  }
  return [...seen];
}

/**
 * Bundles one page against `dist` and measures what it loads. `page` is the file's name without its extension.
 * @param {string} dist - The built dist/ folder of the package.
 * @param {string} pageFile - The absolute path of a page, a source file that imports the package.
 * @returns {Promise<{ page: string, afterFirstAnimationBytes: number, chunkBytes: number }>}
 */
export async function measurePage(dist, pageFile) {
  if (!existsSync(join(dist, 'index.js')))
    throw new Error(
      `no build at ${dist}: run \`npx vite build\` in packages/motion first`,
    );
  const result = await esbuild.build({
    entryPoints: [pageFile],
    absWorkingDir: packageDir,
    outdir: 'out',
    bundle: true,
    splitting: true,
    write: false,
    metafile: true,
    format: 'esm',
    platform: 'browser',
    target: 'esnext',
    minify: true,
    treeShaking: true,
    jsx: 'automatic',
    logLevel: 'silent',
    external: ['react', 'react-dom', 'react/*', 'react-dom/*'],
    plugins: [motionFromDist(dist)],
    tsconfigRaw: {
      compilerOptions: {
        experimentalDecorators: true,
        useDefineForClassFields: false,
      },
    },
  });
  // The lazy entries of dist/ are entry points too (their dynamic imports), so the page is named by its own path.
  const pageEntry = relative(packageDir, pageFile);
  const entry = Object.keys(result.metafile.outputs).find(
    (key) => result.metafile.outputs[key].entryPoint === pageEntry,
  );
  if (entry === undefined)
    throw new Error(`esbuild produced no entry for ${pageFile}`);
  const contents = new Map(
    result.outputFiles.map((file) => [
      relative(packageDir, file.path),
      file.contents,
    ]),
  );
  const parts = staticClosureOf(result.metafile.outputs, entry).map((key) =>
    contents.get(key),
  );
  return {
    page: basename(pageFile, extname(pageFile)),
    afterFirstAnimationBytes: gzipSync(Buffer.concat(parts), { level: 9 })
      .length,
    chunkBytes: parts.reduce(
      (sum, part) => sum + gzipSync(part, { level: 9 }).length,
      0,
    ),
  };
}

/**
 * Measures every page of the report.
 * @param {string} [dist] - The built dist/ folder of the package.
 * @returns {Promise<Array<{ page: string, afterFirstAnimationBytes: number, chunkBytes: number }>>}
 */
export async function measurePages(dist = defaultDist) {
  const rows = [];
  for (const file of PAGE_FILES)
    rows.push(await measurePage(dist, join(PAGES_DIR, file)));
  return rows;
}

async function main() {
  const rows = await measurePages();
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(rows, null, 2));
    return;
  }
  for (const { page, afterFirstAnimationBytes, chunkBytes } of rows) {
    console.log(
      `${page.padEnd(24)} after first animation ${(afterFirstAnimationBytes / 1000).toFixed(2).padStart(7)} kB   sum of chunks ${(chunkBytes / 1000).toFixed(2).padStart(7)} kB`,
    );
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
