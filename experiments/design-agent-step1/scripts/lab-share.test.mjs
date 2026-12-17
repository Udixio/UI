// The files shared with the user simulator: the folders of --share read from a temporary project, and which of them are
// new or changed from one simulator turn to the next.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  checkShareDir,
  createSharedFilesFeed,
  readSharedFiles,
} from './lab-share.mjs';
import { UsageError } from './lab-errors.mjs';

async function project(t) {
  const root = await mkdtemp(join(tmpdir(), 'lab-share-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, 'design', 'content', 'nested'), { recursive: true });
  await writeFile(join(root, 'design', 'content', 'brief.md'), 'Brief.');
  await writeFile(join(root, 'design', 'content', 'nested', 'copy.md'), 'Copy.');
  await writeFile(join(root, 'DESIGN.md'), 'Not shared.');
  return root;
}

test('a --share value is a folder of the project: an absolute path or a .. segment is refused, naming the value', () => {
  assert.equal(checkShareDir('design/content'), 'design/content');
  assert.equal(checkShareDir('./design'), './design');
  for (const value of ['/etc', '\\temp', '../secrets', 'design/../../x', '..'])
    assert.throws(
      () => checkShareDir(value),
      (error) => error instanceof UsageError && error.message.includes(value),
      value,
    );
  assert.throws(() => checkShareDir(''), UsageError);
});

test('a missing folder is not an error: it has no file', async (t) => {
  const root = await project(t);
  assert.deepEqual(await readSharedFiles(root, ['design/missing']), []);
  assert.deepEqual(await readSharedFiles(root, []), []);
});

test('the files under a folder are read recursively, with their paths relative to the project, sorted, each once', async (t) => {
  const root = await project(t);
  const files = await readSharedFiles(root, ['design', 'design/content']);
  assert.deepEqual(
    files.map((file) => file.path),
    [
      'design/content/brief.md',
      'design/content/nested/copy.md',
    ],
  );
  assert.equal(files[0].text, 'Brief.');
  assert.match(files[0].digest, /^[0-9a-f]{64}$/);
});

test('the first simulator turn gives every file, the next gives only the new and the changed ones, and an unchanged file is not repeated', async (t) => {
  const root = await project(t);
  const next = createSharedFilesFeed({ projectDir: root, dirs: ['design/content'] });
  const first = await next();
  assert.deepEqual(
    first.map((file) => file.path),
    ['design/content/brief.md', 'design/content/nested/copy.md'],
  );
  assert.deepEqual(Object.keys(first[0]).sort(), ['path', 'text']);
  assert.deepEqual(await next(), [], 'nothing changed since the last turn');
  await writeFile(join(root, 'design', 'content', 'brief.md'), 'Brief, revised.');
  await writeFile(join(root, 'design', 'content', 'added.md'), 'Added.');
  assert.deepEqual(await next(), [
    { path: 'design/content/added.md', text: 'Added.' },
    { path: 'design/content/brief.md', text: 'Brief, revised.' },
  ]);
  assert.deepEqual(await next(), [], 'the changed and new files were shown once');
});

test('a feed keeps no memory across conversations: a new feed gives every file again', async (t) => {
  const root = await project(t);
  const dirs = ['design/content'];
  await createSharedFilesFeed({ projectDir: root, dirs })();
  const again = await createSharedFilesFeed({ projectDir: root, dirs })();
  assert.equal(again.length, 2);
});
