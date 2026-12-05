// The page session: the viewports the commands look at (one table, the others derived from it), the opening of a page in
// a browser context with the session's viewport, colour scheme, motion preference, scale and touch, and the load of a
// page. The commands that read a project's page (project-page.ts) and the captures (capture.ts) open their pages here.
import {
  errors,
  type Browser,
  type BrowserContext,
  type Page,
} from 'playwright-core';
import { createFinding, type Finding } from './finding';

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

/**
 * Waits for the network to go idle, for at most NETWORK_IDLE_MS, then for the fonts. Resolves whether the network went
 * idle in time.
 */
export async function settlePage(page: Page): Promise<boolean> {
  const idle = await page
    .waitForLoadState('networkidle', { timeout: NETWORK_IDLE_MS })
    .then(
      () => true,
      (error: unknown) => {
        if (error instanceof errors.TimeoutError) return false;
        throw error;
      },
    );
  await page.evaluate(() => document.fonts.ready);
  return idle;
}

/** Loads the page at url and settles it (settlePage); resolves whether the network went idle in time. */
export async function gotoPage(page: Page, url: string): Promise<boolean> {
  await page.goto(url, { waitUntil: 'load' });
  return settlePage(page);
}

/** Reloads the page and settles it (settlePage); resolves whether the network went idle in time. */
export async function reloadPage(page: Page): Promise<boolean> {
  await page.reload({ waitUntil: 'load' });
  return settlePage(page);
}
