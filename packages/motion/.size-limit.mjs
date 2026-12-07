// The lines of `size-limit`, measured in this folder after the build (`npx size-limit`). No line has a limit: size-limit measures
// every entry and fails none. `size-report.json` records the same lines, measured by `node scripts/size-report.mjs`, and is the alert
// (spec §6.6): a change of weight shows in its diff, and the commit that writes it explains the change.
//
// Every line measures one file of `dist/`: a bundle of its entry, or the stylesheet as it is. Never a sum of files gzipped one by
// one: a sum counts the code the files share once per file, and grows with the number of modules the build writes.
//
// - `core`: the main entry, bundled as a page loads it, with the lazy entries left out. The engine is in it (spec §3.1).
// - `engine`: the engine entry, `@udixio/motion/engine`, bundled as the core is: the same lazy entries left out.
// - `states`, `drivers`, `axis-split`, `continuous` and `scope`: what each adds to a page that has the core. Their entry is
//   bundled with the files the core loads left out, so the figure is what the entry brings with it.
// - `attributes` and the other lazy entries below it: bundled alone, as a page loads them, with the other lazy entries left out.
//   Their figure counts the shared code they import, so the figures of entries that share code overlap.
// - `core-new`: the main entry as `attach`, `defineMotion` and `getBinding`: what the new model weighs, bundled as a page loads it.
import { realpathSync } from 'node:fs';
import { relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { staticClosure } from './scripts/dist-closure.mjs';

// esbuild resolves imports to real paths: a dist/ that is a symbolic link is compared where it points.
const dist = realpathSync(fileURLToPath(new URL('./dist/', import.meta.url)));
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

/**
 * The esbuild plugin of a line that adds to the core: a relative import that resolves to one of `files` (paths relative to
 * `dist/`) is external, so the line bundles its entry with the code the core already loads left out.
 */
const leavingOut = (files) => (config) => ({
  ...config,
  plugins: [
    ...(config.plugins ?? []),
    {
      name: 'leave-out-core-files',
      setup(build) {
        build.onResolve({ filter: /^\.\.?\// }, (args) => {
          const file = relative(dist, resolve(args.resolveDir, args.path))
            .split(sep)
            .join('/');
          return files.includes(file)
            ? { path: args.path, external: true }
            : undefined;
        });
      },
    },
  ],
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
    path: 'dist/engine-entry.js',
    import: '*',
    gzip: true,
    ignore: LAZY_ENTRIES,
  },
  {
    name: 'states',
    path: 'dist/state-entry.js',
    import: '*',
    gzip: true,
    ignore: leftOut('state-entry'),
    modifyEsbuildConfig: leavingOut(coreFiles),
  },
  {
    name: 'drivers',
    path: 'dist/driver-entry.js',
    import: '*',
    gzip: true,
    ignore: leftOut('driver-entry'),
    modifyEsbuildConfig: leavingOut(coreFiles),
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
    path: 'dist/axis-split-entry.js',
    import: '*',
    gzip: true,
    ignore: leftOut('axis-split-entry'),
    modifyEsbuildConfig: leavingOut(coreFiles),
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
    path: 'dist/continuous-entry.js',
    import: '*',
    gzip: true,
    ignore: leftOut('continuous-entry'),
    modifyEsbuildConfig: leavingOut(coreFiles),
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
    path: 'dist/scope-entry.js',
    import: '*',
    gzip: true,
    ignore: leftOut('scope-entry'),
    modifyEsbuildConfig: leavingOut(coreFiles),
  },
];
