// The CLI as a user runs it, from its source (jiti runs the TypeScript): a probe interrupted while the dev server it
// started runs must end that server, so that nothing is left listening on its port.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { freePort } from './serve';
import { makeProject, type TestProject } from './test-support/project';

const here = dirname(fileURLToPath(import.meta.url));
const JITI_CLI = join(
  dirname(createRequire(import.meta.url).resolve('jiti/package.json')),
  'lib',
  'jiti-cli.mjs',
);
const CLI = join(here, 'cli.ts');
const TIMEOUT_MS = 120000;
const WAIT_MS = 60000;

// A server that answers until it is stopped, and ends on its own after a minute, should the test leave it running.
const SERVER_SCRIPT = [
  "const http = require('node:http');",
  'const port = Number(process.argv[process.argv.length - 1]);',
  "http.createServer((_, response) => response.end('served')).listen(port);",
  'setTimeout(() => process.exit(0), 60000).unref();',
].join('\n');

let project: TestProject | null = null;
afterEach(async () => {
  await project?.remove();
  project = null;
});

async function answers(url: string): Promise<boolean> {
  try {
    return (await fetch(url, { signal: AbortSignal.timeout(1000) })).ok;
  } catch {
    return false;
  }
}

async function eventually(condition: () => Promise<boolean>): Promise<void> {
  const deadline = Date.now() + WAIT_MS;
  while (!(await condition())) {
    if (Date.now() > deadline) throw new Error('the condition never held');
    await new Promise((done) => setTimeout(done, 100));
  }
}

describe('the CLI when it is interrupted', () => {
  it(
    'stops the dev server it started, and exits with the code of SIGINT',
    async () => {
      const port = await freePort();
      project = await makeProject({
        'server.js': SERVER_SCRIPT,
        '.udixio/design.json': JSON.stringify({
          command: 'node server.js {port}',
          port,
        }),
      });
      const origin = 'http://localhost:' + port;
      const cli = spawn(
        process.execPath,
        [JITI_CLI, CLI, 'probe', '--width', '1024', '--project', project.dir],
        { cwd: project.dir, stdio: ['ignore', 'pipe', 'pipe'] },
      );
      cli.stdout.resume();
      cli.stderr.resume();
      try {
        await eventually(() => answers(origin));
        const exited = new Promise<{
          code: number | null;
          signal: string | null;
        }>((done) =>
          cli.once('exit', (code, signal) => done({ code, signal })),
        );
        cli.kill('SIGINT');
        const { code, signal } = await exited;
        expect(signal).toBeNull();
        expect(code).toBe(130);
        expect(await answers(origin)).toBe(false);
      } finally {
        if (cli.exitCode === null && cli.signalCode === null)
          cli.kill('SIGKILL');
      }
    },
    TIMEOUT_MS,
  );
});
