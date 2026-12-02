// The lines of `size-limit`, measured in this folder after the build (`npx size-limit`). No line has a limit: size-limit measures
// every entry and fails none. `size-report.json` records the same lines, measured by `node scripts/size-report.mjs`, and is the alert
// (spec §6.6): a change of weight shows in its diff, and the commit that writes it explains the change.
//
// - `core`: the main entry, bundled as a page loads it, with the lazy entries left out.
// - `engine`: what the engine adds to a page that has the core. The files the engine loads that the core does not are
//   gzipped one by one and summed (spec §6.5). The chunk names carry a hash, so those files are read from `dist/` when the
//   check runs.
// - `states` and `drivers`: what each adds to a page that has the core and the engine: the files of the engine are left out
//   too, as the engine is loaded before them.
// - `core-new`: the main entry as `attach`, `defineMotion` and `getBinding`, with the whole engine: what the new model
//   weighs, bundled as a page loads it.
import { fileURLToPath } from 'node:url';
import { staticClosure } from './scripts/dist-closure.mjs';

const dist = fileURLToPath(new URL('./dist/', import.meta.url));
const coreFiles = staticClosure(dist, 'index.js');
const engineFiles = staticClosure(dist, 'engine.js');

/** The lazy entries: a page loads each on first use, so the core's line leaves them out. */
export const LAZY_ENTRIES = [
  './layout.js',
  './value.js',
  './sequence.js',
  './gesture.js',
  './text.js',
  './continuous.js',
  './engine.js',
  './states.js',
  './drivers.js',
  './attributes.js',
  './axis-split.js',
];

/** The lazy entries a line leaves out, other than its own: size-limit bundles a dynamic import, and a page loads each lazy entry on first use. */
const leftOut = (name) =>
  LAZY_ENTRIES.filter((entry) => entry !== `./${name}.js`);

/** The files of `dist/` that `entry` loads and that `loaded` does not hold, as the paths of a check: the entry, and the chunks only it imports. */
const addedTo = (entry, loaded) =>
  staticClosure(dist, entry)
    .filter((file) => !loaded.includes(file))
    .map((file) => `dist/${file}`);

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
    path: addedTo('engine.js', coreFiles),
    gzip: true,
    modifyEsbuildConfig: copiedAsIs,
  },
  {
    name: 'states',
    path: addedTo('states.js', [...coreFiles, ...engineFiles]),
    gzip: true,
    modifyEsbuildConfig: copiedAsIs,
  },
  {
    name: 'drivers',
    path: addedTo('drivers.js', [...coreFiles, ...engineFiles]),
    gzip: true,
    modifyEsbuildConfig: copiedAsIs,
  },
  {
    name: 'attributes',
    path: addedTo('attributes.js', [...coreFiles, ...engineFiles]),
    gzip: true,
    ignore: leftOut('attributes'),
  },
  {
    name: 'axis-split',
    path: addedTo('axis-split.js', [...coreFiles, ...engineFiles]),
    gzip: true,
    modifyEsbuildConfig: copiedAsIs,
  },
  {
    name: 'core-new',
    path: ['dist/index.js', 'dist/engine.js'],
    import: {
      'dist/index.js': '{ attach, defineMotion, getBinding }',
      'dist/engine.js': '*',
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
    path: 'dist/value.js',
    import: '*',
    gzip: true,
    ignore: leftOut('value'),
  },
  {
    name: 'sequence',
    path: 'dist/sequence.js',
    import: '*',
    gzip: true,
    ignore: leftOut('sequence'),
  },
  {
    name: 'gesture',
    path: 'dist/gesture.js',
    import: '*',
    gzip: true,
    ignore: leftOut('gesture'),
  },
  {
    name: 'text',
    path: 'dist/text.js',
    import: '*',
    gzip: true,
    ignore: leftOut('text'),
  },
  {
    name: 'svg',
    path: 'dist/svg.js',
    import: '*',
    gzip: true,
    ignore: leftOut('svg'),
  },
  {
    name: 'animate',
    path: 'dist/animate.js',
    import: '*',
    gzip: true,
    ignore: leftOut('animate'),
  },
  {
    name: 'continuous',
    path: 'dist/continuous.js',
    import: '*',
    gzip: true,
    ignore: leftOut('continuous'),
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
    path: 'dist/scope.js',
    import: '*',
    gzip: true,
    ignore: leftOut('scope'),
  },
];
