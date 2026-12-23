// The load strip of a page: frames of its viewport while it loads (the first viewport, or with a section, that section
// scrolled into view once the page has loaded), stitched into one PNG (see filmstrip-stitch.ts). The scroll strip is in
// filmstrip-scroll.ts.
import type { Page } from 'playwright-core';
import { gotoPage, type SectionSpec } from './page-session';
import type { ProbeWindow } from './probe-page';
import { type Frame, writeStrip } from './filmstrip-stitch';

export const FRAMES = 8;
export const DURATION_MS = 4000;
// Chromium refuses a screenshot for a moment after a navigation commits, while the new document has no frame yet: a frame
// it refuses is taken again, after FRAME_RETRY_MS, up to FRAME_ATTEMPTS times.
export const FRAME_ATTEMPTS = 10;
export const FRAME_RETRY_MS = 100;
// The one refusal a frame is taken again for: the message Chromium gives it.
const CHROMIUM_REFUSAL = 'Unable to capture screenshot';

export interface FilmstripOptions {
  /** The page to read: the frames are taken of it from its first load. */
  url: string;
  /** null for the first viewport of the load; a section (the probe's SectionSpec) scrolled to the top of the viewport. */
  section?: SectionSpec | null;
  outFile: string;
  frames?: number;
  durationMs?: number;
}

/** A screenshot of the page's viewport. A frame that Chromium refuses for a moment is taken again (see FRAME_ATTEMPTS); any other error, and the last refusal, throws. */
export async function takeFrame(page: Page): Promise<Buffer> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await page.screenshot();
    } catch (error) {
      if (!isChromiumRefusal(error) || attempt >= FRAME_ATTEMPTS) throw error;
      await page.waitForTimeout(FRAME_RETRY_MS);
    }
  }
}

// Whether an error is Chromium's refusal of a screenshot: the one error a frame is taken again for.
function isChromiumRefusal(error: unknown): boolean {
  return error instanceof Error && error.message.includes(CHROMIUM_REFUSAL);
}

/**
 * Opens url on the page and takes frames of its viewport, the first as soon as the frames start, one every
 * durationMs / frames; writes the stitched PNG to outFile. Without a section the frames start at the start of the load,
 * so they are the first viewport of the page; with one they start once the page has loaded and the section is scrolled
 * into view. A frame that takes longer than the interval delays the next ones, and its label is the time it was taken.
 * The page must be new: a reload restores the scroll position the page had, and the probe scrolls the pages it reads.
 */
export async function captureFilmstrip(
  page: Page,
  {
    url,
    section = null,
    outFile,
    frames = FRAMES,
    durationMs = DURATION_MS,
  }: FilmstripOptions,
): Promise<{ readonly file: string }> {
  const viewport = page.viewportSize();
  if (!viewport) throw new Error('the page has no viewport size');
  const interval = durationMs / frames;
  await beginFrames(page, url, section);
  const start = Date.now();
  const taken: Frame[] = [];
  for (let index = 0; index < frames; index++) {
    const wait = start + index * interval - Date.now();
    if (wait > 0) await page.waitForTimeout(wait);
    const time = Date.now() - start;
    taken.push({ label: time + ' ms', png: await takeFrame(page) });
  }
  await writeStrip(page, taken, viewport, outFile);
  return { file: outFile };
}

// Brings the page to the point the frames start from (see captureFilmstrip): the start of its load, or, with a section,
// its load and the section scrolled to the top of the viewport.
async function beginFrames(
  page: Page,
  url: string,
  section: SectionSpec | null,
): Promise<void> {
  if (section === null) {
    await page.goto(url, { waitUntil: 'commit' });
    return;
  }
  await gotoPage(page, url);
  await page.evaluate((spec) => {
    const root = (window as ProbeWindow).__probe?.scopeRoot(spec);
    if (!root) return;
    const top = root.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top, behavior: 'instant' });
  }, section);
}
