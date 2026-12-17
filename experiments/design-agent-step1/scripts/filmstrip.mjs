// Filmstrips of a page: frames of its viewport, stitched into one PNG (a grid, each frame labelled) by a second
// page of the same browser. The load filmstrip takes its frames while the page loads; the scroll filmstrip is
// taken by the caller, through stitchFilmstrip.
import { writeFile } from 'node:fs/promises';

export const FRAMES = 8;
export const DURATION_MS = 4000;
const PHONE_MAX_WIDTH = 600;
// The stitched PNG is about this wide, in CSS pixels.
const STRIP_WIDTH = 1920;
const COLUMNS = 4;
const PHONE_COLUMNS = 8;
// The gap between the tiles, in CSS pixels, and the width taken by it on each tile.
const TILE_GAP = 4;
// Chromium can refuse a screenshot for a moment (a document being committed): a frame is taken again, a few times.
const FRAME_ATTEMPTS = 3;
const FRAME_RETRY_MS = 100;

// The HTML of the grid: frames is a list of { time, png } or { label, png } (png a PNG buffer). A frame's label
// is its label, else its time in milliseconds.
export function stripHtml(frames, { columns, tileWidth }) {
  const tiles = frames
    .map(
      ({ time, label, png }) =>
        '<figure><img src="data:image/png;base64,' +
        png.toString('base64') +
        '"><figcaption>' +
        (label ?? time + ' ms') +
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

// A screenshot of the page's viewport, taken again after a pause when the browser refuses it for a moment.
export async function takeFrame(page) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await page.screenshot();
    } catch (error) {
      if (attempt >= FRAME_ATTEMPTS) throw error;
      await page.waitForTimeout(FRAME_RETRY_MS);
    }
  }
}

// Stitches frames of the page's viewport into outFile: a grid of STRIP_WIDTH pixels, columns by the viewport's
// width. Returns outFile.
export async function stitchFilmstrip(page, frames, outFile) {
  const { width } = page.viewportSize();
  const columns = width < PHONE_MAX_WIDTH ? PHONE_COLUMNS : COLUMNS;
  const tileWidth = Math.floor(STRIP_WIDTH / columns) - TILE_GAP;
  const stitcher = await page.context().newPage();
  try {
    await stitcher.setViewportSize({ width: STRIP_WIDTH, height: 400 });
    await stitcher.setContent(stripHtml(frames, { columns, tileWidth }));
    await stitcher.waitForFunction(() =>
      [...document.images].every((image) => image.complete),
    );
    await writeFile(outFile, await stitcher.screenshot({ fullPage: true }));
  } finally {
    await stitcher.close();
  }
  return outFile;
}

// Takes frames of the page's viewport every durationMs / frames while the page loads. With navigate, the clock
// starts before navigate() (which navigates the page); without, the page is reloaded and the clock starts when the
// reload commits. A frame that takes longer than the interval delays the next ones, and its time is the time it
// was actually taken. Resolves the frames: a list of { time, png }.
export async function takeLoadFrames(
  page,
  { frames = FRAMES, durationMs = DURATION_MS, navigate = null },
) {
  const interval = durationMs / frames;
  let start;
  if (navigate) {
    start = Date.now();
    await navigate();
  } else {
    await page.reload({ waitUntil: 'commit' });
    start = Date.now();
  }
  const taken = [];
  for (let index = 0; index < frames; index++) {
    const wait = start + index * interval - Date.now();
    if (wait > 0) await page.waitForTimeout(wait);
    const time = Date.now() - start;
    taken.push({ time, png: await takeFrame(page) });
  }
  return taken;
}

// Takes the load frames (see takeLoadFrames) and stitches them into outFile. Returns outFile.
export async function captureFilmstrip(
  page,
  { outFile, frames = FRAMES, durationMs = DURATION_MS, navigate = null },
) {
  const taken = await takeLoadFrames(page, { frames, durationMs, navigate });
  return stitchFilmstrip(page, taken, outFile);
}
