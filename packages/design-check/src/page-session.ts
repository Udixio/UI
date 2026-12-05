// The page session's helpers that need no browser launch: the viewport of each width, the touch emulation of a phone,
// and the reload of a page. Opening a project's page in a browser (withProjectPage) is in project-page.ts.
import type { Page } from 'playwright-core';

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

// The load state a reload waits for, as Playwright's reload takes it.
type LoadState = NonNullable<
  NonNullable<Parameters<Page['reload']>[0]>['waitUntil']
>;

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

// Reloads the page and waits for the network and the fonts.
export async function reloadPage(
  page: Page,
  waitUntil: LoadState = 'networkidle',
): Promise<void> {
  await page.reload({ waitUntil });
  await page.evaluate(() => document.fonts.ready);
}
