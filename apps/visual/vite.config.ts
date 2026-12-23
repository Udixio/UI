import { fileURLToPath } from 'node:url';
import angular from '@analogjs/vite-plugin-angular';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import udixio from '@udixio/tailwind/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const adapterSource = (name: string) =>
  fileURLToPath(
    new URL(`../../packages/${name}/src/index.ts`, import.meta.url),
  );

export default defineConfig({
  root: import.meta.dirname,
  cacheDir: '../../node_modules/.vite/apps/visual',
  plugins: [
    udixio(),
    tailwindcss(),
    react(),
    svelte(),
    angular({
      tsconfig: fileURLToPath(
        new URL('./tsconfig.angular.json', import.meta.url),
      ),
      // The app mixes React's TSX and Svelte's TypeScript with Angular's.
      transformFilter: (_code: string, id: string) =>
        id.includes('/examples/angular/') ||
        id.includes('/packages/ui-angular/'),
    }),
  ],
  // The workspace resolves @udixio/motion to its sources (`development` condition), where the build flag of its
  // development checks is not replaced: there, the sources are development (packages/motion/src/build-flags.d.ts).
  define: { __MOTION_CHECKS__: 'true' },
  resolve: {
    // The sources of the packages, as they are in the branch: a change shows without building them.
    conditions: ['development', 'browser', 'module'],
    alias: {
      '@udixio/ui-react': adapterSource('ui-react'),
      '@udixio/ui-angular': adapterSource('ui-angular'),
      '@udixio/ui-svelte': adapterSource('ui-svelte'),
    },
    // The examples are files of the documentation, which has its own copy of each framework.
    dedupe: [
      'react',
      'react-dom',
      'svelte',
      '@angular/common',
      '@angular/core',
      '@angular/platform-browser',
      'rxjs',
    ],
  },
  build: { chunkSizeWarningLimit: 2000 },
});
