// The filmstrips of a reference page: the timing and scroll plan as pure values, the label of a tile, and
// the load and scroll filmstrips taken in the browser of the other captures, from local pages.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from '../../design-agent-step0/scripts/capture.mjs';
import { stripHtml } from './filmstrip.mjs';
import {
  captureLoadFilmstrip,
  captureScrollFilmstrip,
  loadFilmOptions,
  scrollPositions,
} from './reference-film.mjs';

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
const LAB_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

async function scratchDir(t) {
  const dir = await mkdtemp(join(LAB_ROOT, '.test-film-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

test('the scroll film goes from the top to four viewport heights by quarters', () => {
  const positions = scrollPositions(900);
  assert.equal(positions.length, 17);
  assert.deepEqual(positions.slice(0, 3), [0, 225, 450]);
  assert.equal(positions.at(-1), 3600);
});

test('the load film takes a frame every 250 ms during 6 s', () => {
  const { frames, durationMs } = loadFilmOptions();
  assert.equal(durationMs, 6000);
  assert.equal(durationMs / frames, 250);
});

test('a tile of a filmstrip shows its label: the time, or the given label', () => {
  const html = stripHtml(
    [
      { time: 0, png: Buffer.from('a') },
      { label: '225 px', png: Buffer.from('b') },
    ],
    { columns: 4, tileWidth: 400 },
  );
  assert.match(html, /<figcaption>0 ms<\/figcaption>/);
  assert.match(html, /<figcaption>225 px<\/figcaption>/);
});

// A colour of a pixel of a frame, decoded by the browser: the lab has no image library.
async function pixelOf(page, png, x, y) {
  return page.evaluate(
    async ({ src, x, y }) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext('2d');
      context.drawImage(image, 0, 0);
      return [...context.getImageData(x, y, 1, 1).data].slice(0, 3);
    },
    { src: 'data:image/png;base64,' + png.toString('base64'), x, y },
  );
}

// The colour family of a pixel, in the two colours the load page uses.
function familyOf([red, green, blue]) {
  if (red > 200 && blue < 60 && green < 60) return 'red';
  if (blue > 200 && red < 60 && green < 60) return 'blue';
  return 'other';
}

async function writePage(dir, name, html) {
  const path = join(dir, name);
  await writeFile(path, html);
  return pathToFileURL(path).href;
}

// Blue until 1.5 s after the script runs, then red: a load whose first viewport changes while it loads.
const LOAD_PAGE =
  '<!doctype html><body style="margin:0;background:rgb(0,0,255)">' +
  "<script>setTimeout(() => { document.body.style.background = 'rgb(255,0,0)'; }, 1500);</script></body>";
// A document 2000 px tall whose red grows from 0 at its top to 255 at its foot: a frame's red gives its scroll.
const SCROLL_PAGE_HEIGHT = 2000;
const SCROLL_PAGE =
  '<!doctype html><body style="margin:0"><div style="height:' +
  SCROLL_PAGE_HEIGHT +
  'px;background:linear-gradient(to bottom, rgb(0,0,0), rgb(255,0,0))"></div></body>';

test('the load filmstrip has the frames of the load, every 250 ms from the start of the navigation', async (t) => {
  const dir = await scratchDir(t);
  const url = await writePage(dir, 'load.html', LOAD_PAGE);
  const browser = await chromium.launch();
  try {
    for (const reducedMotion of ['no-preference', 'reduce']) {
      const context = await browser.newContext({
        viewport: { width: 1440, height: 900 },
        reducedMotion,
      });
      try {
        const page = await context.newPage();
        const out = join(dir, `load-${reducedMotion}.png`);
        const { outFile, frames } = await captureLoadFilmstrip(page, url, out);
        assert.equal(outFile, out);
        // Six seconds, a frame every 250 ms, none taken before its time.
        assert.equal(frames.length, 24);
        assert.ok(frames[0].time < 500, `first frame at ${frames[0].time} ms`);
        frames.forEach((frame, index) =>
          assert.ok(
            frame.time >= index * 250 - 10,
            `frame ${index} at ${frame.time} ms`,
          ),
        );
        assert.ok(
          frames.at(-1).time >= 5750,
          `last frame at ${frames.at(-1).time} ms`,
        );
        // The page is blue while it loads and red once its script has run: the frames show the change.
        const families = [];
        for (const frame of frames)
          families.push(familyOf(await pixelOf(page, frame.png, 700, 450)));
        assert.ok(families.includes('blue'), 'a frame before the change');
        assert.equal(families.at(-1), 'red', 'a frame after the change');
        const firstRed = families.indexOf('red');
        assert.ok(
          families.slice(firstRed).every((family) => family === 'red'),
          'the page changes once',
        );
        // The change comes at 1.5 s: frame 6 at 250 ms a frame, with a little room for the screenshots.
        assert.ok(firstRed >= 5 && firstRed <= 8, `red from frame ${firstRed}`);
        const bytes = await readFile(out);
        assert.deepEqual(bytes.subarray(0, 4), PNG_SIGNATURE);
        assert.equal(bytes.readUInt32BE(16), 1920);
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
});

test('the scroll filmstrip shows the page at each position reached, and stops at the bottom', async (t) => {
  const dir = await scratchDir(t);
  const url = await writePage(dir, 'scroll.html', SCROLL_PAGE);
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });
    try {
      const page = await context.newPage();
      await page.goto(url);
      const out = join(dir, 'scroll.png');
      const { outFile, frames } = await captureScrollFilmstrip(page, 900, out);
      assert.equal(outFile, out);
      // Seventeen positions; the last ones are past the bottom (2000 - 900 = 1100) and reach 1100.
      const maxScroll = SCROLL_PAGE_HEIGHT - 900;
      const positions = scrollPositions(900);
      assert.equal(frames.length, positions.length);
      frames.forEach((frame, index) => {
        const expected = Math.min(positions[index], maxScroll);
        assert.equal(frame.scrollY, expected, `frame ${index} position`);
        assert.equal(frame.label, `${expected} px`, `frame ${index} label`);
      });
      // The red at the top of each frame gives the scroll it was taken at.
      const reds = [];
      for (const frame of frames)
        reds.push((await pixelOf(page, frame.png, 720, 2))[0]);
      frames.forEach((frame, index) =>
        assert.ok(
          Math.abs(
            reds[index] - (255 * (frame.scrollY + 2.5)) / SCROLL_PAGE_HEIGHT,
          ) <= 4,
          `frame ${index} red ${reds[index]} at ${frame.scrollY}`,
        ),
      );
      // Frames above the bottom differ; the frames at the bottom are one and the same picture.
      assert.equal(new Set(reds.slice(0, 5)).size, 5);
      for (const red of reds.slice(5)) assert.equal(red, reds[5]);
      const bytes = await readFile(out);
      assert.deepEqual(bytes.subarray(0, 4), PNG_SIGNATURE);
      assert.equal(bytes.readUInt32BE(16), 1920);
    } finally {
      await context.close();
    }
  } finally {
    await browser.close();
  }
});
