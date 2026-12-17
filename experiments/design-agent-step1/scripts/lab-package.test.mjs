// The overlay of a lab's node_modules: the install's entries as links, the packed package as real files, and the
// runtime dependencies the install lacks linked from the repository. The install itself is never written to.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import {
  lstat,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  readlink,
  rm,
  stat,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { installPackage } from './lab-package.mjs';
import { UsageError } from './lab-errors.mjs';

const execFileAsync = promisify(execFile);

const MANIFEST = {
  name: '@udixio/design-check',
  version: '0.0.0',
  bin: { 'udixio-design': './dist/cli.js' },
  dependencies: { 'playwright-core': '^1.64.0', typescript: '^5.9.3' },
};

async function scratch(t) {
  const root = await mkdtemp(join(tmpdir(), 'lab-package-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  return root;
}

// The shared install (packages, a scope, a binary link) and the repository's install, where pnpm hoists
// playwright-core under .pnpm/node_modules and typescript is not.
async function fakeInstalls(root) {
  const shared = join(root, 'shared');
  await mkdir(join(shared, '.bin'), { recursive: true });
  await mkdir(join(shared, 'vite'));
  await writeFile(join(shared, 'vite', 'bin.js'), '');
  await symlink(join('..', 'vite', 'bin.js'), join(shared, '.bin', 'vite'));
  await mkdir(join(shared, 'typescript'));
  await writeFile(
    join(shared, 'typescript', 'package.json'),
    '{"name":"typescript"}',
  );
  await mkdir(join(shared, '@udixio', 'theme'), { recursive: true });
  await writeFile(
    join(shared, '@udixio', 'theme', 'package.json'),
    '{"name":"@udixio/theme"}',
  );
  const repo = join(root, 'repo', 'node_modules');
  await mkdir(join(repo, '.pnpm', 'node_modules', 'playwright-core'), {
    recursive: true,
  });
  await writeFile(
    join(repo, '.pnpm', 'node_modules', 'playwright-core', 'package.json'),
    '{"name":"playwright-core"}',
  );
  return { shared, repo };
}

// A packed package as npm pack makes it: a package folder inside the tarball.
async function fakeTarball(root, manifest) {
  const source = join(root, 'pack-source');
  await mkdir(join(source, 'package', 'dist'), { recursive: true });
  await writeFile(
    join(source, 'package', 'package.json'),
    JSON.stringify(manifest),
  );
  await writeFile(
    join(source, 'package', 'dist', 'cli.js'),
    '#!/usr/bin/env node\n',
  );
  const tarball = join(root, 'package.tgz');
  await execFileAsync('tar', ['-czf', tarball, '-C', source, 'package']);
  return tarball;
}

async function projectDir(root) {
  const project = join(root, 'lab', 'project');
  await mkdir(project, { recursive: true });
  return project;
}

test('the overlay links the install, places the package as real files, and links only what the install lacks', async (t) => {
  const root = await scratch(t);
  const { shared, repo } = await fakeInstalls(root);
  const tarball = await fakeTarball(root, MANIFEST);
  const project = await projectDir(root);
  const result = await installPackage({
    project,
    tarball,
    base: shared,
    fallbackNodeModules: [repo],
  });
  assert.deepEqual(result, {
    name: '@udixio/design-check',
    version: '0.0.0',
    bin: ['udixio-design'],
    linked: ['playwright-core'],
  });
  const target = join(project, 'node_modules');
  assert.equal((await lstat(target)).isDirectory(), true);
  assert.equal(await readlink(join(target, 'vite')), join(shared, 'vite'));
  assert.equal(
    await readlink(join(target, '@udixio', 'theme')),
    join(shared, '@udixio', 'theme'),
  );
  assert.equal(
    await readlink(join(target, 'typescript')),
    join(shared, 'typescript'),
  );
  assert.equal(
    (
      await lstat(join(target, '@udixio', 'design-check', 'package.json'))
    ).isFile(),
    true,
  );
  assert.equal(
    await readlink(join(target, 'playwright-core')),
    join(repo, '.pnpm', 'node_modules', 'playwright-core'),
  );
  assert.equal(
    await readlink(join(target, '.bin', 'udixio-design')),
    join('..', '@udixio', 'design-check', 'dist', 'cli.js'),
  );
  assert.notEqual(
    (await stat(join(target, '.bin', 'udixio-design'))).mode & 0o111,
    0,
  );
  // The install is untouched, and nothing is left in the lab but the project.
  assert.deepEqual((await readdir(shared)).sort(), [
    '.bin',
    '@udixio',
    'typescript',
    'vite',
  ]);
  assert.deepEqual(await readdir(join(shared, '@udixio')), ['theme']);
  assert.deepEqual(await readdir(join(root, 'lab')), ['project']);
});

test('a package the install already has is replaced in the overlay, and the install keeps its own copy', async (t) => {
  const root = await scratch(t);
  const { shared, repo } = await fakeInstalls(root);
  await mkdir(join(shared, '@udixio', 'design-check'), { recursive: true });
  await writeFile(
    join(shared, '@udixio', 'design-check', 'package.json'),
    '{"name":"old"}',
  );
  const tarball = await fakeTarball(root, MANIFEST);
  const project = await projectDir(root);
  await installPackage({
    project,
    tarball,
    base: shared,
    fallbackNodeModules: [repo],
  });
  assert.match(
    await readFile(
      join(project, 'node_modules', '@udixio', 'design-check', 'package.json'),
      'utf8',
    ),
    /"name":"@udixio\/design-check"/,
  );
  assert.equal(
    await readFile(
      join(shared, '@udixio', 'design-check', 'package.json'),
      'utf8',
    ),
    '{"name":"old"}',
  );
});

test('a runtime dependency that neither the install nor the repository has is refused', async (t) => {
  const root = await scratch(t);
  const { shared, repo } = await fakeInstalls(root);
  const tarball = await fakeTarball(root, {
    ...MANIFEST,
    dependencies: { 'left-pad': '1.0.0' },
  });
  const project = await projectDir(root);
  await assert.rejects(
    installPackage({
      project,
      tarball,
      base: shared,
      fallbackNodeModules: [repo],
    }),
    (error) =>
      error instanceof UsageError &&
      /runtime dependency left-pad/.test(error.message),
  );
});

test('a missing tarball is refused before anything is written', async (t) => {
  const root = await scratch(t);
  const { shared, repo } = await fakeInstalls(root);
  const project = await projectDir(root);
  await assert.rejects(
    installPackage({
      project,
      tarball: join(root, 'nope.tgz'),
      base: shared,
      fallbackNodeModules: [repo],
    }),
    /no such package tarball/,
  );
  await assert.rejects(lstat(join(project, 'node_modules')), {
    code: 'ENOENT',
  });
});
