// A filmstrip of the first viewport while the page loads: frames taken at regular intervals from the load, stitched
// into one PNG (a grid, each frame labelled with its time) by a second page of the same browser.
import { writeFile } from 'node:fs/promises';
import type { Page } from 'playwright-core';
import { MOBILE_MAX_WIDTH } from './page-session';

export const FRAMES = 8;
export const DURATION_MS = 4000;
// The stitched PNG is about this wide, in CSS pixels.
const STRIP_WIDTH = 1920;
const COLUMNS = 4;
const PHONE_COLUMNS = 8;
// The gap between two tiles of the grid, in CSS pixels.
const TILE_GAP = 4;
const STITCH_HEIGHT = 400;

/** One frame of the strip: the time it was taken, in milliseconds from the load, and its PNG. */
export interface Frame {
  time: number;
  png: Buffer;
}

export interface StripLayout {
  columns: number;
  tileWidth: number;
}

export interface FilmstripOptions {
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
      ({ time, png }) =>
        '<figure><img src="data:image/png;base64,' +
        png.toString('base64') +
        '"><figcaption>' +
        time +
        ' ms</figcaption></figure>',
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
 * Reloads the page and takes frames of its viewport, the first as soon as the page starts loading, one every
 * durationMs / frames; writes the stitched PNG to outFile. A frame that takes longer than the interval delays the
 * next ones, and its label is the time it was actually taken.
 */
export async function captureFilmstrip(
  page: Page,
  { outFile, frames = FRAMES, durationMs = DURATION_MS }: FilmstripOptions,
): Promise<string> {
  const viewport = page.viewportSize();
  if (!viewport) throw new Error('the page has no viewport size');
  const interval = durationMs / frames;
  await page.reload({ waitUntil: 'commit' });
  const start = Date.now();
  const taken: Frame[] = [];
  for (let index = 0; index < frames; index++) {
    const wait = start + index * interval - Date.now();
    if (wait > 0) await page.waitForTimeout(wait);
    const time = Date.now() - start;
    taken.push({ time, png: await page.screenshot() });
  }
  const columns = viewport.width < MOBILE_MAX_WIDTH ? PHONE_COLUMNS : COLUMNS;
  const tileWidth = Math.floor(STRIP_WIDTH / columns) - TILE_GAP;
  const stitcher = await page.context().newPage();
  try {
    await stitcher.setViewportSize({
      width: STRIP_WIDTH,
      height: STITCH_HEIGHT,
    });
    await stitcher.setContent(stripHtml(taken, { columns, tileWidth }));
    await stitcher.waitForFunction(() =>
      [...document.images].every((image) => image.complete),
    );
    await writeFile(outFile, await stitcher.screenshot({ fullPage: true }));
  } finally {
    await stitcher.close();
  }
  return outFile;
}
