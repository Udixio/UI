/**
 * The tree-shaking measure of the built package (spec §7.6, group T). Each scenario is one module that imports from
 * `@udixio/motion`; it is bundled from dist/ by rollup, rolldown, webpack and esbuild, and each bundler reports which modules of
 * the build it kept. The bundlers read `sideEffects` from packages/motion/package.json themselves: nothing here gives them a flag.
 *
 * A scenario is bundled in a temporary project: its `node_modules/@udixio/motion` holds a copy of the package.json with `exports`
 * replaced by `publishConfig.exports` (what npm publishes), and a link to dist/. A module is named by its path under
 * the folder bundled from (dist/, or dist/development/), without its extension: `attach`, `binders/change`.
 *
 * Usage (after `npx vite build` and `npx vite build --mode development` in packages/motion):
 *   node scripts/tree-shake-bundle.mjs --json   prints { treeShaking, plainPage }
 * The node test scripts/tree-shake-bundle.test.mjs bundles the same scenarios.
 */
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import {
  esbuild,
  nodeResolve,
  rolldown,
  rollup,
  webpack,
} from './bundlers.mjs';
import { staticClosure } from './dist-closure.mjs';

const packageDir = fileURLToPath(new URL('..', import.meta.url));
const PACKAGE = '@udixio/motion';
const ANIMEJS = /^animejs(\/|$)/;
const DEFAULT_CONDITIONS = ['import', 'default'];
const DEVELOPMENT_CONDITIONS = ['development', ...DEFAULT_CONDITIONS];
/** The files of dist/ that a page without a bundler loads, as its three mapped entries name them. */
const PLAIN_PAGE_ENTRIES = ['index.js', 'presets.js', 'layout.js'];

/** The bundlers of the measure, in the order of the report. */
export const BUNDLERS = ['rollup', 'rolldown', 'webpack', 'esbuild'];

/** A scenario that imports the named export of the package and uses it, so that the import is not dropped. */
const named = (name) =>
  `import { ${name} } from '${PACKAGE}';\nglobalThis.kept = ${name};\n`;

/** The module sources of the measure: each imports what it names, and the last statement uses it. */
export const SCENARIOS = {
  bare: `import '${PACKAGE}';\n`,
  RUNTIME_KEY: named('RUNTIME_KEY'),
  resolveCurve: named('resolveCurve'),
  isMotionDevelopment: named('isMotionDevelopment'),
  defineMotion: named('defineMotion'),
  attach: named('attach'),
  motion: named('motion'),
  connectMotion: named('connectMotion'),
  presets: `import '${PACKAGE}/presets';\n`,
};

/** The scenarios of the report (M1): the seven of the research. */
export const MEASURED = [
  'bare',
  'RUNTIME_KEY',
  'resolveCurve',
  'defineMotion',
  'attach',
  'motion',
  'connectMotion',
];

const unique = (values) => [...new Set(values)].sort();

/** The files reached from the entry through the static imports that `importsOf` names for each file. */
function initialFilesOf(entry, importsOf) {
  const seen = new Set();
  const queue = [entry];
  while (queue.length > 0) {
    const file = queue.shift();
    if (seen.has(file)) continue;
    seen.add(file);
    queue.push(...importsOf(file));
  }
  return seen;
}

// Each bundler writes its files under `out` and reports them as { file, initial, modules }, with the absolute paths of its modules.

async function bundleWithRollup({ entry, out, conditions }) {
  const bundle = await rollup({
    input: entry,
    external: (id) => ANIMEJS.test(id),
    plugins: [
      nodeResolve({ exportConditions: conditions, extensions: ['.js'] }),
    ],
    onwarn() {},
  });
  const result = await bundle.write({
    dir: out,
    format: 'es',
    entryFileNames: '[name].js',
    chunkFileNames: '[name].js',
  });
  await bundle.close();
  return fromRollupLike(result.output ?? result, out);
}

async function bundleWithRolldown({ entry, out, conditions }) {
  const bundle = await rolldown({
    input: entry,
    external: (id) => ANIMEJS.test(id),
    resolve: { conditionNames: conditions },
    // The dist files lie in a package whose tsconfig references them as the output of its own build: the resolver would map their
    // imports back to the sources, which are not there. The files are bundled as the JavaScript they are.
    tsconfig: false,
    logLevel: 'silent',
  });
  const result = await bundle.write({
    dir: out,
    format: 'esm',
    entryFileNames: '[name].js',
    chunkFileNames: '[name].js',
  });
  await bundle.close();
  return fromRollupLike(result.output ?? result, out);
}

/** The chunks of a rollup or rolldown output: a module is kept when its rendered code is not empty. */
function fromRollupLike(output, out) {
  const chunks = output.filter((item) => item.type === 'chunk');
  const byFile = new Map(
    chunks.map((chunk) => [join(out, chunk.fileName), chunk]),
  );
  const entry = chunks.find((chunk) => chunk.isEntry);
  const initial = initialFilesOf(join(out, entry.fileName), (file) =>
    (byFile.get(file)?.imports ?? []).map((name) => join(out, name)),
  );
  return [...byFile].map(([file, chunk]) => ({
    file,
    initial: initial.has(file),
    modules: Object.entries(chunk.modules)
      .filter(([, module]) => module.renderedLength > 0)
      .map(([id]) => id),
  }));
}

async function bundleWithWebpack({ dir, entry, out, conditions }) {
  const stats = await new Promise((done, failed) =>
    webpack(
      {
        mode: 'production',
        context: dir,
        entry: { entry },
        output: {
          path: out,
          filename: '[name].js',
          chunkFilename: '[name].js',
          module: true,
          library: { type: 'module' },
          chunkFormat: 'module',
          chunkLoading: 'import',
        },
        experiments: { outputModule: true },
        externalsType: 'module',
        externals: [ANIMEJS],
        optimization: { minimize: false },
        resolve: { conditionNames: conditions },
      },
      (error, result) => (error ? failed(error) : done(result)),
    ),
  );
  if (stats.hasErrors())
    throw new Error(stats.toString({ all: false, errors: true }));
  const json = stats.toJson({
    all: false,
    chunks: true,
    chunkModules: true,
    modules: true,
    nestedModules: true,
  });
  // A module is kept when it is in the stats, concatenated modules included, and is not an orphan. The stats list the modules a
  // concatenation holds under it in the tree of the modules, not in the chunk: each chunk item is read with what the tree nests under it.
  const placed = new Map();
  const index = (modules) => {
    for (const module of modules) {
      if (module.identifier !== undefined)
        placed.set(module.identifier, module);
      index(module.modules ?? []);
    }
  };
  index(json.modules.filter((group) => group.orphan !== true));
  const pathsOf = (items) =>
    flattenModules(items)
      .flatMap((item) => flattenModules([placed.get(item.identifier) ?? item]))
      .map((module) => module.nameForCondition)
      .filter((path) => path !== undefined);
  return json.chunks
    .filter((chunk) => chunk.files.some((name) => name.endsWith('.js')))
    .map((chunk) => ({
      file: join(
        out,
        chunk.files.find((name) => name.endsWith('.js')),
      ),
      initial: chunk.initial,
      modules: pathsOf(chunk.modules ?? []),
    }));
}

/** The stats modules and the modules nested in them (a concatenated module lists the modules it holds). */
function flattenModules(modules) {
  return modules.flatMap((module) => [
    module,
    ...flattenModules(module.modules ?? []),
  ]);
}

async function bundleWithEsbuild({ dir, entry, out, conditions }) {
  const result = await esbuild.build({
    entryPoints: [entry],
    absWorkingDir: dir,
    outdir: out,
    bundle: true,
    splitting: true,
    format: 'esm',
    metafile: true,
    write: true,
    minify: false,
    conditions,
    external: ['animejs', 'animejs/*'],
    logLevel: 'silent',
  });
  const outputs = new Map(
    Object.entries(result.metafile.outputs).map(([key, output]) => [
      resolve(dir, key),
      output,
    ]),
  );
  const initial = initialFilesOf(outputFileOf(outputs, dir, entry), (file) =>
    (outputs.get(file)?.imports ?? [])
      .filter((item) => item.kind === 'import-statement')
      .map((item) => resolve(dir, item.path)),
  );
  return [...outputs].map(([file, output]) => ({
    file,
    initial: initial.has(file),
    modules: Object.entries(output.inputs)
      .filter(([, input]) => input.bytesInOutput > 0)
      .map(([path]) => resolve(dir, path)),
  }));
}

/** The output file esbuild writes for the entry, found by the entry point it names. */
function outputFileOf(outputs, dir, entry) {
  const found = [...outputs].find(
    ([, output]) => output.entryPoint === relative(dir, entry),
  );
  if (found === undefined)
    throw new Error(`esbuild wrote no entry for ${entry}`);
  return found[0];
}

const BUNDLE_FUNCTIONS = {
  rollup: bundleWithRollup,
  rolldown: bundleWithRolldown,
  webpack: bundleWithWebpack,
  esbuild: bundleWithEsbuild,
};

/**
 * The folder a scenario bundles: dist/, or dist/development/ with the development condition.
 * @param {boolean} development
 * @returns {string}
 */
function buildFolderOf(development) {
  return join(packageDir, 'dist', development ? 'development' : '');
}

/**
 * A temporary project in which `@udixio/motion` resolves to the built dist/, as the published package does.
 * @param {boolean} development - Whether the development build must exist.
 * @returns {Promise<string>} The project's folder.
 */
async function makeProject(development) {
  const folder = buildFolderOf(development);
  if (!existsSync(join(folder, 'index.js')))
    throw new Error(
      `no build at ${folder}: run \`npx vite build\` and \`npx vite build --mode development\` in packages/motion first`,
    );
  const dir = await mkdtemp(join(tmpdir(), 'motion-shake-'));
  try {
    const packageFolder = join(dir, 'node_modules', ...PACKAGE.split('/'));
    await mkdir(packageFolder, { recursive: true });
    const manifest = JSON.parse(
      readFileSync(join(packageDir, 'package.json'), 'utf8'),
    );
    await writeFile(
      join(packageFolder, 'package.json'),
      JSON.stringify(
        { ...manifest, exports: manifest.publishConfig.exports },
        null,
        2,
      ),
    );
    await symlink(join(packageDir, 'dist'), join(packageFolder, 'dist'), 'dir');
    return dir;
  } catch (error) {
    await rm(dir, { recursive: true, force: true });
    throw error;
  }
}

/**
 * Bundles one scenario with one bundler and reports what it kept.
 * @param {string} bundler - One of BUNDLERS.
 * @param {string} source - The module source, a scenario of SCENARIOS.
 * @param {{ development?: boolean }} [options] - `development` bundles dist/development/ with the development condition.
 * @returns {Promise<{ files: { name: string, code: string, initial: boolean, modules: string[] }[], keptAtOnce: string[], kept: string[], gzip: number, dir: string, dispose: () => Promise<void> }>}
 *   `keptAtOnce` and `kept` are module names of the files the entry loads at once, and of every file; `gzip` is the initial files,
 *   each minified by esbuild, concatenated and gzipped at level 9.
 */
export async function bundleScenario(
  bundler,
  source,
  { development = false } = {},
) {
  const bundle = BUNDLE_FUNCTIONS[bundler];
  if (bundle === undefined) throw new Error(`unknown bundler ${bundler}`);
  const dir = await makeProject(development);
  const dispose = () => rm(dir, { recursive: true, force: true });
  const buildDir = realpathSync(buildFolderOf(development));
  try {
    const entry = join(dir, 'entry.js');
    const out = join(dir, 'out');
    await writeFile(entry, source);
    const chunks = await bundle({
      dir,
      entry,
      out,
      conditions: development ? DEVELOPMENT_CONDITIONS : DEFAULT_CONDITIONS,
    });
    const names = (modules) =>
      unique(
        modules.flatMap((id) => {
          const real = existsSync(id) ? realpathSync(id) : id;
          if (!real.startsWith(buildDir + sep)) return [];
          const path = relative(buildDir, real).split(sep).join('/');
          return [path.slice(0, path.length - extname(path).length)];
        }),
      );
    const files = chunks.map((chunk) => ({
      name: relative(out, chunk.file),
      code: readFileSync(chunk.file, 'utf8'),
      initial: chunk.initial,
      modules: names(chunk.modules),
    }));
    const initial = files.filter((file) => file.initial);
    const minified = await Promise.all(
      initial.map(
        async (file) =>
          (await esbuild.transform(file.code, { minify: true, format: 'esm' }))
            .code,
      ),
    );
    return {
      files,
      keptAtOnce: unique(initial.flatMap((file) => file.modules)),
      kept: unique(files.flatMap((file) => file.modules)),
      gzip: gzipSync(Buffer.from(minified.join('')), { level: 9 }).length,
      dir,
      dispose,
    };
  } catch (error) {
    await dispose();
    throw error;
  }
}

/**
 * Bundles every measured scenario with every bundler and reports the gzip of each.
 * @param {{ development?: boolean }} [options]
 * @returns {Promise<Record<string, Record<string, number>>>} By bundler, then by scenario.
 */
export async function measureScenarios({ development = false } = {}) {
  const measures = {};
  for (const bundler of BUNDLERS) {
    measures[bundler] = {};
    for (const scenario of MEASURED) {
      const bundle = await bundleScenario(bundler, SCENARIOS[scenario], {
        development,
      });
      try {
        measures[bundler][scenario] = bundle.gzip;
      } finally {
        await bundle.dispose();
      }
    }
  }
  return measures;
}

/**
 * What a page without a bundler loads: the files that its three mapped entries load at once, as requests, raw bytes and gzip.
 * @param {string} [dist] - The built dist/ folder of the package.
 * @returns {{ requests: number, bytes: number, gzipBytes: number }}
 */
export function plainPageLoad(dist = join(packageDir, 'dist')) {
  const files = [
    ...new Set(
      PLAIN_PAGE_ENTRIES.flatMap((entry) => staticClosure(dist, entry)),
    ),
  ];
  const contents = files.map((file) => readFileSync(join(dist, file)));
  return {
    requests: files.length,
    bytes: contents.reduce((sum, content) => sum + content.length, 0),
    gzipBytes: contents.reduce(
      (sum, content) => sum + gzipSync(content, { level: 9 }).length,
      0,
    ),
  };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  if (!process.argv.includes('--json')) {
    console.error('usage: node scripts/tree-shake-bundle.mjs --json');
    process.exit(1);
  }
  console.log(
    JSON.stringify(
      { treeShaking: await measureScenarios(), plainPage: plainPageLoad() },
      null,
      2,
    ),
  );
}
