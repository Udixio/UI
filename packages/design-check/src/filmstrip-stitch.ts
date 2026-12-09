// The stitching of the strips: the frames of a strip (the load strip's, or the scroll strip's) are laid out as a grid,
// each frame labelled, and screenshotted by a second page of the same browser into one PNG. Also what taking a strip comes
// to (StripOutcome, takeStrip), which is the same for both strips.
import { rm, writeFile } from 'node:fs/promises';
import type { Page } from 'playwright-core';
import { waitForImages } from './capture';
import { MOBILE_MAX_WIDTH, type Viewport } from './page-session';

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

/** What a strip came to: the file it wrote, or why it wrote none. */
export type StripOutcome =
  { readonly file: string } | { readonly skipped: string };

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

// Stitches the frames into the PNG of the strip, written to outFile: the grid of stripHtml, screenshotted by a page of
// the same context. The columns follow the width of the viewport the frames were taken at.
export async function writeStrip(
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
    if (!(await waitForImages(stitcher)))
      throw new Error('the frames did not load in time');
    await writeFile(outFile, await stitcher.screenshot({ fullPage: true }));
  } finally {
    await stitcher.close();
  }
}

/**
 * Takes a strip with capture, and resolves what it came to. A capture that throws is a strip that was not written, with
 * its reason, the first line of the error; so is a capture that writes none. In either case the file an earlier run left
 * at the same path is removed, so that the report and the disk agree. A file that cannot be removed is said in the reason.
 * A strip never fails the probe: its findings and exit code are the measurement's.
 */
export async function takeStrip(
  file: string,
  capture: () => Promise<StripOutcome>,
): Promise<StripOutcome> {
  const outcome = await capture().catch((error: unknown): StripOutcome => ({
    skipped: 'could not be taken: ' + firstLine(error),
  }));
  if ('file' in outcome) return outcome;
  try {
    await rm(file, { force: true });
    return outcome;
  } catch (error) {
    return {
      skipped:
        outcome.skipped +
        '; the file of an earlier run could not be removed: ' +
        firstLine(error),
    };
  }
}

// The first line of an error's message: a reason is one line of the report.
function firstLine(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return message.split('\n')[0];
}
