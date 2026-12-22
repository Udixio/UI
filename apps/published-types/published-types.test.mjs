import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { cp, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { installApp, packPackages } from './install-app.mjs';

const require = createRequire(import.meta.url);

/** An app for each way to use the packages, with only what it needs: the types of a framework are not there for another one. */
const CONSUMERS = {
  'core.ts': ['@udixio/core', '@udixio/icons-rounded-400', '@udixio/motion'],
  'theme.ts': ['@udixio/tailwind', '@udixio/theme', 'vite'],
  'react.tsx': ['@udixio/ui-react', '@types/react', 'react'],
  'svelte.ts': ['@udixio/ui-svelte', 'svelte'],
  'angular.ts': ['@udixio/ui-angular', '@angular/core'],
};

/** Angular 21 needs TypeScript 5.9, and Angular 22 needs TypeScript 6. */
const COMPILERS = ['typescript', 'typescript-6'];

/** What the compiler reports on an app that checks the types of its dependencies too. */
function check(compiler, folder) {
  const tsc = require.resolve(`${compiler}/lib/tsc.js`);
  return new Promise((resolve) => {
    execFile(
      process.execPath,
      [tsc, '--project', folder, '--pretty', 'false'],
      { cwd: folder, maxBuffer: 64 * 1024 * 1024 },
      (error, stdout, stderr) =>
        resolve(error ? stdout + stderr || String(error) : ''),
    );
  });
}

describe('the types of the published packages', { concurrency: 2 }, () => {
  let root;

  before(async () => {
    // Outside the repository, whose `node_modules` would give the packages what they do not declare.
    root = await realpath(await mkdtemp(join(tmpdir(), 'published-types-')));
    const archives = await packPackages(join(root, 'archives'));
    for (const [file, dependencies] of Object.entries(CONSUMERS)) {
      const folder = join(root, 'apps', file);
      await installApp(folder, [...dependencies, '@types/node'], archives);
      await cp(
        join(import.meta.dirname, 'consumers', file),
        join(folder, file),
      );
      await writeFile(
        join(folder, 'tsconfig.json'),
        JSON.stringify({
          compilerOptions: {
            noEmit: true,
            strict: true,
            skipLibCheck: false,
            target: 'es2022',
            lib: ['es2022', 'dom', 'dom.iterable'],
            module: 'preserve',
            moduleResolution: 'bundler',
            types: ['node'],
            ...(file.endsWith('.tsx') && { jsx: 'react-jsx' }),
          },
          files: [file],
        }),
      );
    }
  });
  after(() => rm(root, { recursive: true, force: true }));

  for (const compiler of COMPILERS)
    for (const file of Object.keys(CONSUMERS))
      it(`compile in ${file} with ${compiler}, without skipLibCheck`, async () => {
        assert.equal(await check(compiler, join(root, 'apps', file)), '');
      });
});
