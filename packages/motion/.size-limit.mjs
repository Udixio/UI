// The budgets of `size-limit`, checked in this folder after the build (`npx size-limit`). `size-report.json` records the
// same lines, measured by `node scripts/size-report.mjs`.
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
const LAZY_ENTRIES = [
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
];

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
    limit: '27 kB',
  },
  {
    name: 'engine',
    path: addedTo('engine.js', coreFiles),
    gzip: true,
    modifyEsbuildConfig: copiedAsIs,
    limit: '16.35 kB',
  },
  {
    name: 'states',
    path: addedTo('states.js', [...coreFiles, ...engineFiles]),
    gzip: true,
    modifyEsbuildConfig: copiedAsIs,
    limit: '1.95 kB',
  },
  {
    name: 'drivers',
    path: addedTo('drivers.js', [...coreFiles, ...engineFiles]),
    gzip: true,
    modifyEsbuildConfig: copiedAsIs,
    limit: '3.0 kB',
  },
  {
    name: 'attributes',
    path: addedTo('attributes.js', [...coreFiles, ...engineFiles]),
    gzip: true,
    limit: '1.45 kB',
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
    limit: '26.35 kB',
  },
  {
    name: 'inserted',
    path: 'dist/inserted.js',
    import: '*',
    gzip: true,
    limit: '0.5 kB',
  },
  {
    name: 'layout',
    path: 'dist/layout.js',
    import: '*',
    gzip: true,
    limit: '14.25 kB',
  },
  {
    name: 'value',
    path: 'dist/value.js',
    import: '*',
    gzip: true,
    limit: '10.9 kB',
  },
  {
    name: 'sequence',
    path: 'dist/sequence.js',
    import: '*',
    gzip: true,
    limit: '14.3 kB',
  },
  {
    name: 'gesture',
    path: 'dist/gesture.js',
    import: '*',
    gzip: true,
    limit: '12.5 kB',
  },
  {
    name: 'text',
    path: 'dist/text.js',
    import: '*',
    gzip: true,
    limit: '12.3 kB',
  },
  {
    name: 'svg',
    path: 'dist/svg.js',
    import: '*',
    gzip: true,
    limit: '22.6 kB',
  },
  {
    name: 'animate',
    path: 'dist/animate.js',
    import: '*',
    gzip: true,
    limit: '10.5 kB',
  },
  {
    name: 'continuous',
    path: 'dist/continuous.js',
    import: '*',
    gzip: true,
    limit: '8.25 kB',
  },
  {
    name: 'presets',
    path: 'dist/presets.js',
    import: '*',
    gzip: true,
    limit: '2.9 kB',
  },
  {
    name: 'policy',
    path: 'dist/policy.js',
    import: '*',
    gzip: true,
    limit: '0.96 kB',
  },
  {
    name: 'active',
    path: 'dist/active.js',
    import: '*',
    gzip: true,
    limit: '1.3 kB',
  },
  {
    name: 'manifest',
    path: 'dist/manifest.js',
    import: '*',
    gzip: true,
    limit: '3.2 kB',
  },
  { name: 'motion-css', path: 'dist/motion.css', gzip: true, limit: '2.6 kB' },
  {
    name: 'css',
    path: 'dist/providers/css.js',
    import: '*',
    gzip: true,
    limit: '4.3 kB',
  },
  {
    name: 'waapi',
    path: 'dist/providers/waapi.js',
    import: '*',
    gzip: true,
    limit: '1.3 kB',
  },
  {
    name: 'animejs',
    path: 'dist/providers/animejs.js',
    import: '*',
    gzip: true,
    limit: '15.0 kB',
  },
  {
    name: 'testing',
    path: 'dist/testing/index.js',
    import: '*',
    gzip: true,
    limit: '1.7 kB',
  },
  {
    name: 'scope',
    path: 'dist/scope.js',
    import: '*',
    gzip: true,
    limit: '3.2 kB',
  },
];
