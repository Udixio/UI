import assert from 'node:assert/strict';
import { glob, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { it } from 'node:test';
import { testSsrApp } from '@udixio/ssr-support';

testSsrApp({
  name: 'Next.js',
  server: {
    command: process.execPath,
    args: ['node_modules/next/dist/bin/next', 'start'],
    cwd: import.meta.dirname,
  },
});

// The build tools of the theme ask for webpack. This repository has it installed, so the build passes here; an app does not.
it('Next.js leaves the build tools of the theme out of the server', async () => {
  const server = join(import.meta.dirname, '.next/server');
  const files = await Array.fromAsync(glob('**/*.js', { cwd: server }));
  assert.ok(files.length > 0, 'the server has no file');
  for (const file of files)
    assert.ok(
      !/unplugin\/webpack|webpack-virtual-modules/.test(
        await readFile(join(server, file), 'utf8'),
      ),
      `${file} has unplugin`,
    );
});
