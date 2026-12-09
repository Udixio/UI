/**
 * The tree-shaking measure of the built package (spec §7.6, group T). Each scenario is one module that imports from
 * `@udixio/motion`; it is bundled from dist/ by rollup, rolldown, webpack and esbuild, and each bundler reports which modules of
 * the build it kept. The bundlers read `sideEffects` from packages/motion/package.json themselves: nothing here gives them a flag.
 *
 * A scenario is bundled in a temporary project: its `node_modules/@udixio/motion` holds a copy of the package.json with `exports`
 * replaced by `publishConfig.exports`, which is what resolves the entries, and a copy of dist/, as an install writes it. A link to
 * dist/ is not used: the bundlers would resolve the modules outside the package, and rollup then ignores the `sideEffects` of the
 * package's own package.json (the list is the one of packages/motion/package.json, copied with the manifest). A module is named by its path under dist/,
 * without its extension and without the `development/` folder, so that both builds name a module alike: `attach`,
 * `binders/change`, and `ease-BLJOxyqm` for a shared file that the development build imports from dist/.
 *
 * Usage (after `npx vite build` and `npx vite build --mode development` in packages/motion):
 *   node scripts/tree-shake-bundle.mjs --json   prints { treeShaking, plainPage }
 * The node test scripts/tree-shake-bundle.test.mjs bundles the same scenarios.
 */
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { cp, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative, resolve, sep } from 'node:path';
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
/** The warnings a measure does not read: a circular import changes the order of the code, not what is kept. */
const HARMLESS_WARNINGS = new Set(['CIRCULAR_DEPENDENCY']);
/** The warnings that end a measure: the bundle would lack what an import names. */
const FATAL_WARNINGS = new Set(['UNRESOLVED_IMPORT', 'MISSING_EXPORT']);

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
  connectMotion: named('connectMotion'),
  presets: `import '${PACKAGE}/presets';\n`,
};

/** The modules a bare import keeps at once: the floor of spec §3.1.1 E (ruling 23). Its axis-split loader has a module of its own, so the floor reaches no other loader. */
export const RULING_23_FLOOR = [
  'axis-split-loader',
  'axis-split-request',
  'definition-store',
];

/** The scenarios of the report (M1): the seven of the research but `motion`, an export step 5c removed (Task 25). */
export const MEASURED = [
  'bare',
  'RUNTIME_KEY',
  'resolveCurve',
  'defineMotion',
  'attach',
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

/**
 * Applies the warning policy of the measure to one warning of a bundler: a harmless one is dropped, an unresolved import or a
 * missing export throws, and any other is printed.
 * @param {string | undefined} code - The code the bundler gives the warning, when it has one.
 * @param {string} message - The text of the warning.
 */
function reportWarning(code, message) {
  if (HARMLESS_WARNINGS.has(code)) return;
  if (FATAL_WARNINGS.has(code)) throw new Error(`${code}: ${message}`);
  console.warn(`[${code ?? 'warning'}] ${message}`);
}

// Each bundler writes its files under `out` and reports them as { file, initial, modules }, with the absolute paths of its modules.

async function bundleWithRollup({ entry, out, conditions }) {
  const bundle = await rollup({
    input: entry,
    external: (id) => ANIMEJS.test(id),
    plugins: [nodeResolve({ exportConditions: conditions })],
    onwarn: (warning) => reportWarning(warning.code, warning.message),
  });
  try {
    const { output } = await bundle.write({
      dir: out,
      format: 'es',
      entryFileNames: '[name].js',
      chunkFileNames: '[name].js',
    });
    return fromRollupLike(output, out);
  } finally {
    await bundle.close();
  }
}

async function bundleWithRolldown({ entry, out, conditions }) {
  const bundle = await rolldown({
    input: entry,
    external: (id) => ANIMEJS.test(id),
    resolve: { conditionNames: conditions },
    // The dist files lie in a package whose tsconfig references them as the output of its own build: the resolver would map their
    // imports back to the sources, which are not there. The files are bundled as the JavaScript they are.
    tsconfig: false,
    logLevel: 'warn',
    onLog: (_level, log) => reportWarning(log.code, log.message),
  });
  try {
    const { output } = await bundle.write({
      dir: out,
      format: 'esm',
      entryFileNames: '[name].js',
      chunkFileNames: '[name].js',
    });
    return fromRollupLike(output, out);
  } finally {
    await bundle.close();
  }
}

/** The chunks of a rollup or rolldown output: a module is kept when its rendered code is not empty. */
function fromRollupLike(output, out) {
  const chunks = output.filter((item) => item.type === 'chunk');
  const byFile = new Map(
    chunks.map((chunk) => [join(out, chunk.fileName), chunk]),
  );
  const entry = chunks.find((chunk) => chunk.isEntry);
  const entryFile = join(out, entry.fileName);
  const initial = initialFilesOf(entryFile, (file) =>
    (byFile.get(file)?.imports ?? []).map((name) => join(out, name)),
  );
  const loadable = initialFilesOf(entryFile, (file) =>
    [
      ...(byFile.get(file)?.imports ?? []),
      ...(byFile.get(file)?.dynamicImports ?? []),
    ].map((name) => join(out, name)),
  );
  return [...byFile].map(([file, chunk]) => ({
    file,
    initial: initial.has(file),
    loadable: loadable.has(file),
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
        // A missing export is an error, as it is for the other bundlers, not a warning that the measure would carry on with.
        module: {
          parser: {
            javascript: {
              importExportsPresence: 'error',
              reexportExportsPresence: 'error',
            },
          },
        },
        // The size hints are for the size of an application's assets, not for the modules a measure keeps.
        performance: { hints: false },
      },
      (error, result) => (error ? failed(error) : done(result)),
    ),
  );
  if (stats.hasErrors())
    throw new Error(stats.toString({ all: false, errors: true }));
  for (const warning of stats.compilation.warnings)
    reportWarning(warning.code, warning.message);
  const json = stats.toJson({
    all: false,
    chunks: true,
    chunkModules: true,
    chunkRelations: true,
    modules: true,
    nestedModules: true,
    dependentModules: true,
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
  const namesOf = (items) =>
    flattenModules(items)
      .flatMap((item) => flattenModules([placed.get(item.identifier) ?? item]))
      .map((module) => module.nameForCondition)
      .filter((path) => path !== undefined);
  // The chunks the entry loads at once, and the chunks that those reach through an import() (the children of their chunk groups).
  const chunkById = new Map(json.chunks.map((chunk) => [chunk.id, chunk]));
  const loadableIds = new Set(
    json.chunks
      .filter((chunk) => chunk.initial)
      .flatMap((chunk) => [
        ...initialFilesOf(chunk.id, (id) => chunkById.get(id)?.children ?? []),
      ]),
  );
  return json.chunks
    .filter((chunk) => chunk.files.some((name) => name.endsWith('.js')))
    .map((chunk) => {
      const items = chunk.modules ?? [];
      // The modules a concatenation holds are nested under the module it is concatenated into, in the stats of dependentModules: those
      // that the chunk does not list on its own are the concatenated ones.
      const listedOnTheirOwn = items
        .map((item) => placed.get(item.identifier) ?? item)
        .map((module) => module.nameForCondition)
        .filter((path) => path !== undefined);
      const concatenated = namesOf(
        items.flatMap((item) => item.modules ?? []),
      ).filter((path) => !listedOnTheirOwn.includes(path));
      return {
        file: join(
          out,
          chunk.files.find((name) => name.endsWith('.js')),
        ),
        initial: chunk.initial,
        loadable: loadableIds.has(chunk.id),
        modules: namesOf(items),
        concatenated,
      };
    });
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
  for (const warning of result.warnings) reportWarning(undefined, warning.text);
  const outputs = new Map(
    Object.entries(result.metafile.outputs).map(([key, output]) => [
      resolve(dir, key),
      output,
    ]),
  );
  const entryFile = outputFileOf(outputs, dir, entry);
  const importsOf = (file, kinds) =>
    (outputs.get(file)?.imports ?? [])
      .filter((item) => kinds.includes(item.kind))
      .map((item) => resolve(dir, item.path));
  const initial = initialFilesOf(entryFile, (file) =>
    importsOf(file, ['import-statement']),
  );
  const loadable = initialFilesOf(entryFile, (file) =>
    importsOf(file, ['import-statement', 'dynamic-import']),
  );
  return [...outputs].map(([file, output]) => ({
    file,
    initial: initial.has(file),
    loadable: loadable.has(file),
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
    await cp(join(packageDir, 'dist'), join(packageFolder, 'dist'), {
      recursive: true,
    });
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
 * @returns {Promise<{ files: { name: string, code: string, initial: boolean, loadable: boolean, modules: string[] }[], keptAtOnce: string[], keptLoadable: string[], concatenatedAtOnce: string[], kept: string[], gzip: number, dir: string, dispose: () => Promise<void> }>}
 *   `keptAtOnce` and `kept` are module names of the files the entry loads at once, and of every file; `keptLoadable` of the files it can load through static and dynamic imports (`keptAtOnce ⊆ keptLoadable ⊆ kept`); `concatenatedAtOnce` are the names of those files' modules that the stats list only inside a concatenated module (webpack; empty for the other bundlers); `gzip` is the initial files,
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
    const distFolder = realpathSync(
      join(dir, 'node_modules', ...PACKAGE.split('/'), 'dist'),
    );
    const names = (ids) =>
      unique(
        ids.flatMap((id) => {
          const real = existsSync(id) ? realpathSync(id) : id;
          if (!real.startsWith(distFolder + sep)) return [];
          const path = relative(distFolder, real)
            .split(sep)
            .join('/')
            .replace(/^development\//, '');
          return [path.replace(/\.(c|m)?js$/, '')];
        }),
      );
    const files = chunks.map((chunk) => ({
      name: relative(out, chunk.file),
      code: readFileSync(chunk.file, 'utf8'),
      initial: chunk.initial,
      loadable: chunk.loadable,
      modules: names(chunk.modules),
      concatenated: names(chunk.concatenated ?? []),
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
      keptLoadable: unique(
        files.filter((file) => file.loadable).flatMap((file) => file.modules),
      ),
      concatenatedAtOnce: unique(initial.flatMap((file) => file.concatenated)),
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
