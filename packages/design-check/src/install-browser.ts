// Installs the Chromium that the checks use when no Chrome, Chromium or Edge is on the machine:
// udixio-design install-browser. It runs Playwright's installer, which downloads a Chromium (about 150 MB) into
// Playwright's cache. Nothing else in the tool downloads: the user runs this on purpose.
import { spawn } from 'node:child_process';
import { parseFlags } from './args';
import { installBrowserArguments } from './browser';
import type { Command } from './dispatch';
import { EXIT_INFRASTRUCTURE, EXIT_OK, type ExitCode } from './exit-codes';

export const USAGE = 'usage: udixio-design install-browser';

/** Runs the installer with its output going to the terminal; resolves its exit code as ours. */
export async function runInstallBrowser(
  argv: readonly string[],
): Promise<ExitCode> {
  parseFlags(argv, {}, USAGE);
  const code = await new Promise<number | null>((resolveCode, reject) => {
    const child = spawn(process.execPath, installBrowserArguments(), {
      stdio: 'inherit',
    });
    child.on('error', reject);
    child.on('exit', resolveCode);
  });
  return code === 0 ? EXIT_OK : EXIT_INFRASTRUCTURE;
}

export const installBrowserCommand: Command = {
  summary:
    'downloads a Chromium for the checks (only when no browser is installed)',
  run: (args) => runInstallBrowser(args),
};
