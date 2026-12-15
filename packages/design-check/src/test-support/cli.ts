// The CLI run as a user runs it, from its source: jiti runs the TypeScript, in a process of its own, so that the test can
// watch the process to its end, its exit code and its output.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const packageRoot = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
);
const JITI_CLI = join(
  dirname(createRequire(import.meta.url).resolve('jiti/package.json')),
  'lib',
  'jiti-cli.mjs',
);
const CLI = join(packageRoot, 'src', 'cli.ts');

/** How a run of the CLI ended: its exit code, whether it ended before its limit, its output, and how long it took. */
export interface CliRun {
  /** The exit code; null when the process ended by a signal, or was killed at the limit. */
  readonly code: number | null;
  /** False when the process was still running at the limit: it was killed, and the run is a failure. */
  readonly ended: boolean;
  readonly stdout: string;
  readonly stderr: string;
  readonly ms: number;
}

/** Runs the CLI with args in cwd. A process still running after limitMs is killed, and the run says it did not end. */
export function runCli(
  args: readonly string[],
  { cwd, limitMs }: { readonly cwd: string; readonly limitMs: number },
): Promise<CliRun> {
  return new Promise((done) => {
    const started = Date.now();
    const child = spawn(process.execPath, [JITI_CLI, CLI, ...args], {
      cwd,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    let timedOut = false;
    child.stdout.on('data', (chunk: Buffer) => {
      stdout += chunk.toString();
    });
    child.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString();
    });
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGKILL');
    }, limitMs);
    child.on('close', (code) => {
      clearTimeout(timer);
      done({
        code,
        ended: !timedOut,
        stdout,
        stderr,
        ms: Date.now() - started,
      });
    });
  });
}
