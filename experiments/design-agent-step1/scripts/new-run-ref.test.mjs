// The reference set's run creation: runs-ref/<reference>/<arm>/<page>, the reference's kit and theme
// config for the arm P only, its head.html in every run, the template's theme for the arm N.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { createRun } from '../../design-agent-step0/scripts/new-run.mjs';
import {
  KIT_ARM,
  REFERENCE_ARMS,
  REFERENCE_PAGES,
  REFERENCES,
  SETS,
  STEP0_ROOT,
  parseSet,
} from './experiment.mjs';
import {
  HEAD_LINE,
  REFERENCE,
  REFERENCE_KIT_FILES,
  makeReferenceRoot,
  referenceRunOptions,
} from './test-root.mjs';

async function filesOf(runDir) {
  const names = await readdir(runDir, { recursive: true, withFileTypes: true });
  return names
    .filter((entry) => entry.isFile())
    .map((entry) => relative(runDir, join(entry.parentPath, entry.name)))
    .filter((name) => !name.startsWith('node_modules'))
    .sort();
}

test('the reference set is stripe, revolut and plausible, arms P and N, pages home and key', () => {
  assert.deepEqual(REFERENCES, ['stripe', 'revolut', 'plausible']);
  assert.deepEqual(REFERENCE_ARMS, ['P', 'N']);
  assert.deepEqual(REFERENCE_PAGES, ['home', 'key']);
  assert.equal(KIT_ARM, 'P');
});

test('a run is runs-ref/<reference>/<arm>/<page> under the step 1 root', async (t) => {
  const root = await makeReferenceRoot(t);
  for (const arm of REFERENCE_ARMS)
    assert.equal(
      createRun({
        brand: REFERENCE,
        variant: arm,
        screen: 'home',
        ...referenceRunOptions(root),
      }),
      join(root, 'runs-ref', REFERENCE, arm, 'home'),
    );
});

test('arm P gets the kit and its theme config, arm N only the template; both get head.html', async (t) => {
  const root = await makeReferenceRoot(t);
  const runs = {};
  for (const arm of REFERENCE_ARMS)
    runs[arm] = createRun({
      brand: REFERENCE,
      variant: arm,
      screen: 'key',
      ...referenceRunOptions(root),
    });
  const base = await filesOf(runs.N);
  assert.ok(base.includes('theme.config.ts'), 'the template has a theme');
  assert.deepEqual(
    await filesOf(runs.P),
    [...new Set([...base, ...REFERENCE_KIT_FILES])].sort(),
  );
  assert.equal(
    await readFile(join(runs.P, 'theme.config.ts'), 'utf8'),
    'kit: theme.config.ts\n',
  );
  assert.equal(
    await readFile(join(runs.N, 'theme.config.ts'), 'utf8'),
    await readFile(join(STEP0_ROOT, 'template', 'theme.config.ts'), 'utf8'),
  );
  for (const arm of REFERENCE_ARMS)
    assert.ok(
      (await readFile(join(runs[arm], 'index.html'), 'utf8')).includes(
        HEAD_LINE,
      ),
      `head.html in arm ${arm}`,
    );
});

test('an unknown reference is refused and an existing run is not overwritten', async (t) => {
  const root = await makeReferenceRoot(t);
  const options = referenceRunOptions(root);
  assert.throws(
    () =>
      createRun({ brand: 'nope', variant: 'P', screen: 'home', ...options }),
    /no brand "nope"/,
  );
  createRun({ brand: REFERENCE, variant: 'N', screen: 'home', ...options });
  assert.throws(
    () =>
      createRun({ brand: REFERENCE, variant: 'N', screen: 'home', ...options }),
    /run already exists/,
  );
});

test('--set ref picks the reference set, and brands is the default', () => {
  assert.deepEqual(parseSet(['a', 'b']), { set: 'brands', args: ['a', 'b'] });
  assert.deepEqual(parseSet(['--set', 'ref', 'a', 'b']), {
    set: 'ref',
    args: ['a', 'b'],
  });
  assert.deepEqual(parseSet(['a', '--set', 'ref', 'b']), {
    set: 'ref',
    args: ['a', 'b'],
  });
  assert.throws(() => parseSet(['--set', 'nope']), /unknown set "nope"/);
  assert.throws(() => parseSet(['--set']), /unknown set ""/);
  assert.equal(SETS.ref.collect.runsDir, 'runs-ref');
});
