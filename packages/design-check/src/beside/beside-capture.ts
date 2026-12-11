// The captures of beside: the project's page at the width asked, read as look reads it. The page is opened in a browser
// context of its own, with the probe installed (project-page.ts), and loaded; a page that answers with an error status is not
// read (loadPageChecked). Its own checks are the findings of the capture, the ones look reports (captureFailures in capture.ts):
// a page with no visible text, an error the page throws; and an INFO when its network stayed busy. Then either its first
// screen and its full page, after a scroll through it (capture.ts), or one of its sections, taken as shot takes one
// (shot.ts, which needs the probe). The page is served by the caller.
import type { Browser, Page } from 'playwright-core';
import {
  ANIMATION_WAIT_MS,
  captureFailures,
  measurePage,
  type PageError,
  scrollThroughPage,
  settleAnimations,
  watchPageErrors,
} from '../capture';
import type { Finding } from '../finding';
import {
  loadPageChecked,
  networkBusyFinding,
  type Viewport,
} from '../page-session';
import { openProbedPage } from '../project-page';
import { screenshotSection } from '../shot';

// The place of the project's page in its findings: the name a capture has, as look names its page.
const PAGE_NAME = 'page';

/** The first screen and the full page of the project's page at a width, as PNGs. */
export interface PageShots {
  readonly firstScreen: Buffer;
  readonly fullPage: Buffer;
}

/** What a capture of the project's page came to: the value read, and the findings of the page itself. */
export interface Captured<T> {
  readonly value: T;
  readonly findings: Finding[];
}

// Opens url at a width, loads it, and calls read on the loaded page with its viewport; then takes the findings of the page
// as it is after the read. The context is closed after.
async function readLoaded<T>(
  browser: Browser,
  url: string,
  width: number,
  read: (page: Page, viewport: Viewport) => Promise<T>,
): Promise<Captured<T>> {
  const { page, viewport } = await openProbedPage(browser, { width });
  const errors: PageError[] = [];
  try {
    watchPageErrors(page, (message) =>
      errors.push({ capture: PAGE_NAME, message }),
    );
    const load = await loadPageChecked(page, url);
    const value = await read(page, viewport);
    const findings = captureFailures(
      { [PAGE_NAME]: await measurePage(page) },
      errors,
    );
    if (!load.quiet) findings.push(networkBusyFinding(PAGE_NAME));
    return { value, findings };
  } finally {
    await page.context().close();
  }
}

/** The first screen and the full page of the page at url, at a width, with the findings of the page. */
export function captureScreens(
  browser: Browser,
  url: string,
  width: number,
): Promise<Captured<PageShots>> {
  return readLoaded(browser, url, width, async (page, viewport) => {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.evaluate(settleAnimations, ANIMATION_WAIT_MS);
    const firstScreen = await page.screenshot();
    await scrollThroughPage(page, viewport.height);
    await page.evaluate(settleAnimations, ANIMATION_WAIT_MS);
    return { firstScreen, fullPage: await page.screenshot({ fullPage: true }) };
  });
}

/** The PNG of one section of the page at url, at a width, once the page has been scrolled through, as shot takes it. */
export function captureSection(
  browser: Browser,
  url: string,
  width: number,
  section: number,
): Promise<Captured<Buffer>> {
  return readLoaded(browser, url, width, async (page, viewport) => {
    await scrollThroughPage(page, viewport.height);
    await page.evaluate(settleAnimations, ANIMATION_WAIT_MS);
    return screenshotSection(page, section);
  });
}
