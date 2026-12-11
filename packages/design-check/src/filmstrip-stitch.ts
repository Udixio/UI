// The stitching of the pictures: the frames of a strip (the load strip's, or the scroll strip's) are laid out as a grid,
// each frame labelled, and screenshotted by a second page of the same browser into one PNG. beside lays its two pictures
// out on the same grid (boardHtml, renderBoard), each labelled in a strip above it. Also what taking a strip comes to
// (StripOutcome, takeStrip), which is the same for both strips.
import { rm, writeFile } from 'node:fs/promises';
import type { Page } from 'playwright-core';
import { waitForImages } from './capture';
import { MOBILE_MAX_WIDTH, type Viewport } from './page-session';
import { firstLineOf } from './finding';

// The stitched PNG of a strip is about this wide, in CSS pixels.
const STRIP_WIDTH = 1920;
const COLUMNS = 4;
const PHONE_COLUMNS = 8;
// The gap between two tiles of a strip's grid, in CSS pixels.
const TILE_GAP = 4;
const STITCH_HEIGHT = 400;
/**
 * The tallest board the stitcher makes, in CSS pixels: 16384, a texture side that most GPUs take. A picture taller than
 * that is cut at the same height as the picture beside it (beside, see beside/beside-layout.ts).
 */
export const MAX_BOARD_HEIGHT = 16384;
/** The strip a label is set in above its picture, in CSS pixels, and the size of its text. */
export const LABEL_STRIP_HEIGHT = 32;
const LABEL_FONT_PX = 18;

/**
 * One frame of a board: its label (the time it was taken, the scroll position, or the name of a side), its PNG, and the
 * height it is shown at, in CSS pixels, cut at its bottom: its own height when none is given.
 */
export interface Frame {
  label: string;
  png: Buffer;
  height?: number;
}

/**
 * How the pictures of a board are set: the CSS width of each column (a picture fills its column), the gap between two
 * columns, and where a label sits: over the top left corner of its picture, or in a strip above it.
 */
export interface BoardLayout {
  readonly columnWidths: readonly number[];
  readonly gap: number;
  readonly labels: 'over' | 'above';
}

/** The layout of a strip: a grid of equal columns, the labels over the pictures. */
export interface StripLayout {
  columns: number;
  tileWidth: number;
}

/** What a strip came to: the file it wrote, or why it wrote none. */
export type StripOutcome =
  { readonly file: string } | { readonly skipped: string };

// The columns of the grid: one repeat() when they are all alike, the width of each otherwise.
function columnsOf(widths: readonly number[]): string {
  const [first] = widths;
  return widths.every((width) => width === first)
    ? 'repeat(' + widths.length + ',' + first + 'px)'
    : widths.map((width) => width + 'px').join(' ');
}

// The style of a board: its grid, its pictures and its labels, as its layout sets them.
function boardStyle({ columnWidths, gap, labels }: BoardLayout): string {
  const above = labels === 'above';
  return (
    'body{margin:0;background:#222;font:12px/1 monospace;color:#fff}' +
    '.grid{display:grid;grid-template-columns:' +
    columnsOf(columnWidths) +
    ';gap:' +
    gap +
    'px' +
    (above ? ';align-items:start' : '') +
    '}' +
    'figure{margin:0;position:relative;outline:1px solid #555}' +
    'img{display:block;width:100%}' +
    '.picture{overflow:hidden}' +
    (above
      ? 'figcaption{display:block;height:' +
        LABEL_STRIP_HEIGHT +
        'px;padding:0 8px;background:#000;font:' +
        LABEL_FONT_PX +
        'px/' +
        LABEL_STRIP_HEIGHT +
        'px monospace;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
      : 'figcaption{position:absolute;left:0;top:0;padding:3px 5px;background:#000c}')
  );
}

// The HTML of one frame: its label and its picture, in the order its layout sets them.
function frameHtml(
  { label, png, height }: Frame,
  labels: BoardLayout['labels'],
): string {
  const image =
    '<img src="data:image/png;base64,' + png.toString('base64') + '">';
  const picture =
    height === undefined
      ? image
      : '<div class="picture" style="height:' +
        height +
        'px">' +
        image +
        '</div>';
  const caption = '<figcaption>' + label + '</figcaption>';
  return (
    '<figure>' +
    (labels === 'above' ? caption + picture : picture + caption) +
    '</figure>'
  );
}

/** The HTML of a board: one figure per frame, in a grid of the columns its layout gives. */
export function boardHtml(
  frames: readonly Frame[],
  layout: BoardLayout,
): string {
  return (
    '<!doctype html><meta charset="utf-8"><style>' +
    boardStyle(layout) +
    '</style><div class="grid">' +
    frames.map((frame) => frameHtml(frame, layout.labels)).join('') +
    '</div>'
  );
}

/** The HTML of the grid of a strip: one labelled tile per frame. */
export function stripHtml(
  frames: readonly Frame[],
  { columns, tileWidth }: StripLayout,
): string {
  return boardHtml(frames, {
    columnWidths: new Array<number>(columns).fill(tileWidth),
    gap: TILE_GAP,
    labels: 'over',
  });
}

/**
 * The PNG of a board: its HTML screenshotted, the whole page, by a second page of the page's context at the width given
 * (CSS pixels). Its pictures are awaited first; a board whose pictures do not load in time throws.
 */
export async function renderBoard(
  page: Page,
  html: string,
  width: number,
): Promise<Buffer> {
  const stitcher = await page.context().newPage();
  try {
    await stitcher.setViewportSize({ width, height: STITCH_HEIGHT });
    await stitcher.setContent(html);
    if (!(await waitForImages(stitcher)))
      throw new Error('the pictures did not load in time');
    return await stitcher.screenshot({ fullPage: true });
  } finally {
    await stitcher.close();
  }
}

// Stitches the frames into the PNG of the strip, written to outFile: the grid of stripHtml, rendered at the strip's width.
// The columns follow the width of the viewport the frames were taken at.
export async function writeStrip(
  page: Page,
  frames: readonly Frame[],
  viewport: Viewport,
  outFile: string,
): Promise<void> {
  const columns = viewport.width < MOBILE_MAX_WIDTH ? PHONE_COLUMNS : COLUMNS;
  const tileWidth = Math.floor(STRIP_WIDTH / columns) - TILE_GAP;
  await writeFile(
    outFile,
    await renderBoard(
      page,
      stripHtml(frames, { columns, tileWidth }),
      STRIP_WIDTH,
    ),
  );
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
    skipped: 'could not be taken: ' + firstLineOf(error),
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
        firstLineOf(error),
    };
  }
}

// The first line of an error's message: a reason is one line of the report.
