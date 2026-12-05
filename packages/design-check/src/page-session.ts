// The page session's helpers that need no browser launch: the viewport of each width, the touch emulation of a phone,
// and the reload of a page. Opening a project's page in a browser (withProjectPage) is in project-page.ts.
import { errors, type Page } from 'playwright-core';
import { createFinding, type Finding } from './finding';

export const DEFAULT_WIDTH = 1440;
// The device pixels per CSS pixel a capture can be taken at.
export const MIN_SCALE = 1;
export const MAX_SCALE = 3;
// Widths below this are phones: the viewport is as tall as step 0's mobile capture.
export const MOBILE_MAX_WIDTH = 600;
// The height of the other widths: a desktop's, or a phone's below MOBILE_MAX_WIDTH.
export const DESKTOP_HEIGHT = 900;
export const MOBILE_HEIGHT = 844;
// The usual viewport height of the widths a builder looks at (look's desktop, laptop, small laptop and phone). A width
// listed here is probed at that height, and its first screen is that height (first-screen-checks.ts).
export const USUAL_HEIGHTS: Readonly<Partial<Record<number, number>>> = {
  390: MOBILE_HEIGHT,
  1024: 768,
  1280: 800,
  1440: DESKTOP_HEIGHT,
};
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
export async function emulateTouch(page: Page, width: number): Promise<void> {
  if (width >= MOBILE_MAX_WIDTH) return;
  const session = await page.context().newCDPSession(page);
  await session.send('Emulation.setTouchEmulationEnabled', {
    enabled: true,
    maxTouchPoints: TOUCH_POINTS,
  });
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
