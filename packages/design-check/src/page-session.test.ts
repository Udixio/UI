// The page session's viewport of each width, the section values of the command line, and the emulation of a phone's
// pointer, in a real browser (no project, no server).
import assert from 'node:assert/strict';
import { afterAll, beforeAll, it } from 'vitest';
import type { Browser, Page } from 'playwright-core';
import {
  emulateTouch,
  parseSectionSpec,
  usualHeightOf,
  viewportFor,
} from './page-session';
import { launchBrowser } from './test-support/browser';

let browser: Browser;

beforeAll(async () => {
  browser = await launchBrowser();
});

afterAll(async () => {
  await browser.close();
});

// Opens a blank page at width with the pointer it has by default and calls callback(page); its context is closed after.
async function withPage<T>(
  width: number,
  callback: (page: Page) => Promise<T>,
): Promise<T> {
  const context = await browser.newContext({
    viewport: { width, height: 800 },
  });
  try {
    const page = await context.newPage();
    await page.goto('about:blank');
    return await callback(page);
  } finally {
    await context.close();
  }
}

const pointerOf = (page: Page) =>
  page.evaluate(() => ({
    coarse: matchMedia('(pointer: coarse)').matches,
    fine: matchMedia('(pointer: fine)').matches,
  }));

it('the viewport of a width is its usual height when the table has one, the phone or desktop height otherwise', () => {
  assert.deepEqual(viewportFor(1024), { width: 1024, height: 768 });
  assert.deepEqual(viewportFor(1280), { width: 1280, height: 800 });
  assert.deepEqual(viewportFor(1440), { width: 1440, height: 900 });
  assert.deepEqual(viewportFor(390), { width: 390, height: 844 });
  assert.equal(usualHeightOf(1023), null);
  assert.deepEqual(viewportFor(1100), { width: 1100, height: 900 });
  assert.deepEqual(viewportFor(500), { width: 500, height: 844 });
});

it('a --section value is a number for a 1-based index and a CSS selector otherwise', () => {
  assert.equal(parseSectionSpec('3'), 3);
  assert.equal(parseSectionSpec('main > .hero'), 'main > .hero');
  assert.equal(parseSectionSpec('2nd'), '2nd');
});

it('a phone width gets a coarse pointer, a desktop width keeps its fine one', async () => {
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
