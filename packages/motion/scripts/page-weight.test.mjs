import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PAGES_DIR, measurePage, measurePages } from './page-weight.mjs';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const reactPage = join(PAGES_DIR, 'react-presence-hover.tsx');

test('both pages are measured', { timeout: 120_000 }, async () => {
  assert.ok(
    existsSync(join(dist, 'index.js')),
    'no dist/: build the package first (npx vite build in packages/motion)',
  );
  const rows = await measurePages(dist);
  assert.deepEqual(
    rows.map(({ page }) => page),
    ['react-presence-hover', 'plain-attach-states'],
  );
  for (const { staticBytes, chunkBytes } of rows) {
    assert.ok(
      Number.isInteger(staticBytes) && staticBytes > 0,
      `${staticBytes} is not a size in bytes`,
    );
    assert.ok(
      Number.isInteger(chunkBytes) && chunkBytes > 0,
      `${chunkBytes} is not a size in bytes`,
    );
  }
});

test(
  'a page that imports nothing weighs less than the React page',
  { timeout: 120_000 },
  async () => {
    const directory = await mkdtemp(join(tmpdir(), 'page-weight-'));
    const empty = join(directory, 'empty.js');
    await writeFile(empty, 'export {};\n');
    const react = await measurePage(dist, reactPage);
    const none = await measurePage(dist, empty);
    assert.ok(
      none.staticBytes < react.staticBytes,
      `${none.staticBytes} is not below ${react.staticBytes}`,
    );
  },
);
