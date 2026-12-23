/// <reference types='vitest' />
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import dts from 'vite-plugin-dts';
import { writeImportExtensions } from '../../tools/vite/dts-extensions.mjs';
import * as path from 'path';
import { visualizer } from 'rollup-plugin-visualizer';
import { playwright } from '@vitest/browser-playwright';

const getUdixioVite = async () => {
  // @ts-expect-error - NX_GRAPH_CREATION is a global variable set by Nx
  if (global.NX_GRAPH_CREATION) {
    return;
  } else {
    const dynamicPath = '@udixio/theme/vite';
    return (await import(dynamicPath)).default();
  }
};

// The dependencies stay imports: the consumer's bundler resolves one copy of each. The icons are the exception: their
// packages have no CommonJS build for `index.cjs` to require, and the components use a dozen of them.
const { dependencies, peerDependencies } = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
);
const packages = Object.keys({ ...dependencies, ...peerDependencies }).filter(
  (name) => !name.startsWith('@udixio/icons-'),
);
const isDependency = (id: string) =>
  packages.some((name) => id === name || id.startsWith(`${name}/`));

export default defineConfig(async () => ({
  root: __dirname,
  base: './',
  cacheDir: '../../node_modules/.vite/packages/ui-react',
  // The workspace resolves @udixio/motion to its sources (`development` condition), where the build flag of its
  // development checks is not replaced: there, the sources are development (packages/motion/src/build-flags.d.ts).
  define: { __MOTION_CHECKS__: 'true' },
  // Library artifacts must never depend on React's development-only JSX
  // runtime, even when a caller has NODE_ENV=development in its shell.
  oxc: {
    jsx: {
      runtime: 'automatic' as const,
      development: false,
    },
  },
  plugins: [
    await getUdixioVite(),
    react(),
    dts({
      entryRoot: 'src',
      tsconfigPath: path.join(__dirname, 'tsconfig.lib.json'),
      beforeWriteFile: writeImportExtensions(__dirname),
    }),
    visualizer({
      filename: '../../stats/ui-react.html',
      open: false,
      gzipSize: true,
      brotliSize: true,
    }),
  ],
  worker: {
    format: 'es' as const,
    rollupOptions: {
      output: {
        entryFileNames: '[name].js',
      },
    },
  },
  // Configuration for building your library.
  // See: https://vitejs.dev/guide/build.html#library-mode
  build: {
    outDir: './dist',
    emptyOutDir: true,
    reportCompressedSize: true,
    commonjsOptions: {
      transformMixedEsModules: true,
    },
    lib: {
      ssr: true,
      // Could also be a dictionary or array of multiple entry points.
      entry: 'src/index.ts',
      name: '@udixio/ui-react',
      // The module of a `?worker` import has the query in its name, which an import path cannot hold.
      fileName: (format: string, name: string) =>
        `${name.replace('.ts?worker', '.constructor')}.${format === 'es' ? 'js' : 'cjs'}`,
      // Change this to the formats you want to support.
      // Don't forget to update your package.json as well.
      formats: ['es' as const, 'cjs' as const],
    },
    rollupOptions: {
      output: {
        // One output file per source module, so that each keeps its own `'use client'`: a Server Component renders the
        // components as client references, and still calls what is not one (`generateThemeCss`, the style functions).
        preserveModules: true,
        preserveModulesRoot: 'src',
        // Worker JS emitted without a hash so the reference in dist/index.js stays stable
        assetFileNames: '[name][extname]',
      },
      external: isDependency,
    },
  },
  test: {
    watch: false,
    globals: true,
    reporters: ['default'],
    coverage: {
      reportsDirectory: './test-output/vitest/coverage',
      provider: 'v8' as const,
    },
    // The jsdom specs run as `unit`; the browser specs (`*.browser.spec.tsx`) run the real components in Chromium, with the
    // stylesheet, so layout and the `pointer-fine` variant are the ones a reader sees.
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          environment: 'jsdom',
          setupFiles: ['./src/tests/setup.ts'],
          include: [
            '{src,tests}/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}',
          ],
          exclude: ['**/*.browser.spec.tsx', '**/node_modules/**'],
        },
      },
      {
        extends: true,
        test: {
          name: 'browser',
          include: ['src/**/*.browser.spec.tsx'],
          css: true,
          browser: {
            enabled: true,
            provider: playwright(),
            headless: true,
            instances: [{ browser: 'chromium' as const }],
          },
        },
      },
    ],
  },
}));
