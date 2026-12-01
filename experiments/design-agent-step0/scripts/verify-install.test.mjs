import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { findInstallProblems } from './verify-install.mjs';

const EXPECTED = ['@udixio/core', '@udixio/theme'];

// A fake experiment: tarballs/ holds the packed files, shared/ the install made from them.
async function fixture({
  lock = undefined,
  installed = {},
  tarballs = ['udixio-core-1.0.0.tgz', 'udixio-theme-2.0.0.tgz'],
} = {}) {
  const root = await mkdtemp(join(tmpdir(), 'design-agent-verify-'));
  await mkdir(join(root, 'tarballs'), { recursive: true });
  for (const name of tarballs)
    await writeFile(join(root, 'tarballs', name), '');
  await mkdir(join(root, 'shared'), { recursive: true });
  const packages = lock ?? {
    '': { name: 'shared' },
    'node_modules/@udixio/core': {
      version: '1.0.0',
      resolved: 'file:../tarballs/udixio-core-1.0.0.tgz',
    },
    'node_modules/@udixio/theme': {
      version: '2.0.0',
      resolved: 'file:../tarballs/udixio-theme-2.0.0.tgz',
    },
  };
  await writeFile(
    join(root, 'shared', 'package-lock.json'),
    JSON.stringify({ lockfileVersion: 3, packages }),
  );
  for (const [name, version] of Object.entries(installed)) {
    await mkdir(join(root, 'shared', 'node_modules', name), {
      recursive: true,
    });
    await writeFile(
      join(root, 'shared', 'node_modules', name, 'package.json'),
      JSON.stringify({ name, version }),
    );
  }
  return join(root, 'shared');
}

const INSTALLED = { '@udixio/core': '1.0.0', '@udixio/theme': '2.0.0' };

test('an install whose @udixio/* packages all come from the local tarballs has no problem', async (t) => {
  const shared = await fixture({ installed: INSTALLED });
  t.after(() => rm(join(shared, '..'), { recursive: true, force: true }));

  assert.deepEqual(await findInstallProblems(shared, EXPECTED), []);
});

test('a @udixio/* package resolved from the registry is reported', async (t) => {
  const lock = {
    '': { name: 'shared' },
    'node_modules/@udixio/core': {
      version: '1.0.0',
      resolved: 'https://registry.npmjs.org/@udixio/core/-/core-1.0.0.tgz',
    },
    'node_modules/@udixio/theme': {
      version: '2.0.0',
      resolved: 'file:../tarballs/udixio-theme-2.0.0.tgz',
    },
  };
  const shared = await fixture({ lock, installed: INSTALLED });
  t.after(() => rm(join(shared, '..'), { recursive: true, force: true }));

  const problems = await findInstallProblems(shared, EXPECTED);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /@udixio\/core .*not from a local tarball/);
});

test('a nested @udixio/* package resolved from the registry is reported', async (t) => {
  const lock = {
    '': { name: 'shared' },
    'node_modules/@udixio/core': {
      version: '1.0.0',
      resolved: 'file:../tarballs/udixio-core-1.0.0.tgz',
    },
    'node_modules/@udixio/theme': {
      version: '2.0.0',
      resolved: 'file:../tarballs/udixio-theme-2.0.0.tgz',
    },
    'node_modules/tailwind/node_modules/@udixio/core': {
      version: '0.9.0',
      resolved: 'https://registry.npmjs.org/@udixio/core/-/core-0.9.0.tgz',
    },
  };
  const shared = await fixture({ lock, installed: INSTALLED });
  t.after(() => rm(join(shared, '..'), { recursive: true, force: true }));

  const problems = await findInstallProblems(shared, EXPECTED);
  assert.ok(
    problems.some((problem) =>
      /tailwind\/node_modules\/@udixio\/core/.test(problem),
    ),
  );
});

test('a tarball the lock points to that does not exist is reported', async (t) => {
  const shared = await fixture({
    installed: INSTALLED,
    tarballs: ['udixio-core-1.0.0.tgz'],
  });
  t.after(() => rm(join(shared, '..'), { recursive: true, force: true }));

  const problems = await findInstallProblems(shared, EXPECTED);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /@udixio\/theme .*missing tarball/);
});

test('an installed version that differs from the lock is reported', async (t) => {
  const shared = await fixture({
    installed: { '@udixio/core': '1.0.0', '@udixio/theme': '9.9.9' },
  });
  t.after(() => rm(join(shared, '..'), { recursive: true, force: true }));

  const problems = await findInstallProblems(shared, EXPECTED);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /@udixio\/theme is installed as 9\.9\.9/);
});

test('an expected package missing from the lock is reported', async (t) => {
  const lock = {
    '': { name: 'shared' },
    'node_modules/@udixio/core': {
      version: '1.0.0',
      resolved: 'file:../tarballs/udixio-core-1.0.0.tgz',
    },
  };
  const shared = await fixture({
    lock,
    installed: { '@udixio/core': '1.0.0' },
  });
  t.after(() => rm(join(shared, '..'), { recursive: true, force: true }));

  const problems = await findInstallProblems(shared, EXPECTED);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /@udixio\/theme is not in the install/);
});

test('an @udixio/* directory in node_modules that the lock does not know is reported', async (t) => {
  const shared = await fixture({
    installed: { ...INSTALLED, '@udixio/extra': '1.0.0' },
  });
  t.after(() => rm(join(shared, '..'), { recursive: true, force: true }));

  const problems = await findInstallProblems(shared, EXPECTED);
  assert.equal(problems.length, 1);
  assert.match(
    problems[0],
    /@udixio\/extra is in node_modules but not in the lock/,
  );
});
