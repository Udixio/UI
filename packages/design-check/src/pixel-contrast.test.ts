// The pixel measure on a small page set directly in a browser (no dev server).
import { afterAll, beforeAll, expect, it } from 'vitest';
import type { Browser } from 'playwright-core';
import { launchBrowser } from './test-support/browser';
import { scanContrast } from './page-checks';
import {
  MAX_TARGETS,
  measurePixelContrast,
  MIN_TEXT_SIZE,
} from './pixel-contrast';

let browser: Browser;
beforeAll(async () => {
  browser = await launchBrowser();
});
afterAll(async () => {
  await browser.close();
});

// The pixel measure of a page made of html, in an 800px viewport: scanContrast keeps the texts to measure, then
// measurePixelContrast measures them and lists the ones under 3:1 (large) or 4.5:1 (normal).
async function measureOf(html: string) {
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  try {
    await page.setContent(
      '<!doctype html><html><body style="margin:0;font:16px/24px sans-serif">' +
        html +
        '</body></html>',
    );
    await page.evaluate(scanContrast, {
      normal: 4.5,
      large: 3,
      pause: 0,
      maxTargets: MAX_TARGETS,
      minTextSize: MIN_TEXT_SIZE,
    });
    return await measurePixelContrast(page, { normal: 4.5, large: 3 });
  } finally {
    await page.close();
  }
}

it('a heading whose grey is lost in a black-to-white gradient is listed, with its colour, its required ratio and its worst pixel', async () => {
  // Expected: #808080 at 32px over a gradient from black to white is a large text needing 3:1, and its worst pixels
  // are near the grey, so the ratio is under 3 and the heading is the only one listed.
  const failures = await measureOf(
    '<div style="background:linear-gradient(180deg,#000,#fff);padding:60px 0">' +
      '<h2 id="lost" style="color:#808080;margin:0;font-size:32px;text-align:center">Lost in the grey</h2></div>',
  );
  expect(failures).toHaveLength(1);
  expect(failures[0]).toMatchObject({
    selector: 'h2#lost',
    text: 'Lost in the grey',
    colour: '#808080',
    required: 3,
  });
  expect(failures[0].ratio).toBeLessThan(3);
  expect(failures[0].pixel).toMatch(/^#[0-9a-f]{6}$/);
});

it('a dark heading over a pale gradient is not listed', async () => {
  // Expected: #111 at 32px over a gradient from #fff to #ddd is about 13:1 on its worst pixel, above 3:1: nothing listed.
  const failures = await measureOf(
    '<div style="background:linear-gradient(180deg,#fff,#ddd);padding:60px 0">' +
      '<h2 id="readable" style="color:#111;margin:0;font-size:32px;text-align:center">Dark on pale</h2></div>',
  );
  expect(failures).toEqual([]);
});
