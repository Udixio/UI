// Run against a built site or a dev server: MOTION_BROWSERS=chromium MOTION_DOC_URL=http://localhost:4340 node --test tests/motion-presets-wall.browser.test.mjs
// The presets wall: its stage reserves the height of the tiles and no more, at a phone width and a desktop width, and the
// last row of the wall is full at 1280 px (the parallax tile takes a row of its own).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright';

const base = process.env.MOTION_DOC_URL ?? 'http://localhost:4322';
const browserTypes = { chromium, firefox, webkit };
const browsers = (process.env.MOTION_BROWSERS ?? 'chromium')
  .split(',')
  .map((name) => name.trim());

/** The stage's reserved box and the wall's box, in px. */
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

  test(`${browserName}: the presets stage holds its tiles at a phone width with no empty stage`, async (t) => {
    const browser = await browserType.launch();
    t.after(() => browser.close());
    const page = await browser.newPage({
      viewport: { width: 375, height: 800 },
    });
    await page.goto(`${base}/react/motion/presets`, {
      waitUntil: 'load',
      timeout: 240000,
    });
    await page.locator('ul[aria-label="Presets"]').scrollIntoViewIfNeeded();
    const { stage, wall } = await measure(page);
    // The padding of the stage and the readout below the wall are the only room left.
    assert.ok(
      stage - wall < 160,
      `the stage is ${Math.round(stage)} px for a wall of ${Math.round(wall)} px`,
    );
    await browser.close();
  });

  test(`${browserName}: the presets wall at 1280 px has no empty cell after the last tile`, async (t) => {
    const browser = await browserType.launch();
    t.after(() => browser.close());
    const page = await browser.newPage({
      viewport: { width: 1280, height: 900 },
    });
    await page.goto(`${base}/react/motion/presets`, {
      waitUntil: 'load',
      timeout: 240000,
    });
    await page.locator('ul[aria-label="Presets"]').scrollIntoViewIfNeeded();
    const { stage, wall, tiles } = await measure(page);
    const rows = [...new Set(tiles.map((tile) => tile.top))].sort(
      (a, b) => a - b,
    );
    const lastRow = tiles.filter((tile) => tile.top === rows[rows.length - 1]);
    assert.equal(rows.length, 4, 'the ten tiles fill four rows');
    assert.equal(lastRow.length, 3, 'the last row is full');
    assert.ok(
      stage - wall < 160,
      `the stage is ${Math.round(stage)} px for a wall of ${Math.round(wall)} px`,
    );
    await browser.close();
  });
}
