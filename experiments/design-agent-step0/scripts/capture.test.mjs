// Captures of a run against a real dev server and browser. Each test builds its own run in a
// temporary root from the committed template and template brand, so nothing under runs/ is needed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { cpSync } from 'node:fs';
import {
  access,
  appendFile,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { captureFailures, captureRun } from './capture.mjs';
import { createRun, EXPERIMENT_ROOT } from './new-run.mjs';

const execFileAsync = promisify(execFile);
const CLI = join(EXPERIMENT_ROOT, 'scripts', 'capture.mjs');
const TIMEOUT_MS = 300000;
const SHOTS = [
  'desktop-light.png',
  'desktop-dark.png',
  'mobile-light.png',
  'mobile-dark.png',
  'desktop-light-reduced.png',
  'mobile-light-reduced.png',
];
const CONSOLE_MESSAGE = 'capture test: console error';

// A run of the template brand in a temporary experiment root. consoleError logs one error when the
// app loads; mobileDarkSurface overrides the dark surface on phone widths only.
async function makeRun(
  t,
  { consoleError = false, mobileDarkSurface = null } = {},
) {
  const root = await mkdtemp(join(tmpdir(), 'design-agent-capture-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  cpSync(join(EXPERIMENT_ROOT, 'template'), join(root, 'template'), {
    recursive: true,
  });
  cpSync(join(EXPERIMENT_ROOT, 'brands'), join(root, 'brands'), {
    recursive: true,
  });
  await mkdir(join(root, 'shared'));
  await symlink(
    join(EXPERIMENT_ROOT, 'shared', 'node_modules'),
    join(root, 'shared', 'node_modules'),
    'dir',
  );
  const runDir = createRun({
    brand: 'template',
    variant: 'v1',
    screen: 'smoke',
    root,
  });
  if (consoleError) {
    const app = await readFile(join(runDir, 'src', 'App.tsx'), 'utf8');
    await writeFile(
      join(runDir, 'src', 'App.tsx'),
      `console.error('${CONSOLE_MESSAGE}');\n${app}`,
    );
  }
  if (mobileDarkSurface !== null)
    await appendFile(
      join(runDir, 'src', 'index.css'),
      `\n@media (max-width: 600px) {\n  html.dark {\n    --color-surface: ${mobileDarkSurface};\n  }\n}\n`,
    );
  return runDir;
}

async function outDirFor(t) {
  const outDir = await mkdtemp(join(tmpdir(), 'design-agent-shots-'));
  t.after(() => rm(outDir, { recursive: true, force: true }));
  return outDir;
}

// The CLI's exit status and stderr; a run that exits 0 resolves with code 0.
async function runCli(runDir, outDir) {
  try {
    await execFileAsync(process.execPath, [CLI, runDir, outDir]);
    return { code: 0, stderr: '' };
  } catch (error) {
    return { code: error.code, stderr: error.stderr };
  }
}

test(
  'captureRun of a healthy run writes six captures and reports no failures',
  { timeout: TIMEOUT_MS },
  async (t) => {
    const runDir = await makeRun(t);
    const outDir = await outDirFor(t);

    const report = await captureRun(runDir, outDir);

    assert.deepEqual([...report.shots].sort(), [...SHOTS].sort());
    for (const shot of SHOTS) await access(join(outDir, shot));
    assert.notEqual(report.surfaceLight, '');
    assert.notEqual(report.surfaceLight, report.surfaceDark);
    assert.equal(report.blank, false);
    assert.deepEqual(report.consoleErrors, []);
    assert.deepEqual(report.failures, []);
    assert.equal(typeof report.overflowX.desktop, 'boolean');
    assert.equal(typeof report.overflowX.mobile, 'boolean');
  },
);

test(
  'captureRun reports a mobile-only dark surface and a console error as failures',
  { timeout: TIMEOUT_MS },
  async (t) => {
    // The light surface is read from a plain run, so the override matches it exactly.
    const plain = await captureRun(await makeRun(t), await outDirFor(t));
    const broken = await makeRun(t, {
      consoleError: true,
      mobileDarkSurface: plain.surfaceLight,
    });

    const report = await captureRun(broken, await outDirFor(t));

    assert.ok(
      report.failures.includes(
        `surface: mobile light and dark surfaces are both "${plain.surfaceLight}"`,
      ),
    );
    assert.equal(
      report.failures.some((failure) => failure.startsWith('surface: desktop')),
      false,
    );
    assert.ok(
      report.failures.some((failure) =>
        failure.startsWith(`console error: desktop-light: ${CONSOLE_MESSAGE}`),
      ),
    );
  },
);

test(
  'the CLI writes capture.json and exits 0 for a healthy run',
  { timeout: TIMEOUT_MS },
  async (t) => {
    const runDir = await makeRun(t);
    const outDir = await outDirFor(t);

    const result = await runCli(runDir, outDir);

    assert.equal(result.code, 0, result.stderr);
    const report = JSON.parse(
      await readFile(join(outDir, 'capture.json'), 'utf8'),
    );
    assert.deepEqual(report.failures, []);
  },
);

test(
  'the CLI writes capture.json and exits 1 with one line per failure',
  { timeout: TIMEOUT_MS },
  async (t) => {
    const plain = await captureRun(await makeRun(t), await outDirFor(t));
    const broken = await makeRun(t, {
      consoleError: true,
      mobileDarkSurface: plain.surfaceLight,
    });
    const outDir = await outDirFor(t);

    const result = await runCli(broken, outDir);

    assert.equal(result.code, 1);
    const report = JSON.parse(
      await readFile(join(outDir, 'capture.json'), 'utf8'),
    );
    assert.ok(report.failures.length > 0);
    const lines = result.stderr
      .split('\n')
      .filter((line) => line.startsWith('capture failed: '));
    assert.deepEqual(
      lines,
      report.failures.map((failure) => `capture failed: ${failure}`),
    );
  },
);

test('captureFailures names each blank page, console error and matching surface', () => {
  const measured = {
    'desktop-light': { surface: '#fff', blank: false },
    'desktop-dark': { surface: '#000', blank: false },
    'mobile-light': { surface: '#fff', blank: true },
    'mobile-dark': { surface: '#fff', blank: false },
  };

  assert.deepEqual(captureFailures(measured, ['desktop-light: boom']), [
    'blank: mobile-light has no visible text',
    'console error: desktop-light: boom',
    'surface: mobile light and dark surfaces are both "#fff"',
  ]);
});

test('captureFailures reports nothing for distinct surfaces, text and no errors', () => {
  const measured = {
    'desktop-light': { surface: '#fff', blank: false },
    'desktop-dark': { surface: '#000', blank: false },
    'mobile-light': { surface: '#fff', blank: false },
    'mobile-dark': { surface: '#000', blank: false },
  };

  assert.deepEqual(captureFailures(measured, []), []);
});
