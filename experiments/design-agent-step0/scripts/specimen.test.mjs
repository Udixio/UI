// The specimen CLI on the template brand: a real build and a real capture of the specimen page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { access, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { EXPERIMENT_ROOT } from './new-run.mjs';

const execFileAsync = promisify(execFile);
const CLI = join(EXPERIMENT_ROOT, 'scripts', 'specimen.mjs');
const TIMEOUT_MS = 600000;
const SHOTS = [
  'desktop-light.png',
  'desktop-dark.png',
  'mobile-light.png',
  'mobile-dark.png',
  'desktop-light-reduced.png',
  'mobile-light-reduced.png',
];

test(
  'the specimen CLI builds and captures the template brand with no failures',
  { timeout: TIMEOUT_MS },
  async () => {
    // A failing build or capture makes the CLI exit 1, which rejects here with its stderr.
    await execFileAsync(process.execPath, [CLI, 'template'], {
      timeout: TIMEOUT_MS,
    });

    const outDir = join(EXPERIMENT_ROOT, 'shots', 'template', 'v1', 'specimen');
    for (const shot of SHOTS) await access(join(outDir, shot));
    const report = JSON.parse(
      await readFile(join(outDir, 'capture.json'), 'utf8'),
    );
    assert.deepEqual(report.failures, []);
  },
);
