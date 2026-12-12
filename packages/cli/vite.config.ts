/// <reference types='vitest' />
import { defineConfig } from 'vite';
import dts from 'vite-plugin-dts';
import * as path from 'path';
import { builtinModules } from 'node:module';

export default defineConfig(() => ({
  root: __dirname,
  cacheDir: '../../node_modules/.vite/packages/cli',
  plugins: [
    dts({
      entryRoot: 'src',
      tsconfigPath: path.join(__dirname, 'tsconfig.lib.json'),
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
        registry: 'src/registry/index.ts',
        bin: 'src/bin.ts',
      },
      name: '@udixio/cli',
      fileName: (_format: string, entryName: string) => `${entryName}.js`,
      formats: ['es' as const],
    },
    rollupOptions: {
      // The registry builder reads the adapter's sources with the TypeScript compiler of the workspace that builds it.
      external: [
        'typescript',
        ...builtinModules,
        ...builtinModules.map((name) => `node:${name}`),
      ],
    },
  },
  test: {
    name: 'cli',
    watch: false,
    globals: true,
    environment: 'node',
    include: ['{src,tests}/**/*.{test,spec}.ts'],
    reporters: ['default'],
    // Each scenario runs git in a temporary project.
    testTimeout: 20000,
  },
}));
