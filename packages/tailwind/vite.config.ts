/// <reference types='vitest' />
import { defineConfig } from 'vite';
import dts from 'vite-plugin-dts';
import { writeImportExtensions } from '../../tools/vite/dts-extensions.mjs';
import * as path from 'path';
import { visualizer } from 'rollup-plugin-visualizer';
import { copyFileSync } from 'node:fs';

export default defineConfig(() => ({
  root: __dirname,
  cacheDir: '../../node_modules/.vite/packages/tailwind',
  plugins: [
    dts({
      entryRoot: 'src',
      tsconfigPath: path.join(__dirname, 'tsconfig.lib.json'),
      beforeWriteFile: writeImportExtensions(__dirname),
    }),
    {
      // the tarball ships `dist/LICENSE`: copied by this build, so that a
      // package build alone (not only the root `npm run build`) is publishable
      name: 'udixio:license',
      applyToEnvironment: (env) => env.name === 'client',
      closeBundle() {
        copyFileSync(
          path.join(__dirname, '../../LICENSE'),
          path.join(this.environment.config.build.outDir, 'LICENSE'),
        );
      },
    },
    visualizer({
      filename: '../../stats/tailwind.html',
      open: false,
      gzipSize: true,
      brotliSize: true,
    }),
  ],
  worker: {
    format: 'es',
    rollupOptions: {
      // The inlined worker must include its dependencies: bare package imports
      // cannot be resolved from a Blob URL at runtime.
      external: [],
    },
  },
  // Library build, one environment per runtime. The node environment keeps
  // its dependencies external; the browser one bundles everything but
  // `@udixio/theme` (its own browser build), so that `dist/browser.js` and
  // `dist/vite.browser.js` are self-contained for bundlers that fetch npm
  // packages whole and resolve nothing further.
  // See: https://vitejs.dev/guide/build.html#library-mode
  build: {
    outDir: './dist',
    reportCompressedSize: true,
    commonjsOptions: {
      transformMixedEsModules: true,
    },
    lib: {
      // entries are per environment, below
      entry: {},
      name: '@udixio/tailwind',
      fileName: (format, entryName) =>
        `${entryName}.${format === 'es' ? 'js' : 'cjs'}`,
      formats: ['es' as const, 'cjs' as const],
    },
  },
  environments: {
    ssr: {
      build: {
        emptyOutDir: true,
        // No identifier mangling for the node build: the WebContainer engine
        // resolved `class e { … new e() }` to a same-named import (`import {
        // InjectionMode as e } from "awilix"`) in the load-from-path chunk.
        minify: false,
        lib: {
          entry: {
            node: 'src/index.node.ts',
            // `@udixio/tailwind/vite`: the Vite plugin
            'vite.node': 'src/vite/index.node.ts',
          },
        },
        rollupOptions: {
          // External packages that should not be bundled into the node build.
          external: ['tailwindcss', '@udixio/theme', 'pathe', 'vite'],
        },
      },
    },
    client: {
      build: {
        // built after the node environment, into the same directory
        emptyOutDir: false,
        lib: {
          entry: {
            browser: 'src/index.browser.ts',
            'vite.browser': 'src/vite/index.browser.ts',
          },
        },
        rollupOptions: {
          external: ['@udixio/theme'],
        },
      },
    },
  },
  builder: {
    buildApp: async (builder) => {
      await builder.build(builder.environments.ssr);
      await builder.build(builder.environments.client);
    },
  },
  test: {
    watch: false,
    globals: true,
    environment: 'node',
    include: ['src/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}'],
    exclude: [
      '**/{progress,search,slider,switch}-motion.browser.spec.ts',
      '**/motion-policy.browser.spec.ts',
      '**/{slider,switch}-adapters.browser.spec.ts',
      '**/search-{angular,react,svelte}.browser.spec.ts',
      '**/slider-hydration.browser.spec.tsx',
      '**/slider-svelte-hydration.browser.spec.ts',
      '**/progress-svelte-hydration.browser.spec.ts',
      '**/slider-angular-hydration.browser.spec.ts',
      '**/switch-hydration.browser.spec.tsx',
      '**/switch-svelte-hydration.browser.spec.ts',
      '**/switch-angular-hydration.browser.spec.ts',
      '**/motion-svelte-hydration.browser.spec.ts',
      '**/node_modules/**',
    ],
    reporters: ['default'],
    coverage: {
      reportsDirectory: './test-output/vitest/coverage',
      provider: 'v8' as const,
    },
  },
}));
