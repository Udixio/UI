import { existsSync, mkdirSync, writeFileSync } from 'node:fs';

// The tsconfig of this app extends `$app/tsconfig`, which SvelteKit writes in node_modules when the app is built. The Vite builds of the
// packages read it before that, through the references of the root tsconfig, and fail when it is missing. `svelte-kit sync` cannot
// write it on install: it loads vite.config.ts, which imports packages that are not built yet. An empty one is enough until the build.
const directory = new URL('node_modules/$app/', import.meta.url);
const file = new URL('tsconfig.json', directory);

if (!existsSync(file)) {
  mkdirSync(directory, { recursive: true });
  writeFileSync(file, '{}\n');
}
