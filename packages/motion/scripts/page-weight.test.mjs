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
  for (const { afterFirstAnimationBytes, chunkBytes } of rows) {
    assert.ok(
      Number.isInteger(afterFirstAnimationBytes) &&
        afterFirstAnimationBytes > 0,
      `${afterFirstAnimationBytes} is not a size in bytes`,
    );
    assert.ok(
      Number.isInteger(chunkBytes) && chunkBytes > 0,
      `${chunkBytes} is not a size in bytes`,
    );
    // The chunks gzipped together compress at least as well as one by one, each with its own gzip header.
    assert.ok(
      afterFirstAnimationBytes <= chunkBytes,
      `${afterFirstAnimationBytes} is above the sum of the chunks, ${chunkBytes}`,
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
      none.afterFirstAnimationBytes < react.afterFirstAnimationBytes,
      `${none.afterFirstAnimationBytes} is not below ${react.afterFirstAnimationBytes}`,
    );
  },
);

test(
  'a page that imports only React weighs next to nothing: React stays external',
  { timeout: 120_000 },
  async () => {
    const directory = await mkdtemp(join(tmpdir(), 'page-weight-'));
    const onlyReact = join(directory, 'only-react.js');
    await writeFile(
      onlyReact,
      "import { useState } from 'react';\nexport const hook = useState;\n",
    );
    const react = await measurePage(dist, reactPage);
    const only = await measurePage(dist, onlyReact);
    assert.ok(
      only.afterFirstAnimationBytes * 100 < react.afterFirstAnimationBytes,
      `${only.afterFirstAnimationBytes} is not under 1% of ${react.afterFirstAnimationBytes}: React was bundled`,
    );
  },
);

test(
  'a dynamic import is not followed: its chunk does not enter the load',
  { timeout: 120_000 },
  async () => {
    const directory = await mkdtemp(join(tmpdir(), 'page-weight-'));
    const base = "export { attach } from '@udixio/motion';\n";
    const plain = join(directory, 'plain.js');
    const lazy = join(directory, 'lazy.js');
    const layout = join(directory, 'layout.js');
    await writeFile(plain, base);
    await writeFile(
      lazy,
      `${base}export const loadLayout = () => import('@udixio/motion/layout');\n`,
    );
    // The layout entry loaded statically, to know how much a chunk of the package weighs.
    await writeFile(layout, "export * from '@udixio/motion/layout';\n");
    const without = await measurePage(dist, plain);
    const withLazy = await measurePage(dist, lazy);
    const layoutAlone = await measurePage(dist, layout);
    // The import() call itself is a few bytes of the entry; the chunk it names is not in the load.
    const grown =
      withLazy.afterFirstAnimationBytes - without.afterFirstAnimationBytes;
    assert.ok(
      grown * 10 < layoutAlone.afterFirstAnimationBytes,
      `the lazy page grew by ${grown} bytes, a tenth of the layout entry (${layoutAlone.afterFirstAnimationBytes}): its chunk was followed`,
    );
  },
);
