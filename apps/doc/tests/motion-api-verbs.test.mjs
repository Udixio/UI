// The verb row of the API reference lists the verbs a motion takes, as the manifest names them, with the refused verbs left out
// (refusedVerbs in packages/motion/src/manifest-contract.ts). It reads the built page, so run it after the site build.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const built = new URL('../dist/client/motion/api.md', import.meta.url);

test('the verb row of the API reference lists the six verbs a motion takes, and no refused verb', () => {
  const markdown = readFileSync(built, 'utf8');
  const row = markdown
    .split('\n')
    .find(
      (line) =>
        line.startsWith('- **verbrequired**') && line.includes('values `'),
    );
  assert.ok(row !== undefined, 'the API reference has no verb row');
  const values = /values `([^`]*)`/.exec(row)?.[1];
  assert.ok(values !== undefined, 'the verb row lists no values');
  assert.doesNotMatch(values, /disappear/, 'the verb row lists a refused verb');
  assert.deepEqual(values.split(' · '), [
    'appear',
    'emphasize',
    'reveal',
    'scrub',
    'loop',
    'layout',
  ]);
});
