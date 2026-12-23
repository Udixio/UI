// Installs the Chromium that the checks use when no Chrome, Chromium or Edge is on the machine:
// udixio-design install-browser [--force]. When a browser is already there, it is named and nothing is downloaded. Without
// one, or with --force, Playwright's installer runs: it downloads a Chromium (about 150 MB) into Playwright's cache.
// Nothing else in the tool downloads: the user runs this on purpose.
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
import { BOOLEAN, parseFlags, type FlagSet } from './args';
import {
  BROWSER_ENV,
  findBrowser,
  installBrowserArguments,
  type BrowserChoice,
} from './browser';
import type { Command } from './dispatch';
import { EXIT_INFRASTRUCTURE, EXIT_OK, type ExitCode } from './exit-codes';
import { consoleIo, type CommandIo } from './io';

export const USAGE = 'usage: udixio-design install-browser [--force]';

const FLAGS: FlagSet = { '--force': BOOLEAN };

// Where the browser that is already there comes from, as the line that names it says.
const SOURCE_LABELS: Readonly<Record<BrowserChoice['source'], string>> = {
  env: 'named by ' + BROWSER_ENV,
  system: 'found on this machine',
  playwright: "Playwright's own Chromium",
};

// The line that names the browser already there, and says what to do to download one anyway.
function alreadyThere(choice: BrowserChoice): string {
  const path = choice.executablePath ?? chromium.executablePath();
  return (
    'a browser is already there (' +
    SOURCE_LABELS[choice.source] +
    '): ' +
    path +
    ". Nothing was downloaded; run with --force to download Playwright's Chromium anyway."
  );
}

/**
 * Names the browser the checks already have and resolves 0, or, without one or with --force, runs Playwright's installer
 * with its output going to the terminal. Resolves the exit code as ours.
 */
export async function runInstallBrowser(
  argv: readonly string[],
  io: CommandIo = consoleIo,
): Promise<ExitCode> {
  const args = parseFlags(argv, FLAGS, USAGE);
  const force = args.has('--force');
  const found = force ? null : await findBrowser();
  if (found !== null) {
    io.stdout(alreadyThere(found));
    return EXIT_OK;
  }
  const code = await new Promise<number | null>((resolveCode, reject) => {
    const child = spawn(process.execPath, installBrowserArguments({ force }), {
      stdio: 'inherit',
    });
    child.on('error', reject);
    child.on('exit', resolveCode);
  });
  return code === 0 ? EXIT_OK : EXIT_INFRASTRUCTURE;
}

export const installBrowserCommand: Command = {
  summary:
    'downloads a Chromium for the checks, unless a browser is already there (--force downloads one anyway)',
  run: (args) => runInstallBrowser(args),
};
