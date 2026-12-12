/// <reference types='vitest' />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import dts from 'vite-plugin-dts';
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

// The components an app can copy with `udixio add <name>`: their sources become templates in `dist/registry`.
// Only a build writes them, so the tests and Nx's graph never need the CLI built.
const getUdixioRegistry = async (command: string) => {
  // @ts-expect-error - NX_GRAPH_CREATION is a global variable set by Nx
  if (global.NX_GRAPH_CREATION || command !== 'build') {
    return;
  }
  const dynamicPath = '@udixio/cli/registry';
  const { udixioRegistry } = (await import(
    dynamicPath
  )) as typeof import('@udixio/cli/registry');
  return udixioRegistry({
    packageRoot: __dirname,
    framework: 'react',
    items: [{ name: 'button', source: 'src/lib/components/Button.tsx' }],
  });
};

export default defineConfig(async ({ command }) => ({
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
    await getUdixioRegistry(command),
    dts({
      entryRoot: 'src',
      tsconfigPath: path.join(__dirname, 'tsconfig.lib.json'),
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
      fileName: 'index',
      // Change this to the formats you want to support.
      // Don't forget to update your package.json as well.
      formats: ['es' as const, 'cjs' as const],
    },
    rollupOptions: {
      output: {
        // Worker JS emitted without a hash so the reference in dist/index.js stays stable
        assetFileNames: '[name][extname]',
        chunkFileNames: '[name].js',
      },
      // External packages that should not be bundled into your library.
      external: [
        'react',
        'clsx',
        'throttle-debounce',
        'react-dom',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
        'tailwind-merge',
        '@udixio/core/dom',
        '@udixio/motion',
        '@udixio/motion/value',
        '@udixio/motion/sequence',
        '@udixio/motion/gesture',
        '@udixio/theme',
        '@udixio/tailwind',
      ],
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
