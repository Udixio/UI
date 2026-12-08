// A filmstrip of a page: frames of its viewport, stitched into one PNG (a grid, each frame labelled) by a second page of
// the same browser. The load strip takes its frames while the page loads: the first viewport, or with a section, that
// section scrolled into view once the page has loaded. The scroll strip takes them once the page has loaded, at each
// position it is scrolled to (filmstripPositions in probe-scroll.ts), each labelled with its position in px.
import { writeFile } from 'node:fs/promises';
import type { Page } from 'playwright-core';
import {
  gotoPage,
  MOBILE_MAX_WIDTH,
  type SectionSpec,
  type Viewport,
} from './page-session';
import type { ProbeWindow } from './probe-page';
import { filmstripPositions, type Extent } from './probe-scroll';

export const FRAMES = 8;
export const DURATION_MS = 4000;
// How long a scroll position is given to render, after two animation frames, before its frame is taken, in milliseconds.
export const SCROLL_SETTLE_MS = 150;
// The stitched PNG is about this wide, in CSS pixels.
const STRIP_WIDTH = 1920;
const COLUMNS = 4;
const PHONE_COLUMNS = 8;
// The gap between two tiles of the grid, in CSS pixels.
const TILE_GAP = 4;
const STITCH_HEIGHT = 400;

/** One frame of the strip: its label (the time it was taken, or the scroll position it was taken at), and its PNG. */
export interface Frame {
  label: string;
  png: Buffer;
}

export interface StripLayout {
  columns: number;
  tileWidth: number;
}

export interface FilmstripOptions {
  /** The page to read: the frames are taken of it from its first load. */
  url: string;
  /** null for the first viewport of the load; a section (the probe's SectionSpec) scrolled to the top of the viewport. */
  section?: SectionSpec | null;
  outFile: string;
  frames?: number;
  durationMs?: number;
}

/** The HTML of the grid, one labelled tile per frame. */
export function stripHtml(
  frames: readonly Frame[],
  { columns, tileWidth }: StripLayout,
): string {
  const tiles = frames
    .map(
      ({ label, png }) =>
        '<figure><img src="data:image/png;base64,' +
        png.toString('base64') +
        '"><figcaption>' +
        label +
        '</figcaption></figure>',
    )
    .join('');
  return (
    '<!doctype html><meta charset="utf-8"><style>' +
    'body{margin:0;background:#222;font:12px/1 monospace;color:#fff}' +
    '.grid{display:grid;grid-template-columns:repeat(' +
    columns +
    ',' +
    tileWidth +
    'px);gap:' +
    TILE_GAP +
    'px}' +
    'figure{margin:0;position:relative;outline:1px solid #555}' +
    'img{display:block;width:100%}' +
    'figcaption{position:absolute;left:0;top:0;padding:3px 5px;background:#000c}' +
    '</style><div class="grid">' +
    tiles +
    '</div>'
  );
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
): Promise<string> {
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
    taken.push({ label: time + ' ms', png: await page.screenshot() });
  }
  await writeStrip(page, taken, viewport, outFile);
  return outFile;
}

// Stitches the frames into the PNG of the strip, written to outFile: the grid of stripHtml, screenshotted by a page of
// the same context. The columns follow the width of the viewport the frames were taken at.
async function writeStrip(
  page: Page,
  frames: readonly Frame[],
  viewport: Viewport,
  outFile: string,
): Promise<void> {
  const columns = viewport.width < MOBILE_MAX_WIDTH ? PHONE_COLUMNS : COLUMNS;
  const tileWidth = Math.floor(STRIP_WIDTH / columns) - TILE_GAP;
  const stitcher = await page.context().newPage();
  try {
    await stitcher.setViewportSize({
      width: STRIP_WIDTH,
      height: STITCH_HEIGHT,
    });
    await stitcher.setContent(stripHtml(frames, { columns, tileWidth }));
    await stitcher.waitForFunction(() =>
      [...document.images].every((image) => image.complete),
    );
    await writeFile(outFile, await stitcher.screenshot({ fullPage: true }));
  } finally {
    await stitcher.close();
  }
}

/** What a scroll filmstrip came to: the file it wrote, or why it wrote none. */
export type ScrollFilmstrip =
  { readonly file: string } | { readonly skipped: string };

/** The page to read, the --section value it is scrolled through (null: the whole page), and the file to write. */
export interface ScrollFilmstripOptions {
  url: string;
  section: SectionSpec | null;
  outFile: string;
}

/** The height of the page and of its viewport, and the extent of the section a --section value names (null: the page). */
interface Passage {
  readonly pageHeight: number;
  readonly viewportHeight: number;
  readonly extent: Extent | null;
}

// In the page: the passage of a --section value, or null when the value names no element (no section is on the page).
function passageOf(spec: SectionSpec | null): Passage | null {
  let extent: Extent | null = null;
  if (spec !== null) {
    const root = (window as ProbeWindow).__probe?.scopeRoot(spec) ?? null;
    if (root === null) return null;
    const box = root.getBoundingClientRect();
    extent = {
      top: box.top + window.scrollY,
      bottom: box.bottom + window.scrollY,
    };
  }
  return {
    pageHeight: document.documentElement.scrollHeight,
    viewportHeight: window.innerHeight,
    extent,
  };
}

/**
 * Loads url on the page, then takes a frame of its viewport at each position the page, or the section the --section value
 * names, is scrolled through (filmstripPositions): each is scrolled to at once (behavior instant), and given two animation
 * frames and SCROLL_SETTLE_MS to render before its frame is taken. Writes the stitched PNG to outFile, each frame labelled
 * with its position in px. Resolves the file written, or the reason none was: the page or the section does not scroll, or
 * the section is not on the page. The page must be new, as for captureFilmstrip.
 */
export async function captureScrollFilmstrip(
  page: Page,
  { url, section, outFile }: ScrollFilmstripOptions,
): Promise<ScrollFilmstrip> {
  const viewport = page.viewportSize();
  if (!viewport) throw new Error('the page has no viewport size');
  await gotoPage(page, url);
  const passage = await page.evaluate(passageOf, section);
  if (passage === null) return { skipped: 'no section ' + section };
  const positions = filmstripPositions(
    passage.pageHeight,
    passage.viewportHeight,
    passage.extent,
  );
  if (positions.length < 2)
    return {
      skipped:
        (section === null ? 'the page' : 'the section') + ' does not scroll',
    };
  const taken: Frame[] = [];
  for (const position of positions) {
    await page.evaluate(
      (top) => window.scrollTo({ top, behavior: 'instant' }),
      position,
    );
    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
    await page.waitForTimeout(SCROLL_SETTLE_MS);
    taken.push({ label: position + ' px', png: await page.screenshot() });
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
