// The verb `disappear` is out of the docs (spec §3.7, §7.4 D2): no source that teaches it names it. The generated API data
// keeps it, as a fact of the type, and is the only file allowed to name it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const repo = new URL('../../../', import.meta.url).pathname;
const scanned = ['apps/doc/src', 'packages/motion/README.md'];
const VERB = /\bdisappear\b/;
const ALLOWED = new Set([
  // Generated from the exports: a fact of the type.
  'apps/doc/src/data/motion-api.json',
]);

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });

const files = scanned.flatMap((entry) => {
  const path = join(repo, entry);
  return statSync(path).isDirectory() ? walk(path) : [path];
});

test('no source that teaches the verb disappear outside the allow-list', () => {
  const offenders = [];
  for (const path of files) {
    const rel = relative(repo, path).split('\\').join('/');
    if (ALLOWED.has(rel)) continue;
    readFileSync(path, 'utf8')
      .split('\n')
      .forEach((line, index) => {
        if (VERB.test(line)) offenders.push(`${rel}:${index + 1}`);
      });
  }
  assert.deepEqual(offenders, []);
});
