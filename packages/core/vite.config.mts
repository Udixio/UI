/// <reference types='vitest' />
import { defineConfig } from 'vite';
import dts from 'vite-plugin-dts';
import { writeImportExtensions } from '../../tools/vite/dts-extensions.mjs';
import * as path from 'path';
import { playwright } from '@vitest/browser-playwright';

// Browser specs (`*.browser.spec.ts`) drive the controllers in real Chromium, Firefox and WebKit: CORE_BROWSERS selects them.
const browsers = (process.env.CORE_BROWSERS ?? 'chromium,firefox,webkit')
  .split(',')
  .map((browser) => browser.trim() as 'chromium' | 'firefox' | 'webkit');

export default defineConfig(() => ({
  root: import.meta.dirname,
  cacheDir: '../../node_modules/.vite/packages/core',
  // The workspace resolves @udixio/motion to its sources (`development` condition), where the build flag of its
  // development checks is not replaced: there, the sources are development (packages/motion/src/build-flags.d.ts).
  define: { __MOTION_CHECKS__: 'true' },
  plugins: [
    dts({
      entryRoot: 'src',
      tsconfigPath: path.join(import.meta.dirname, 'tsconfig.lib.json'),
      beforeWriteFile: writeImportExtensions(import.meta.dirname),
    }),
  ],
  // Uncomment this if you are using workers.
  // worker: {
  //  plugins: [],
  // },
  // Configuration for building your library.
  // See: https://vite.dev/guide/build.html#library-mode
  build: {
    outDir: './dist',
    emptyOutDir: true,
    reportCompressedSize: true,
    commonjsOptions: {
      transformMixedEsModules: true,
    },
    lib: {
      // Could also be a dictionary or array of multiple entry points.
      entry: {
        index: 'src/index.ts',
        dom: 'src/dom.ts',
      },
      name: '@udixio/core',
      fileName: (format, entryName) =>
        `${entryName}.${format === 'cjs' ? 'cjs' : 'js'}`,
      // Change this to the formats you want to support.
      // Don't forget to update your package.json as well.
      formats: ['es' as const, 'cjs' as const],
    },
    rollupOptions: {
      // External packages that should not be bundled into your library.
      external: [
        '@udixio/motion',
        '@udixio/motion/policy',
        '@udixio/motion/animate',
        '@udixio/motion/preset-specs',
        'clsx',
        'tailwind-merge',
        '@fortawesome/fontawesome-svg-core',
      ],
    },
  },
  test: {
    name: '@udixio/core',
    watch: false,
    globals: true,
    passWithNoTests: true,
    projects: [
      {
        // An inline project does not inherit the root `define`.
        define: { __MOTION_CHECKS__: 'true' },
        test: {
          name: 'unit',
          globals: true,
          environment: 'node',
          include: [
            '{src,tests}/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}',
          ],
          exclude: ['**/*.browser.spec.ts', '**/node_modules/**'],
        },
      },
      {
        // As the unit project: the motion sources read the flag of their development checks (animateStyle, the box walk).
        define: { __MOTION_CHECKS__: 'true' },
        test: {
          name: 'browser',
          globals: true,
          include: ['src/**/*.browser.spec.ts'],
          browser: {
            enabled: true,
            provider: playwright(),
            headless: true,
            instances: browsers.map((browser) => ({ browser })),
          },
        },
      },
    ],
    reporters: ['default'],
    coverage: {
      reportsDirectory: './test-output/vitest/coverage',
      provider: 'v8' as const,
    },
  },
}));
