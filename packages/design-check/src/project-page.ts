// Opens a project's page in a real browser, for the commands that look at a page with their own questions (probe, shot,
// copy): the project is served (serve.ts), a Playwright page is opened at the requested width, colour scheme and motion
// preference, with the in-page probe (probe-page.ts) installed before the page's scripts run. The server and the browser
// are stopped when the callback is done.
import type { Page } from 'playwright-core';
import { openBrowser, requireBrowser } from './browser';
import { DARK_CLASS, addDarkClass, watchPageErrors } from './capture';
import type { DesignConfig } from './design-config';
import { createFinding, type Finding } from './finding';
import { TOP_LEVEL_SELECTOR } from './page-checks';
import {
  DEFAULT_WIDTH,
  MIN_SCALE,
  emulateTouch,
  gotoPage,
  networkBusyFinding,
  reloadPage,
  viewportFor,
  type Viewport,
} from './page-session';
import { installProbe } from './probe-page';
import { withServedProject } from './serve';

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
}

/** What the callback is given: the page, its viewport, and a reload that waits for the network and the fonts. */
export interface ProjectPageContext {
  readonly page: Page;
  readonly viewport: Viewport;
  reload(): Promise<void>;
}

/**
 * Serves the project and calls callback on its page, loaded with the probe installed. Resolves what the callback
 * resolved and the findings of the page itself: a console error, an exception, a page with no visible text, and an INFO
 * when its network never went idle.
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
  }: ProjectPageOptions,
  callback: (context: ProjectPageContext) => Promise<T>,
): Promise<{ value: T; findings: Finding[] }> {
  const choice = await requireBrowser();
  return withServedProject(
    { projectDir, url, path, config },
    async (served) => {
      const viewport = viewportFor(width);
      const findings: Finding[] = [];
      const browser = await openBrowser(choice);
      try {
        const context = await browser.newContext({
          viewport,
          colorScheme: dark ? 'dark' : 'light',
          reducedMotion: reduced ? 'reduce' : 'no-preference',
          deviceScaleFactor: scale,
        });
        const page = await context.newPage();
        watchPageErrors(page, (message) =>
          findings.push(
            createFinding('FAIL', 'console-error', PAGE_WHERE, message),
          ),
        );
        await emulateTouch(page, width);
        if (dark) await page.addInitScript(addDarkClass, DARK_CLASS);
        await page.addInitScript(installProbe, {
          intervalMs: SAMPLE_INTERVAL_MS,
          maxSampleMs: SAMPLE_MAX_MS,
          trackLimit: TRACK_LIMIT,
          sectionSelector: TOP_LEVEL_SELECTOR,
        });
        if (!(await gotoPage(page, served.origin + path)))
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
          reload: async () => {
            await reloadPage(page);
          },
        });
        return { value, findings };
      } finally {
        await browser.close();
      }
    },
  );
}
