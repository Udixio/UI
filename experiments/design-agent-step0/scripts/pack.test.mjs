import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { publishManifest, selectFiles, stagePackage } from './pack.mjs';

// A package with a files field that mixes plain entries, globs and negations.
async function fixturePackage(files, extra = {}) {
  const root = await mkdtemp(join(tmpdir(), 'design-agent-pack-'));
  const manifest = { name: '@fixture/pkg', version: '1.0.0', files, ...extra };
  const contents = {
    'package.json': JSON.stringify(manifest, null, 2),
    'dist/index.js': 'export {};\n',
    'dist/index.d.ts': 'export {};\n',
    'src/index.ts': 'export {};\n',
    'src/a.spec.ts': 'export {};\n',
    'src/deep/b.ts': 'export {};\n',
    'src/test-utils/helper.ts': 'export {};\n',
    'public/site.css': 'body {}\n',
    'public/notes.txt': 'not shipped\n',
  };
  for (const [path, text] of Object.entries(contents)) {
    await mkdir(join(root, path, '..'), { recursive: true });
    await writeFile(join(root, path), text);
  }
  return root;
}

const MOTION_LIKE_FILES = [
  'dist',
  'src/**/*.ts',
  '!src/**/*.spec.ts',
  '!src/test-utils/**',
  'public/*.css',
];

test('selectFiles expands plain entries, globs and negations the way npm reads them', async (t) => {
  const root = await fixturePackage(MOTION_LIKE_FILES);
  t.after(() => rm(root, { recursive: true, force: true }));

  assert.deepEqual(await selectFiles(root, MOTION_LIKE_FILES), [
    'dist/index.d.ts',
    'dist/index.js',
    'public/site.css',
    'src/deep/b.ts',
    'src/index.ts',
  ]);
});

test('selectFiles throws when an entry matches nothing instead of dropping it', async (t) => {
  const root = await fixturePackage(['dist', 'src/**/*.tsx']);
  t.after(() => rm(root, { recursive: true, force: true }));

  await assert.rejects(
    selectFiles(root, ['dist', 'src/**/*.tsx']),
    /matches nothing: src\/\*\*\/\*\.tsx/,
  );
});

test('stagePackage copies exactly the selected files and the publish manifest', async (t) => {
  const root = await fixturePackage(MOTION_LIKE_FILES, {
    exports: { '.': './src/index.ts' },
    publishConfig: {
      access: 'public',
      provenance: true,
      exports: { '.': './dist/index.js' },
    },
  });
  const target = await mkdtemp(join(tmpdir(), 'design-agent-stage-'));
  t.after(() =>
    Promise.all([
      rm(root, { recursive: true, force: true }),
      rm(target, { recursive: true, force: true }),
    ]),
  );

  await stagePackage(root, target);

  assert.deepEqual(
    JSON.parse(await readFile(join(target, 'package.json'), 'utf8')).exports,
    { '.': './dist/index.js' },
  );
  for (const kept of [
    'dist/index.js',
    'src/index.ts',
    'src/deep/b.ts',
    'public/site.css',
  ]) {
    assert.equal(
      await readFile(join(target, kept), 'utf8'),
      await readFile(join(root, kept), 'utf8'),
    );
  }
  for (const dropped of [
    'src/a.spec.ts',
    'src/test-utils/helper.ts',
    'public/notes.txt',
  ]) {
    await assert.rejects(readFile(join(target, dropped)), { code: 'ENOENT' });
  }
});

test('stagePackage ships npm defaults that exist when a package has no files field', async (t) => {
  const root = await fixturePackage(undefined);
  const target = await mkdtemp(join(tmpdir(), 'design-agent-stage-'));
  t.after(() =>
    Promise.all([
      rm(root, { recursive: true, force: true }),
      rm(target, { recursive: true, force: true }),
    ]),
  );

  await stagePackage(root, target);

  assert.equal(
    await readFile(join(target, 'dist/index.js'), 'utf8'),
    'export {};\n',
  );
  await assert.rejects(readFile(join(target, 'src/index.ts')), {
    code: 'ENOENT',
  });
});

test('stagePackage skips the optional README and LICENSE entries a package does not have', async (t) => {
  const root = await fixturePackage(['dist', 'LICENSE', 'README.md']);
  const target = await mkdtemp(join(tmpdir(), 'design-agent-stage-'));
  t.after(() =>
    Promise.all([
      rm(root, { recursive: true, force: true }),
      rm(target, { recursive: true, force: true }),
    ]),
  );

  await stagePackage(root, target);

  assert.equal(
    await readFile(join(target, 'dist/index.js'), 'utf8'),
    'export {};\n',
  );
  await assert.rejects(readFile(join(target, 'LICENSE')), { code: 'ENOENT' });
});

test('stagePackage fails when a required files entry is missing', async (t) => {
  const root = await fixturePackage(['dist', 'src/missing.ts']);
  const target = await mkdtemp(join(tmpdir(), 'design-agent-stage-'));
  t.after(() =>
    Promise.all([
      rm(root, { recursive: true, force: true }),
      rm(target, { recursive: true, force: true }),
    ]),
  );

  await assert.rejects(
    stagePackage(root, target),
    /matches nothing: src\/missing\.ts/,
  );
});

test('publishManifest applies publishConfig overrides and drops publish options', () => {
  const manifest = publishManifest({
    name: 'x',
    main: './src/index.ts',
    publishConfig: {
      access: 'public',
      provenance: true,
      main: './dist/index.js',
    },
  });

  assert.deepEqual(manifest, { name: 'x', main: './dist/index.js' });
});
