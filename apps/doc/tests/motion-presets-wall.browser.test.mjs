// Run against a built site or a dev server: MOTION_BROWSERS=chromium MOTION_DOC_URL=http://localhost:4340 node --test tests/motion-presets-wall.browser.test.mjs
// The presets wall: its stage reserves the height of its tiles and no more, at every width the wall changes its columns
// (a phone, the 560 px stage threshold on each side, and a desktop), and the last row is full: a row of its columns.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright';
import { motionUrl } from './motion-url.mjs';

const base = process.env.MOTION_DOC_URL ?? 'http://localhost:4322';
const browserTypes = { chromium, firefox, webkit };
const browsers = (process.env.MOTION_BROWSERS ?? 'chromium')
  .split(',')
  .map((name) => name.trim());
// Viewport widths: a phone, the widths either side of the 560 px stage threshold, a tablet and a desktop.
const WIDTHS = [375, 540, 700, 1024, 1280];

/** The stage's reserved box, the wall's box and the tiles' places, in px. */
const measure = (page) =>
  page.evaluate(() => {
    const section = document.querySelector(
      'section[data-motion-scene="presets"]',
    );
    const wall = document.querySelector('ul[aria-label="Presets"]');
    const tiles = [...wall.children].map((item) =>
      item.getBoundingClientRect(),
    );
    return {
      stage: section.getBoundingClientRect().height,
      wall: wall.getBoundingClientRect().height,
      tiles: tiles.map((box) => ({
        top: Math.round(box.top),
        left: Math.round(box.left),
      })),
    };
  });

for (const browserName of browsers) {
  const browserType = browserTypes[browserName];
  assert.ok(browserType, `unknown browser "${browserName}"`);

  for (const width of WIDTHS) {
    test(`${browserName}: at ${width} px the presets stage holds its tiles, and the last row is full`, async (t) => {
      const browser = await browserType.launch();
      t.after(() => browser.close());
      const page = await browser.newPage({
        viewport: { width, height: 900 },
      });
      await page.goto(base + motionUrl('presets'), {
        waitUntil: 'load',
        timeout: 240000,
      });
      await page.locator('ul[aria-label="Presets"]').scrollIntoViewIfNeeded();
      const { stage, wall, tiles } = await measure(page);
      // The padding of the stage and the readout below the wall are the only room left.
      assert.ok(
        stage - wall < 160,
        `the stage is ${Math.round(stage)} px for a wall of ${Math.round(wall)} px`,
      );
      const rows = [...new Set(tiles.map((tile) => tile.top))].sort(
        (a, b) => a - b,
      );
      const columns = new Set(
        tiles.filter((tile) => tile.top === rows[0]).map((tile) => tile.left),
      ).size;
      const lastRow = tiles.filter(
        (tile) => tile.top === rows[rows.length - 1],
      );
      assert.equal(
        lastRow.length,
        columns,
        `the last row holds ${lastRow.length} tiles in ${columns} columns`,
      );
      await browser.close();
    });
  }
}
