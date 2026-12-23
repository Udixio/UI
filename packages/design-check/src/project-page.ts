// Opens a project's page in a real browser, for the commands that look at a page with their own questions (probe, shot,
// copy): the project is served (serve.ts), a Playwright page is opened at the requested width, colour scheme and motion
// preference, with the in-page probe (probe-page.ts) installed before the page's scripts run. The server and the browser
// are stopped when the callback is done.
import type { Browser, Page } from 'playwright-core';
import { requireBrowser, withBrowser } from './browser';
import { DARK_CLASS, addDarkClass, watchPageErrors } from './capture';
import type { DesignConfig } from './design-config';
import { createFinding, type Finding } from './finding';
import { TOP_LEVEL_SELECTOR } from './page-checks';
import {
  DEFAULT_WIDTH,
  MIN_SCALE,
  gotoPage,
  networkBusyFinding,
  openPage,
  reloadPage,
  type Viewport,
} from './page-session';
import { installProbe } from './probe-page';
import { withServedProject, type ServedProject } from './serve';
import { timed } from './timing';

// The in-page sampler of animations ticks this often, for at most this long.
export const SAMPLE_INTERVAL_MS = 50;
export const SAMPLE_MAX_MS = 12000;
// The animated elements the sampler follows at most.
export const TRACK_LIMIT = 60;
// What the finding of a failure of the page itself names as its place.
const PAGE_WHERE = 'page';

/** What a command asks of the page session. */
export interface ProjectPageOptions {
  readonly projectDir: string;
  /** --url: a server that already runs. */
  readonly url?: string | null;
  /** The path of the page on the server. */
  readonly path?: string;
  readonly config?: DesignConfig;
  readonly width?: number;
  readonly dark?: boolean;
  /** Emulates prefers-reduced-motion: reduce. */
  readonly reduced?: boolean;
  /** The device pixels per CSS pixel of the screenshots. */
  readonly scale?: number;
  /** A browser the caller opened and closes, for several pages; one is launched and closed here when absent. */
  readonly browser?: Browser;
}

/** What the callback is given: the page, its viewport, the URL it was opened at, and a reload that waits for the network and the fonts. */
export interface ProjectPageContext {
  readonly page: Page;
  readonly viewport: Viewport;
  readonly url: string;
  reload(): Promise<void>;
}

/**
 * Serves the project and calls callback on its page, loaded with the probe installed. Resolves what the callback
 * resolved and the findings of the page itself: a console error, an exception, a page with no visible text, and an INFO
 * when its network never went idle. The page is read in the browser given, else in one launched for it.
 */
export async function withProjectPage<T>(
  {
    projectDir,
    url = null,
    path = '/',
    config = {},
    width = DEFAULT_WIDTH,
    dark = false,
    reduced = false,
    scale = MIN_SCALE,
    browser,
  }: ProjectPageOptions,
  callback: (context: ProjectPageContext) => Promise<T>,
): Promise<{ value: T; findings: Finding[] }> {
  const read = (served: ServedProject, opened: Browser) =>
    readPage(opened, served, { path, width, dark, reduced, scale }, callback);
  const serving = { projectDir, url, path, config };
  if (browser !== undefined)
    return withServedProject(serving, (served) => read(served, browser));
  const choice = await requireBrowser();
  return withServedProject(serving, (served) =>
    withBrowser(choice, (opened) => read(served, opened)),
  );
}

/** The page options withProjectPage reads a page with, besides the project. */
interface PageReading {
  readonly path: string;
  readonly width: number;
  readonly dark: boolean;
  readonly reduced: boolean;
  readonly scale: number;
}

/** The settings a page is opened with: its width, and its scheme, motion preference and device scale when not the defaults. */
export interface PageOpening {
  readonly width: number;
  readonly dark?: boolean;
  readonly reduced?: boolean;
  readonly scale?: number;
}

// The options of the in-page probe: the sampler of the animations, and the top-level sections.
const PROBE_OPTIONS = {
  intervalMs: SAMPLE_INTERVAL_MS,
  maxSampleMs: SAMPLE_MAX_MS,
  trackLimit: TRACK_LIMIT,
  sectionSelector: TOP_LEVEL_SELECTOR,
};

/**
 * Opens a page in a context of its own, at the width and in the scheme asked for, with the probe installed before the
 * page's scripts run. The page is not navigated yet: the caller navigates it, and closes its context.
 */
export async function openProbedPage(
  browser: Browser,
  { width, dark = false, reduced = false, scale = MIN_SCALE }: PageOpening,
): Promise<{ page: Page; viewport: Viewport }> {
  const opened = await openPage(browser, { width, dark, reduced, scale });
  if (dark) await opened.page.addInitScript(addDarkClass, DARK_CLASS);
  await opened.page.addInitScript(installProbe, PROBE_OPTIONS);
  return opened;
}

// Opens the served page with the probe installed, and calls callback on it.
async function readPage<T>(
  browser: Browser,
  served: ServedProject,
  { path, width, dark, reduced, scale }: PageReading,
  callback: (context: ProjectPageContext) => Promise<T>,
): Promise<{ value: T; findings: Finding[] }> {
  const findings: Finding[] = [];
  const { page, viewport } = await timed('page', () =>
    openProbedPage(browser, { width, dark, reduced, scale }),
  );
  const url = served.origin + path;
  try {
    watchPageErrors(page, (message) =>
      findings.push(
        createFinding('FAIL', 'console-error', PAGE_WHERE, message),
      ),
    );
    if (!(await timed('navigate', () => gotoPage(page, url))))
      findings.push(networkBusyFinding(PAGE_WHERE));
    if (await page.evaluate(() => document.body.innerText.trim() === ''))
      findings.push(
        createFinding(
          'FAIL',
          'blank-page',
          PAGE_WHERE,
          'the page has no visible text',
        ),
      );
    const value = await callback({
      page,
      viewport,
      url,
      reload: async () => {
        await timed('reload', () => reloadPage(page));
      },
    });
    return { value, findings };
  } finally {
    await page.context().close();
  }
}
