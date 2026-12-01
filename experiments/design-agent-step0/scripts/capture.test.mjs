// Captures of a run, against the smoke run of the template brand (a real dev server and browser).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { access, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { captureRun } from './capture.mjs';
import { EXPERIMENT_ROOT } from './new-run.mjs';

const SMOKE_RUN = join(EXPERIMENT_ROOT, 'runs', 'template', 'v1', 'smoke');
const SHOTS = [
  'desktop-light.png',
  'desktop-dark.png',
  'mobile-light.png',
  'mobile-dark.png',
  'desktop-light-reduced.png',
  'mobile-light-reduced.png',
];

test(
  'captureRun writes the six captures of a run and reports a light/dark difference',
  { timeout: 300000 },
  async (t) => {
    const outDir = await mkdtemp(join(tmpdir(), 'design-agent-capture-'));
    t.after(() => rm(outDir, { recursive: true, force: true }));

    const report = await captureRun(SMOKE_RUN, outDir);

    assert.deepEqual([...report.shots].sort(), [...SHOTS].sort());
    for (const shot of SHOTS) await access(join(outDir, shot));
    assert.notEqual(report.surfaceLight, '');
    assert.notEqual(report.surfaceLight, report.surfaceDark);
    assert.equal(report.blank, false);
    assert.deepEqual(report.consoleErrors, []);
    assert.equal(typeof report.overflowX.desktop, 'boolean');
    assert.equal(typeof report.overflowX.mobile, 'boolean');
  },
);
