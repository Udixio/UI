// Step 1's run creation: runs/<brand>/<arm>/<screen>, the brand's kit files for arms B and C and none
// for arm A, the template and the shared install taken from step 0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lstatSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { createRun } from '../../design-agent-step0/scripts/new-run.mjs';
import { ARMS, RUN_OPTIONS, STEP0_ROOT } from './experiment.mjs';
import { BRAND, KIT_FILES, makeRoot, runOptions } from './test-root.mjs';

// The files of a run, relative to it, without node_modules.
async function filesOf(runDir) {
  const names = await readdir(runDir, { recursive: true, withFileTypes: true });
  return names
    .filter((entry) => entry.isFile())
    .map((entry) => relative(runDir, join(entry.parentPath, entry.name)))
    .filter((name) => !name.startsWith('node_modules'))
    .sort();
}

test('the arms are A, B and C', () => {
  assert.deepEqual(ARMS, ['A', 'B', 'C']);
});

test('a run is runs/<brand>/<arm>/<screen> under the step 1 root', async (t) => {
  const root = await makeRoot(t);
  for (const arm of ARMS) {
    const runDir = createRun({
      brand: BRAND,
      variant: arm,
      screen: 'landing',
      ...runOptions(root),
    });
    assert.equal(runDir, join(root, 'runs', BRAND, arm, 'landing'));
  }
});

test('arms B and C get their kit files and arm A gets none', async (t) => {
  const root = await makeRoot(t);
  const runs = {};
  for (const arm of ARMS)
    runs[arm] = createRun({
      brand: BRAND,
      variant: arm,
      screen: 'landing',
      ...runOptions(root),
    });
  const base = await filesOf(runs.A);
  assert.ok(base.includes('theme.config.ts'));
  assert.ok(base.includes('package.json'));
  for (const arm of ARMS) {
    assert.deepEqual(
      await filesOf(runs[arm]),
      [...base, ...KIT_FILES[arm]].sort(),
      `files of arm ${arm}`,
    );
  }
  assert.equal(
    await readFile(join(runs.B, 'DESIGN.md'), 'utf8'),
    'kit B: DESIGN.md\n',
  );
  assert.equal(
    await readFile(join(runs.C, 'DESIGN.md'), 'utf8'),
    'kit C: DESIGN.md\n',
  );
});

test("the template and the shared install are step 0's, by path", async (t) => {
  const root = await makeRoot(t);
  assert.equal(RUN_OPTIONS.templateDir, join(STEP0_ROOT, 'template'));
  const runDir = createRun({
    brand: BRAND,
    variant: 'A',
    screen: 'landing',
    ...runOptions(root),
  });
  const modules = join(runDir, 'node_modules');
  assert.ok(lstatSync(modules).isSymbolicLink());
  assert.ok(lstatSync(join(modules, 'vite', 'package.json')).isFile());
});

test('an arm with no kit directory is refused', async (t) => {
  const root = await makeRoot(t);
  assert.throws(
    () =>
      createRun({
        brand: BRAND,
        variant: 'D',
        screen: 'landing',
        ...runOptions(root),
      }),
    /no kit directory for variant "D"/,
  );
});
