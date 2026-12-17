#!/usr/bin/env node
// The progressive gate of a design agent project: node scripts/check.mjs <projectDir>
// Stages run in order and the gate stops at the first that fails, naming it, so that the cheap checks come first:
//   lint, copycheck, theme check (warnings only), probe desktop light, probe mobile light, probe desktop dark with motion (and the reduced-motion
//   pass), look (every width). Exit 0 only when all pass; otherwise 1, with the failing stage's own output above.
import { spawn } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
export const MOBILE_WIDTH = 390;
export const DESKTOP_WIDTH = 1440;

// The stages: a name, the script of this directory and its arguments after the project directory.
export const STAGES = [
  { name: 'lint', script: 'lint.mjs', args: [] },
  { name: 'copycheck', script: 'copycheck.mjs', args: [] },
  { name: 'theme check', script: 'theme-check.mjs', args: [] },
  {
    name: 'probe desktop light',
    script: 'probe.mjs',
    args: ['--width', String(DESKTOP_WIDTH)],
  },
  {
    name: 'probe mobile light',
    script: 'probe.mjs',
    args: ['--width', String(MOBILE_WIDTH)],
  },
  {
    name: 'probe desktop dark with reduced motion',
    script: 'probe.mjs',
    args: ['--width', String(DESKTOP_WIDTH), '--dark', '--motion'],
  },
  { name: 'look (all widths)', script: 'look.mjs', args: [] },
];

// Runs a script of this directory with the output going to ours; resolves its exit code.
export function runScript(script, args) {
  return new Promise((resolveCode, reject) => {
    const child = spawn(process.execPath, [join(here, script), ...args], {
      stdio: 'inherit',
    });
    child.on('error', reject);
    child.on('exit', (code) => resolveCode(code ?? 1));
  });
}

// Runs the stages on the project. run(script, args) resolves an exit code; log prints a line. Resolves
// { passed, failed } where failed is the name of the stage that stopped the gate, null when all passed.
export async function runGate(
  projectDir,
  { run = runScript, log = console.log, stages = STAGES } = {},
) {
  const project = resolve(projectDir);
  const passed = [];
  for (const [index, stage] of stages.entries()) {
    log(
      '== stage ' +
        (index + 1) +
        '/' +
        stages.length +
        ': ' +
        stage.name +
        ' ==',
    );
    const code = await run(stage.script, [project, ...stage.args]);
    if (code !== 0) {
      log(
        '== check failed at stage ' +
          (index + 1) +
          '/' +
          stages.length +
          ': ' +
          stage.name +
          ' (exit ' +
          code +
          ') ==',
      );
      return { passed, failed: stage.name };
    }
    passed.push(stage.name);
  }
  log('== check passed: ' + passed.length + ' stages ==');
  return { passed, failed: null };
}

async function main() {
  const [projectDir, ...extra] = process.argv.slice(2);
  if (!projectDir || extra.length > 0) {
    console.error('usage: node scripts/check.mjs <projectDir>');
    process.exit(2);
  }
  const { failed } = await runGate(projectDir);
  process.exitCode = failed === null ? 0 : 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
