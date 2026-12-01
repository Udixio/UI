import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  mkdtemp,
  mkdir,
  writeFile,
  readFile,
  readdir,
  realpath,
  lstat,
  rm,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRun } from './new-run.mjs';

// A fake experiment root: the template, one fixture brand with two kit variants,
// and the shared install the runs link to.
async function fixtureRoot() {
  const root = await mkdtemp(join(tmpdir(), 'design-agent-new-run-'));
  await mkdir(join(root, 'template', 'src'), { recursive: true });
  await writeFile(
    join(root, 'template', 'package.json'),
    '{"name":"template"}\n',
  );
  await writeFile(
    join(root, 'template', 'src', 'App.tsx'),
    'export default null;\n',
  );
  await mkdir(join(root, 'shared', 'node_modules', 'react'), {
    recursive: true,
  });
  await mkdir(join(root, 'brands', 'fixture', 'kits', 'v2'), {
    recursive: true,
  });
  await mkdir(join(root, 'brands', 'fixture', 'kits', 'v3'), {
    recursive: true,
  });
  await writeFile(
    join(root, 'brands', 'fixture', 'theme.config.ts'),
    'export default {};\n',
  );
  await writeFile(
    join(root, 'brands', 'fixture', 'kits', 'v2', 'DESIGN.md'),
    '# v2\n',
  );
  await writeFile(
    join(root, 'brands', 'fixture', 'kits', 'v3', 'DESIGN.md'),
    '# v3\n',
  );
  return root;
}

test('createRun copies the template, the brand theme and only the variant kit', async (t) => {
  const root = await fixtureRoot();
  t.after(() => rm(root, { recursive: true, force: true }));

  const runPath = createRun({
    brand: 'fixture',
    variant: 'v2',
    screen: 's',
    root,
  });

  assert.equal(runPath, join(root, 'runs', 'fixture', 'v2', 's'));
  assert.equal(
    await readFile(join(runPath, 'theme.config.ts'), 'utf8'),
    await readFile(join(root, 'brands', 'fixture', 'theme.config.ts'), 'utf8'),
  );
  assert.equal(await readFile(join(runPath, 'DESIGN.md'), 'utf8'), '# v2\n');
  assert.equal(
    await readFile(join(runPath, 'src', 'App.tsx'), 'utf8'),
    'export default null;\n',
  );
  assert.deepEqual((await readdir(runPath)).sort(), [
    'DESIGN.md',
    'node_modules',
    'package.json',
    'src',
    'theme.config.ts',
  ]);
});

test('createRun links node_modules to the shared install', async (t) => {
  const root = await fixtureRoot();
  t.after(() => rm(root, { recursive: true, force: true }));

  const runPath = createRun({
    brand: 'fixture',
    variant: 'v2',
    screen: 's',
    root,
  });

  assert.ok((await lstat(join(runPath, 'node_modules'))).isSymbolicLink());
  assert.equal(
    await realpath(join(runPath, 'node_modules')),
    await realpath(join(root, 'shared', 'node_modules')),
  );
});

test('createRun refuses a run that already exists', async (t) => {
  const root = await fixtureRoot();
  t.after(() => rm(root, { recursive: true, force: true }));
  createRun({ brand: 'fixture', variant: 'v2', screen: 's', root });

  assert.throws(
    () => createRun({ brand: 'fixture', variant: 'v2', screen: 's', root }),
    /already exists/,
  );
});

test('createRun refuses a variant without a kit directory', async (t) => {
  const root = await fixtureRoot();
  t.after(() => rm(root, { recursive: true, force: true }));

  assert.throws(
    () => createRun({ brand: 'fixture', variant: 'v9', screen: 's', root }),
    /kit/,
  );
});
