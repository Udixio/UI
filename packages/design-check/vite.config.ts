/// <reference types='vitest' />
import { defineConfig } from 'vitest/config';
import dts from 'vite-plugin-dts';
import { builtinModules } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pkg from './package.json' with { type: 'json' };

const root = dirname(fileURLToPath(import.meta.url));
// Built-in modules and the declared dependencies stay outside the bundle: the CLI loads them at run time.
const external = [
  ...builtinModules,
  ...builtinModules.map((name) => `node:${name}`),
  ...Object.keys(pkg.dependencies),
];

export default defineConfig({
  root,
  cacheDir: '../../node_modules/.vite/packages/design-check',
  plugins: [
    dts({
      entryRoot: 'src',
      tsconfigPath: join(root, 'tsconfig.lib.json'),
    }),
  ],
  build: {
    ssr: true,
    outDir: './dist',
    emptyOutDir: true,
    reportCompressedSize: true,
    lib: {
      entry: {
        index: 'src/index.ts',
        cli: 'src/cli.ts',
        // The Vite plugin that keeps the journal of file changes: imported by the project's vite.config.
        vite: 'src/vite.ts',
        // The child process that reads a project's theme: its own file, so that it runs as a plain Node script.
        'theme-snapshot-worker': 'src/theme-snapshot-worker.ts',
      },
      name: '@udixio/design-check',
      formats: ['es'],
    },
    rollupOptions: {
      external,
    },
  },
  test: {
    name: 'design-check',
    watch: false,
    environment: 'node',
    include: ['{src,tests}/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}'],
    // Each browser test file starts a Chromium: one file at a time keeps the memory of the machine in bounds.
    fileParallelism: false,
    testTimeout: 60000,
    hookTimeout: 60000,
    reporters: ['default'],
  },
});
