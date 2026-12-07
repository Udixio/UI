// The lines of `size-limit`, measured in this folder after the build (`npx size-limit`). No line has a limit: size-limit measures
// every entry and fails none. `size-report.json` records the same lines, measured by `node scripts/size-report.mjs`, and is the alert
// (spec §6.6): a change of weight shows in its diff, and the commit that writes it explains the change.
//
// - `core`: the main entry, bundled as a page loads it, with the lazy entries left out. The engine is in it (spec §3.1).
// - `engine`: the engine entry alone, `@udixio/motion/engine`: its files, gzipped one by one and summed (spec §6.5). The main entry holds these files too.
// - `states`, `drivers`, `axis-split`, `continuous` and `scope`: what each adds to a page that has the core: the files the core
//   loads are left out.
// - `attributes` and the lazy entries below it are bundled alone, as a page loads them: one entry, the other lazy entries left out.
//   A line never sums files it bundles one by one: a bundle of each would count the code they share twice.
// - `core-new`: the main entry as `attach`, `defineMotion` and `getBinding`: what the new model weighs, bundled as a page loads it.
import { fileURLToPath } from 'node:url';
import { staticClosure } from './scripts/dist-closure.mjs';

const dist = fileURLToPath(new URL('./dist/', import.meta.url));
const coreFiles = staticClosure(dist, 'index.js');

/** The lazy entries: a page loads each on first use, so the core's line leaves them out. */
export const LAZY_ENTRIES = [
  './layout.js',
  './value-entry.js',
  './sequence-entry.js',
  './gesture-entry.js',
  './text-entry.js',
  './continuous-entry.js',
  './state-entry.js',
  './driver-entry.js',
  './attributes-entry.js',
  './axis-split-entry.js',
];

/** The lazy entries a line leaves out, other than its own: size-limit bundles a dynamic import, and a page loads each lazy entry on first use. */
const leftOut = (name) =>
  LAZY_ENTRIES.filter((entry) => entry !== `./${name}.js`);

/** The files of `dist/` that `entry` loads and that `loaded` does not hold, as the paths of a check: the entry, and the chunks only it imports. */
const addedTo = (entry, loaded) =>
  staticClosure(dist, entry)
    .filter((file) => !loaded.includes(file))
    .map((file) => `dist/${file}`);

/** The files of `dist/` that `entry` loads, as the paths of a check: the entry, and every chunk it imports. */
const closureOf = (entry) =>
  staticClosure(dist, entry).map((file) => `dist/${file}`);

/** esbuild copies each entry as it is, so the check gzips the file itself, not a bundle that holds it. */
const copiedAsIs = (config) => ({
  ...config,
  bundle: false,
  loader: { '.js': 'copy' },
});

export default [
  {
    name: 'core',
    path: 'dist/index.js',
    import: '*',
    gzip: true,
    ignore: LAZY_ENTRIES,
  },
  {
    name: 'engine',
    path: closureOf('engine-entry.js'),
    gzip: true,
    modifyEsbuildConfig: copiedAsIs,
  },
  {
    name: 'states',
    path: addedTo('state-entry.js', coreFiles),
    gzip: true,
    modifyEsbuildConfig: copiedAsIs,
  },
  {
    name: 'drivers',
    path: addedTo('driver-entry.js', coreFiles),
    gzip: true,
    modifyEsbuildConfig: copiedAsIs,
  },
  {
    name: 'attributes',
    path: 'dist/attributes-entry.js',
    import: '*',
    gzip: true,
    ignore: leftOut('attributes-entry'),
  },
  {
    name: 'axis-split',
    path: addedTo('axis-split-entry.js', coreFiles),
    gzip: true,
    modifyEsbuildConfig: copiedAsIs,
  },
  {
    name: 'core-new',
    path: ['dist/index.js'],
    import: {
      'dist/index.js': '{ attach, defineMotion, getBinding }',
    },
    gzip: true,
    ignore: LAZY_ENTRIES,
  },
  {
    name: 'inserted',
    path: 'dist/inserted.js',
    import: '*',
    gzip: true,
    ignore: leftOut('inserted'),
  },
  {
    name: 'layout',
    path: 'dist/layout.js',
    import: '*',
    gzip: true,
    ignore: leftOut('layout'),
  },
  {
    name: 'value',
    path: 'dist/value-entry.js',
    import: '*',
    gzip: true,
    ignore: leftOut('value-entry'),
  },
  {
    name: 'sequence',
    path: 'dist/sequence-entry.js',
    import: '*',
    gzip: true,
    ignore: leftOut('sequence-entry'),
  },
  {
    name: 'gesture',
    path: 'dist/gesture-entry.js',
    import: '*',
    gzip: true,
    ignore: leftOut('gesture-entry'),
  },
  {
    name: 'text',
    path: 'dist/text-entry.js',
    import: '*',
    gzip: true,
    ignore: leftOut('text-entry'),
  },
  {
    name: 'svg',
    path: 'dist/svg-entry.js',
    import: '*',
    gzip: true,
    ignore: leftOut('svg-entry'),
  },
  {
    name: 'animate',
    path: 'dist/animate-entry.js',
    import: '*',
    gzip: true,
    ignore: leftOut('animate-entry'),
  },
  {
    name: 'continuous',
    path: addedTo('continuous-entry.js', coreFiles),
    gzip: true,
    modifyEsbuildConfig: copiedAsIs,
  },
  {
    name: 'presets',
    path: 'dist/presets.js',
    import: '*',
    gzip: true,
    ignore: leftOut('presets'),
  },
  {
    name: 'policy',
    path: 'dist/policy.js',
    import: '*',
    gzip: true,
    ignore: leftOut('policy'),
  },
  {
    name: 'active',
    path: 'dist/active.js',
    import: '*',
    gzip: true,
    ignore: leftOut('active'),
  },
  {
    name: 'manifest',
    path: 'dist/manifest.js',
    import: '*',
    gzip: true,
    ignore: leftOut('manifest'),
  },
  { name: 'motion-css', path: 'dist/motion.css', gzip: true },
  {
    name: 'waapi',
    path: 'dist/providers/waapi.js',
    import: '*',
    gzip: true,
    ignore: leftOut('waapi'),
  },
  {
    name: 'animejs',
    path: 'dist/providers/animejs.js',
    import: '*',
    gzip: true,
    ignore: leftOut('animejs'),
  },
  {
    name: 'testing',
    path: 'dist/testing/index.js',
    import: '*',
    gzip: true,
    ignore: leftOut('testing'),
  },
  {
    name: 'scope',
    path: addedTo('scope-entry.js', coreFiles),
    gzip: true,
    modifyEsbuildConfig: copiedAsIs,
  },
];
