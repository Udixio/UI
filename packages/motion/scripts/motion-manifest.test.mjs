// The committed motion-manifest.json is what the generator writes from the sources (spec §5.5; plan decision D14). The Nx test target
// runs the same check, but no gate ran it as one: this file is part of `node --test scripts/*.test.mjs`.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const generator = fileURLToPath(
  new URL('generate-motion-manifest.mjs', import.meta.url),
);
const committed = JSON.parse(
  readFileSync(new URL('../motion-manifest.json', import.meta.url), 'utf8'),
);

test('the committed motion-manifest.json is what the generator writes from the sources', () => {
  const check = spawnSync(process.execPath, [generator, '--check'], {
    encoding: 'utf8',
  });
  if (check.status === 0) return;
  // Stale: name the top-level keys that differ, so that the failure says where to look.
  const fresh = JSON.parse(
    spawnSync(process.execPath, [generator, '--stdout'], { encoding: 'utf8' })
      .stdout,
  );
  const keys = [
    ...new Set([...Object.keys(fresh), ...Object.keys(committed)]),
  ].sort();
  const differing = keys.filter(
    (key) => JSON.stringify(fresh[key]) !== JSON.stringify(committed[key]),
  );
  assert.fail(
    `motion-manifest.json is stale; keys that differ: ${differing.join(', ') || '(none: order or format)'}. Run node scripts/generate-motion-manifest.mjs\n${check.stderr}`,
  );
});

test('the committed manifest is version 2 and has no verb', () => {
  assert.equal(committed.version, 2);
  assert.equal(Object.hasOwn(committed, 'verbs'), false);
  assert.equal(Object.hasOwn(committed, 'defaults'), false);
});
