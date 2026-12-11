// The page session: the viewports the commands look at (one table, the others derived from it), the opening of a page in
// a browser context with the session's viewport, colour scheme, motion preference, scale and touch, and the load of a
// page. The commands that read a project's page (project-page.ts) and the captures (capture.ts) open their pages here.
import type { Browser, BrowserContext, Page } from 'playwright-core';
import { createFinding, type Finding } from './finding';
import { timed } from './timing';

// The viewports: a width, and the height a viewport of that width is usually taken at. A width in USUAL_HEIGHTS is
// probed at that height, and its first screen is that height (first-screen-checks.ts); any other width gets the phone
// or the desktop height.
export const DEFAULT_WIDTH = 1440;
export const LAPTOP_WIDTH = 1280;
export const SMALL_LAPTOP_WIDTH = 1024;
export const MOBILE_WIDTH = 390;
export const DESKTOP_HEIGHT = 900;
export const LAPTOP_HEIGHT = 800;
export const SMALL_LAPTOP_HEIGHT = 768;
export const MOBILE_HEIGHT = 844;
export const USUAL_HEIGHTS: Readonly<Partial<Record<number, number>>> = {
  [MOBILE_WIDTH]: MOBILE_HEIGHT,
  [SMALL_LAPTOP_WIDTH]: SMALL_LAPTOP_HEIGHT,
  [LAPTOP_WIDTH]: LAPTOP_HEIGHT,
  [DEFAULT_WIDTH]: DESKTOP_HEIGHT,
};
// The widths that have a usual height, in order: the widths of the first screens that probe reads by default.
export const USUAL_WIDTHS: readonly number[] = Object.keys(USUAL_HEIGHTS)
  .map(Number)
  .sort((a, b) => a - b);
// A tablet in portrait, which look captures besides the usual widths.
export const TABLET_WIDTH = 768;
export const TABLET_HEIGHT = 1024;
// Widths below this are phones: they get a phone's touch emulation.
export const MOBILE_MAX_WIDTH = 600;
// The device pixels per CSS pixel a capture can be taken at.
export const MIN_SCALE = 1;
export const MAX_SCALE = 3;
// The touch points a phone's emulated touch screen reports.
export const TOUCH_POINTS = 5;

// A --section value: a number is the 1-based index among the top-level sections, anything else a CSS selector.
export type SectionSpec = number | string;

export interface Viewport {
  width: number;
  height: number;
}

// The usual height of a width, null when the width has none.
export const usualHeightOf = (width: number): number | null =>
  USUAL_HEIGHTS[width] ?? null;

// A --section value: a number is the 1-based index among the top-level sections, anything else a CSS selector.
export const parseSectionSpec = (value: string): SectionSpec =>
  /^\d+$/.test(value) ? Number(value) : value;

export function viewportFor(width: number): Viewport {
  return {
    width,
    height:
      usualHeightOf(width) ??
      (width < MOBILE_MAX_WIDTH ? MOBILE_HEIGHT : DESKTOP_HEIGHT),
  };
}

// A phone has a coarse pointer and a desktop browser a fine one, which is what the UI's pointer queries read (a scroll
// button that only a fine pointer shows, for one). Below MOBILE_MAX_WIDTH the page gets touch emulation, as a phone has.
async function emulateTouch(page: Page, width: number): Promise<void> {
  if (width >= MOBILE_MAX_WIDTH) return;
  const session = await page.context().newCDPSession(page);
  await session.send('Emulation.setTouchEmulationEnabled', {
    enabled: true,
    maxTouchPoints: TOUCH_POINTS,
  });
}

/** What a page is opened with: its width, colour scheme, motion preference, and device pixels per CSS pixel. */
export interface PageOptions {
  readonly width: number;
  readonly dark?: boolean;
  /** Emulates prefers-reduced-motion: reduce. */
  readonly reduced?: boolean;
  readonly scale?: number;
}

/** A page in a context of its own, with the viewport its width has. */
export interface OpenedPage {
  readonly context: BrowserContext;
  readonly page: Page;
  readonly viewport: Viewport;
}

/** Opens a page in a new context of the browser, as PageOptions asks, with touch emulation at a phone width. */
export async function openPage(
  browser: Browser,
  { width, dark = false, reduced = false, scale = MIN_SCALE }: PageOptions,
): Promise<OpenedPage> {
  const viewport = viewportFor(width);
  // The system scheme follows the dark flag too, as the dark class does: a page that reads prefers-color-scheme (to follow
  // the system, or to undo the class) sees the same scheme.
  const context = await browser.newContext({
    viewport,
    colorScheme: dark ? 'dark' : 'light',
    reducedMotion: reduced ? 'reduce' : 'no-preference',
    deviceScaleFactor: scale,
  });
  const page = await context.newPage();
  await emulateTouch(page, width);
  return { context, page, viewport };
}

// How long a page may keep its network busy after its load before it is read as it is: a page that polls, or streams,
// never goes idle.
export const NETWORK_IDLE_MS = 5000;

/** The INFO of a page whose network stayed busy: it was read after its load and its fonts, as it is. */
export function networkBusyFinding(where: string): Finding {
  return createFinding(
    'INFO',
    'network-busy',
    where,
    'the network stayed busy for ' +
      NETWORK_IDLE_MS / 1000 +
      ' s: the page was read after its load and its fonts',
  );
}

// How long the requests of a page may stay quiet after its load, in milliseconds, for the page to count as loaded: no
// request in flight for this long. Half of Playwright's networkidle (500 ms), which waits for as much again on every
// load: a page that polls every 100 ms never goes quiet, and one that polls every 250 ms or less is read as busy.
export const NETWORK_QUIET_MS = 250;

/** The requests of one navigation: settle resolves once none has been in flight for NETWORK_QUIET_MS. */
export interface NetworkTracker {
  /** Resolves true when the network went quiet, false when it stayed busy for NETWORK_IDLE_MS. */
  settle(): Promise<boolean>;
  /** Stops listening to the page's requests. */
  stop(): void;
}

/**
 * Counts the requests a page has in flight, from the moment it is called (so before a navigation starts): the request
 * events of the page are the signal, and a quiet period starts when the last one in flight ends.
 */
export function trackNetwork(page: Page): NetworkTracker {
  let inFlight = 0;
  let quietTimer: ReturnType<typeof setTimeout> | undefined;
  let onQuiet: (() => void) | undefined;
  const cancelQuiet = (): void => {
    clearTimeout(quietTimer);
    quietTimer = undefined;
  };
  const armQuiet = (): void => {
    cancelQuiet();
    if (inFlight === 0 && onQuiet)
      quietTimer = setTimeout(() => onQuiet?.(), NETWORK_QUIET_MS);
  };
  const started = (): void => {
    inFlight++;
    cancelQuiet();
  };
  const ended = (): void => {
    inFlight = Math.max(0, inFlight - 1);
    armQuiet();
  };
  page.on('request', started);
  page.on('requestfinished', ended);
  page.on('requestfailed', ended);
  return {
    settle: () =>
      new Promise<boolean>((resolve) => {
        const giveUp = setTimeout(() => finish(false), NETWORK_IDLE_MS);
        const finish = (idle: boolean): void => {
          clearTimeout(giveUp);
          cancelQuiet();
          onQuiet = undefined;
          resolve(idle);
        };
        onQuiet = () => finish(true);
        armQuiet();
      }),
    stop: () => {
      cancelQuiet();
      page.off('request', started);
      page.off('requestfinished', ended);
      page.off('requestfailed', ended);
    },
  };
}

/**
 * Waits for the page's network to go quiet (trackNetwork, for at most NETWORK_IDLE_MS), then for the fonts. Resolves
 * whether the network went quiet in time.
 */
async function settlePage(
  network: NetworkTracker,
  page: Page,
): Promise<boolean> {
  const quiet = await timed('network quiet', () => network.settle());
  await timed('fonts', () => page.evaluate(() => document.fonts.ready));
  return quiet;
}

/** What a load of a page came to: whether its network went quiet in time, and the status its document answered with. */
export interface PageLoad {
  readonly quiet: boolean;
  /** The HTTP status of the page after its redirects; null when the navigation gave no response. */
  readonly status: number | null;
}

/** Loads the page at url and settles it (settlePage); resolves what the load came to (PageLoad). */
export async function loadPage(page: Page, url: string): Promise<PageLoad> {
  const network = trackNetwork(page);
  try {
    const response = await page.goto(url, { waitUntil: 'load' });
    const quiet = await settlePage(network, page);
    return { quiet, status: response?.status() ?? null };
  } finally {
    network.stop();
  }
}

// The first HTTP status that is an error: a page that answers with one is not read, since its picture would be the error's.
const FIRST_ERROR_STATUS = 400;

/**
 * Loads the page at url (loadPage), and throws when the page answers with an error status: a capture of it would be the
 * error's picture. Resolves what the load came to.
 */
export async function loadPageChecked(
  page: Page,
  url: string,
): Promise<PageLoad> {
  const load = await loadPage(page, url);
  if (load.status !== null && load.status >= FIRST_ERROR_STATUS)
    throw new Error(url + ' answers with HTTP ' + load.status);
  return load;
}

/** Loads the page at url and settles it (settlePage); resolves whether the network went quiet in time. */
export async function gotoPage(page: Page, url: string): Promise<boolean> {
  return (await loadPage(page, url)).quiet;
}

/** Reloads the page and settles it (settlePage); resolves whether the network went quiet in time. */
export async function reloadPage(page: Page): Promise<boolean> {
  const network = trackNetwork(page);
  try {
    await page.reload({ waitUntil: 'load' });
    return await settlePage(network, page);
  } finally {
    network.stop();
  }
}
