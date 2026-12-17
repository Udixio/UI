// The page session's emulation of a phone's pointer, in a real browser (no project, no dev server).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from '../../design-agent-step0/scripts/capture.mjs';
import { emulateTouch, usualHeightOf, viewportFor } from './page-session.mjs';

// Opens a blank page at width with the pointer it has by default, calls callback(page) and closes the browser.
async function withPage(width, callback) {
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({
      viewport: { width, height: 800 },
    });
    const page = await context.newPage();
    await page.goto('about:blank');
    return await callback(page);
  } finally {
    await browser.close();
  }
}

const pointerOf = (page) =>
  page.evaluate(() => ({
    coarse: matchMedia('(pointer: coarse)').matches,
    fine: matchMedia('(pointer: fine)').matches,
  }));

test('a phone width gets a coarse pointer, a desktop width keeps its fine one', async () => {
  const phone = await withPage(390, async (page) => {
    await emulateTouch(page, 390);
    return pointerOf(page);
  });
  assert.deepEqual(phone, { coarse: true, fine: false });
  const desktop = await withPage(1440, async (page) => {
    await emulateTouch(page, 1440);
    return pointerOf(page);
  });
  assert.deepEqual(desktop, { coarse: false, fine: true });
});

test('the viewport of a width is its usual height when the table has one, the phone or desktop height otherwise', () => {
  assert.deepEqual(viewportFor(1024), { width: 1024, height: 768 });
  assert.deepEqual(viewportFor(1280), { width: 1280, height: 800 });
  assert.deepEqual(viewportFor(1440), { width: 1440, height: 900 });
  assert.deepEqual(viewportFor(390), { width: 390, height: 844 });
  assert.equal(usualHeightOf(1023), null);
  assert.deepEqual(viewportFor(1100), { width: 1100, height: 900 });
  assert.deepEqual(viewportFor(500), { width: 500, height: 844 });
});
