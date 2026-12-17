// Run discovery of step 1: the arms A, B and C replace v1 to v4.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { listScreenRuns } from '../../design-agent-step0/scripts/collect.mjs';
import { ARMS, BRANDS, COLLECT_OPTIONS, SETS } from './experiment.mjs';
import { makeRoot } from './test-root.mjs';

test('collect reads the brindille and halde runs of the arms A, B and C only', async (t) => {
  assert.deepEqual(COLLECT_OPTIONS.brands, BRANDS);
  assert.deepEqual(COLLECT_OPTIONS.variants, ARMS);
  const root = await makeRoot(t);
  for (const path of [
    'brindille/A/landing',
    'brindille/B/dashboard',
    'halde/C/landing',
    'halde/C/specimen',
    'halde/v1/landing',
    'other/A/landing',
  ])
    await mkdir(join(root, 'runs', path), { recursive: true });
  const runs = await listScreenRuns(root, COLLECT_OPTIONS);
  assert.deepEqual(
    runs.map((run) => run.key),
    ['brindille/A/landing', 'brindille/B/dashboard', 'halde/C/landing'],
  );
});

test('collect of the reference set reads runs-ref/ only, arms P and N', async (t) => {
  const root = await makeRoot(t);
  for (const path of [
    'runs-ref/stripe/P/home',
    'runs-ref/stripe/N/key',
    'runs-ref/plausible/P/key',
    'runs-ref/stripe/A/home',
    'runs-ref/other/P/home',
    'runs/stripe/P/home',
  ])
    await mkdir(join(root, path), { recursive: true });
  const runs = await listScreenRuns(root, SETS.ref.collect);
  assert.deepEqual(
    runs.map((run) => run.key),
    ['stripe/P/home', 'stripe/N/key', 'plausible/P/key'],
  );
  assert.equal(runs[0].runDir, join(root, 'runs-ref', 'stripe', 'P', 'home'));
});
