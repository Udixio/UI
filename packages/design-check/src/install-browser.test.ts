// The install-browser command: when a browser is already there it names it and downloads nothing, and --force runs Playwright's
// installer anyway. Both tests keep Playwright's cache in a folder of their own, and give an address nothing listens on as
// the download host, so that an installer which runs fails at once instead of downloading or reinstalling the machine's
// Chromium.
import { chmod, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { BROWSER_ENV } from './browser';
import { EXIT_INFRASTRUCTURE, EXIT_OK } from './exit-codes';
import { runInstallBrowser } from './install-browser';
import type { CommandIo } from './io';
import { withEnvironment } from './test-support/browser';
import { makeProject, type TestProject } from './test-support/project';

const TIMEOUT_MS = 120000;

let project: TestProject | null = null;
afterEach(async () => {
  await project?.remove();
  project = null;
});

// A project with an executable file that stands for a browser, and the environment of a run with it.
async function fixture(): Promise<{
  browser: string;
  env: Record<string, string>;
}> {
  project = await makeProject();
  const browser = join(project.dir, 'my-browser');
  await writeFile(browser, '#!/bin/sh\n');
  await chmod(browser, 0o755);
  return {
    browser,
    env: {
      [BROWSER_ENV]: browser,
      PLAYWRIGHT_BROWSERS_PATH: join(project.dir, 'browsers'),
      PLAYWRIGHT_DOWNLOAD_HOST: 'http://127.0.0.1:9',
    },
  };
}

describe('runInstallBrowser', () => {
  it(
    'names the browser that is already there and downloads nothing',
    async () => {
      const { browser, env } = await fixture();
      const lines: string[] = [];
      const io: CommandIo = {
        stdout: (line) => lines.push(line),
        stderr: (line) => lines.push(line),
      };
      const code = await withEnvironment(env, () => runInstallBrowser([], io));
      expect(code).toBe(EXIT_OK);
      expect(lines.join('\n')).toContain(browser);
      expect(lines.join('\n')).toContain('--force');
    },
    TIMEOUT_MS,
  );

  it(
    "runs Playwright's installer with --force even when a browser is there",
    async () => {
      const { env } = await fixture();
      const silent: CommandIo = {
        stdout: () => undefined,
        stderr: () => undefined,
      };
      const code = await withEnvironment(env, () =>
        runInstallBrowser(['--force'], silent),
      );
      expect(code).toBe(EXIT_INFRASTRUCTURE);
    },
    TIMEOUT_MS,
  );
});
