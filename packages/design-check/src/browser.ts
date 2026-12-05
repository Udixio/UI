import { constants, readFileSync } from 'node:fs';
import { access, stat } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { delimiter, dirname, join, posix, win32 } from 'node:path';
import { chromium, type Browser } from 'playwright-core';
import { own } from './shutdown';

/** The environment variable that names the browser to use: the path of a Chromium-based executable. */
export const BROWSER_ENV = 'UDIXIO_DESIGN_BROWSER';

/** The command that installs a Chromium for the checks. Never run by a check: the user is asked first. */
export const INSTALL_COMMAND = 'npx @udixio/design-check install-browser';

// The executables a Linux distribution installs, looked for in each directory of PATH.
const LINUX_NAMES = [
  'google-chrome-stable',
  'google-chrome',
  'chromium',
  'chromium-browser',
  'microsoft-edge-stable',
  'microsoft-edge',
];
// Where a Linux package puts Chrome out of PATH.
const LINUX_FIXED = ['/opt/google/chrome/chrome', '/snap/bin/chromium'];
const MAC_APPLICATIONS = [
  'Google Chrome.app/Contents/MacOS/Google Chrome',
  'Chromium.app/Contents/MacOS/Chromium',
  'Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
];
// The folders of Windows that hold programs, as environment variables, and the executables under each.
const WINDOWS_ROOTS = ['PROGRAMFILES', 'PROGRAMFILES(X86)', 'LOCALAPPDATA'];
const WINDOWS_EXECUTABLES = [
  'Google\\Chrome\\Application\\chrome.exe',
  'Chromium\\Application\\chrome.exe',
  'Microsoft\\Edge\\Application\\msedge.exe',
];

/** Where a browser was found: the variable, a Chromium-based browser of the system, or Playwright's own Chromium. */
export type BrowserSource = 'env' | 'system' | 'playwright';

/** A browser to launch: its executable, or null for the Chromium that Playwright launches by itself. */
export interface BrowserChoice {
  readonly source: BrowserSource;
  readonly executablePath: string | null;
}

/** The platform and environment a search runs against. */
export interface BrowserSearch {
  readonly platform?: NodeJS.Platform;
  readonly env?: Readonly<Record<string, string | undefined>>;
  /** The path of the Chromium Playwright would launch; where it was installed by "install-browser". */
  readonly playwrightPath?: () => string;
}

/** Nothing to launch: the message names the ways to get a browser. */
export class BrowserNotFoundError extends Error {
  constructor() {
    super(
      'no browser found. Install Google Chrome or Chromium, or set ' +
        BROWSER_ENV +
        ' to the path of a Chromium-based browser, or run: ' +
        INSTALL_COMMAND +
        ' (it downloads a Chromium: ask the user first)',
    );
  }
}

/** The executables of the system's Chrome, Chromium and Edge for a platform, most wanted first. */
export function systemBrowserCandidates({
  platform = process.platform,
  env = process.env,
}: BrowserSearch = {}): string[] {
  if (platform === 'win32')
    return WINDOWS_ROOTS.flatMap((name) => {
      const root = env[name];
      return root
        ? WINDOWS_EXECUTABLES.map((executable) => win32.join(root, executable))
        : [];
    });
  if (platform === 'darwin') {
    const home = env.HOME;
    return [
      ...MAC_APPLICATIONS.map((app) => posix.join('/Applications', app)),
      ...(home
        ? MAC_APPLICATIONS.map((app) => posix.join(home, 'Applications', app))
        : []),
    ];
  }
  const directories = (env.PATH ?? '').split(delimiter).filter(Boolean);
  return [
    ...directories.flatMap((directory) =>
      LINUX_NAMES.map((name) => posix.join(directory, name)),
    ),
    ...LINUX_FIXED,
  ];
}

// A browser is a program: a regular file that can be run. A directory has the execute bit too.
async function isExecutable(path: string): Promise<boolean> {
  try {
    if (!(await stat(path)).isFile()) return false;
    await access(path, constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

async function exists(path: string): Promise<boolean> {
  try {
    await access(path, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

/**
 * The browser to launch: the one the variable names, else the first Chrome, Chromium or Edge of the system, else the
 * Chromium that Playwright installed. Nothing is downloaded. Null when there is none.
 */
export async function findBrowser(
  search: BrowserSearch = {},
): Promise<BrowserChoice | null> {
  const {
    env = process.env,
    playwrightPath = () => chromium.executablePath(),
  } = search;
  const named = env[BROWSER_ENV];
  if (named) {
    if (!(await isExecutable(named)))
      throw new Error(
        BROWSER_ENV + ' names ' + named + ', which is not an executable file',
      );
    return { source: 'env', executablePath: named };
  }
  for (const candidate of systemBrowserCandidates(search))
    if (await isExecutable(candidate))
      return { source: 'system', executablePath: candidate };
  if (await exists(playwrightPath()))
    return { source: 'playwright', executablePath: null };
  return null;
}

/**
 * Launches the browser a choice names. Playwright's own interrupt handlers are off: an interrupted command closes the
 * browser before it ends (shutdown.ts), so that nothing is left running.
 */
export async function openBrowser(choice: BrowserChoice): Promise<Browser> {
  const browser = await chromium.launch({
    ...(choice.executablePath === null
      ? {}
      : { executablePath: choice.executablePath }),
    handleSIGINT: false,
    handleSIGTERM: false,
    handleSIGHUP: false,
  });
  const release = own({
    stop: () => browser.close(),
    // The browser's process ends with its pipe when this process exits.
    kill: () => undefined,
  });
  browser.once('disconnected', release);
  return browser;
}

/**
 * The browser findBrowser chooses; throws a BrowserNotFoundError when there is none. A command asks for it before it
 * starts a server, so that a missing browser is named before anything runs.
 */
export async function requireBrowser(
  search: BrowserSearch = {},
): Promise<BrowserChoice> {
  const choice = await findBrowser(search);
  if (choice === null) throw new BrowserNotFoundError();
  return choice;
}

/**
 * Runs callback with one browser of the choice, closed once it is done: a command that reads several pages opens the
 * browser once for all of them.
 */
export async function withBrowser<T>(
  choice: BrowserChoice,
  callback: (browser: Browser) => Promise<T>,
): Promise<T> {
  const browser = await openBrowser(choice);
  try {
    return await callback(browser);
  } finally {
    await browser.close();
  }
}

/** Launches the browser requireBrowser chooses. */
export async function launchBrowser(
  search: BrowserSearch = {},
): Promise<Browser> {
  return openBrowser(await requireBrowser(search));
}

/**
 * The arguments of the Node process that installs Playwright's Chromium: its CLI, and what to install. With force, the
 * installer reinstalls a Chromium that is already there.
 */
export function installBrowserArguments({
  force = false,
}: { readonly force?: boolean } = {}): string[] {
  const manifestPath = createRequire(import.meta.url).resolve(
    'playwright-core/package.json',
  );
  const { bin } = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
    bin: Record<string, string>;
  };
  return [
    join(dirname(manifestPath), bin['playwright-core']),
    'install',
    'chromium',
    ...(force ? ['--force'] : []),
  ];
}
