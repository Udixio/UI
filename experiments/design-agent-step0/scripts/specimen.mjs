// The specimen page of one brand: a page showing its type roles, colour roles, buttons, a card and a
// text field, built and captured as run v1/specimen before any screen run. Run:
// node scripts/specimen.mjs <brand>. It writes shots/<brand>/v1/specimen/ (six captures and
// capture.json), prints the shot paths, and exits 1 when the build fails or the capture reports a
// failure.
import { execFile } from 'node:child_process';
import { copyFileSync, rmSync, writeFileSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { captureRun } from './capture.mjs';
import { createRun, EXPERIMENT_ROOT, runPath } from './new-run.mjs';

const execFileAsync = promisify(execFile);
const SPECIMEN_VARIANT = 'v1';
const SPECIMEN_SCREEN = 'specimen';
const SPECIMEN_SOURCE = join(EXPERIMENT_ROOT, 'specimen', 'App.tsx');
// The brand id reaches the page through this module, written into the run's src/.
const BRAND_MODULE = 'brand.ts';

// Fails with the build's own output, so a broken page never reaches the capture.
async function viteBuild(runDir) {
  try {
    await execFileAsync(
      process.execPath,
      [join(runDir, 'node_modules', 'vite', 'bin', 'vite.js'), 'build'],
      { cwd: runDir },
    );
  } catch (error) {
    throw new Error(
      `vite build failed in ${runDir}:\n${error.stdout ?? ''}${error.stderr ?? ''}`,
    );
  }
}

async function main() {
  const [brand] = process.argv.slice(2);
  if (!brand) {
    console.error('usage: node scripts/specimen.mjs <brand>');
    process.exit(2);
  }
  // runPath validates the brand before anything under runs/ or shots/ is removed.
  const runDir = runPath({
    brand,
    variant: SPECIMEN_VARIANT,
    screen: SPECIMEN_SCREEN,
  });
  const outDir = join(
    EXPERIMENT_ROOT,
    'shots',
    brand,
    SPECIMEN_VARIANT,
    SPECIMEN_SCREEN,
  );
  rmSync(runDir, { recursive: true, force: true });
  rmSync(outDir, { recursive: true, force: true });

  createRun({ brand, variant: SPECIMEN_VARIANT, screen: SPECIMEN_SCREEN });
  copyFileSync(SPECIMEN_SOURCE, join(runDir, 'src', 'App.tsx'));
  writeFileSync(
    join(runDir, 'src', BRAND_MODULE),
    `export const BRAND = '${brand}';\n`,
  );
  await viteBuild(runDir);

  const report = await captureRun(runDir, outDir);
  // The report is written before the exit status, so a failing specimen keeps its evidence.
  await writeFile(
    join(outDir, 'capture.json'),
    `${JSON.stringify(report, null, 2)}\n`,
  );
  for (const shot of report.shots) console.log(join(outDir, shot));
  for (const failure of report.failures)
    console.error(`capture failed: ${failure}`);
  process.exitCode = report.failures.length === 0 ? 0 : 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
