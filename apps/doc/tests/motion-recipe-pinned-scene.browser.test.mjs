// Run against a built site or a dev server: MOTION_BROWSERS=chromium MOTION_DOC_URL=http://localhost:4340 node --test tests/motion-recipe-pinned-scene.browser.test.mjs
// The pinned scene recipe: the stage stays on screen while the page scrolls past its frame, each piece moves in on its own
// third of the pin's travel, forwards and backwards, after a resize, and at rest under reduced motion. Every reading is tested.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright';

const base = process.env.MOTION_DOC_URL ?? 'http://localhost:4322';
const browserTypes = { chromium, firefox, webkit };
const browsers = (process.env.MOTION_BROWSERS ?? 'chromium')
  .split(',')
  .map((name) => name.trim());
const FRAMEWORKS = ['react', 'angular', 'svelte', 'html'];
const PIECES = ['Chapter one', 'Chapter two', 'Chapter three'];
const VIEWPORT = { width: 1280, height: 800 };
const NARROW = { width: 800, height: 800 };

/**
 * The frame's document top and the pin's travel (the frame's height less the stage's), in px: the stage is the first piece's
 * parent and the frame is the stage's parent in every reading.
 */
const frameBox = (page) =>
  page.evaluate((text) => {
    const piece = [...document.querySelectorAll('p')].find((p) =>
      p.textContent.includes(text),
    );
    const stage = piece.parentElement;
    const frame = stage.parentElement;
    return {
      top: frame.getBoundingClientRect().top + window.scrollY,
      travel:
        frame.getBoundingClientRect().height -
        stage.getBoundingClientRect().height,
    };
  }, PIECES[0]);

/** The opacity of each piece, and the top of its stage: a sticky stage keeps its top at the top of the screen. */
const readPieces = (page) =>
  page.evaluate(
    (texts) =>
      texts.map((text) => {
        const piece = [...document.querySelectorAll('p')].find((p) =>
          p.textContent.includes(text),
        );
        return {
          opacity: Number(getComputedStyle(piece).opacity),
          stageTop: piece.parentElement.getBoundingClientRect().top,
        };
      }),
    PIECES,
  );

/** Scrolls to an offset from the frame's top, and waits for the scroll motions to follow it. */
async function scrollTo(page, top, offset) {
  await page.evaluate((y) => window.scrollTo(0, y), top + offset);
  await page.waitForTimeout(400);
}

/** Waits for the reading to be in the page, with its pieces, after the first scroll that starts it. */
async function open(page, url) {
  await page.goto(url, { waitUntil: 'load', timeout: 240000 });
  // The React, Angular and Svelte readings hydrate once they are in view.
  await page.evaluate(() => window.scrollTo(0, 700));
  await page.waitForFunction(
    (text) =>
      [...document.querySelectorAll('p')].some((p) =>
        p.textContent.includes(text),
      ),
    PIECES[0],
    { timeout: 60000 },
  );
}

/**
 * The state of the scene at a fraction of its travel: the first third of it plays piece one, so at a sixth piece one is part
 * way in and piece three has not started; at the end of the travel every piece is in place.
 */
async function assertAt(page, { top, travel }, fraction, label) {
  await scrollTo(page, top, travel * fraction);
  const pieces = await readPieces(page);
  if (fraction === 0) {
    assert.ok(
      pieces[0].opacity < 0.05,
      `${label}: piece one hidden before the frame, got ${pieces[0].opacity}`,
    );
  } else if (fraction === 1) {
    assert.ok(
      pieces.every((piece) => piece.opacity > 0.95),
      `${label}: every piece in place at the end, got ${JSON.stringify(pieces)}`,
    );
  } else {
    assert.ok(
      Math.abs(pieces[0].stageTop) < 2,
      `${label}: the stage is pinned at the top of the screen, got ${pieces[0].stageTop}`,
    );
    assert.ok(
      pieces[0].opacity > 0.05 && pieces[0].opacity < 0.95,
      `${label}: piece one is part way in, got ${pieces[0].opacity}`,
    );
    assert.ok(
      pieces[2].opacity < 0.05,
      `${label}: piece three has not started, got ${pieces[2].opacity}`,
    );
  }
}

for (const browserName of browsers) {
  const browserType = browserTypes[browserName];
  assert.ok(browserType, `unknown browser "${browserName}"`);

  for (const framework of FRAMEWORKS) {
    test(`${browserName} ${framework}: the pieces follow the scroll forwards and backwards, and the stage stays on screen`, async (t) => {
      const browser = await browserType.launch();
      t.after(() => browser.close());
      const page = await browser.newPage({ viewport: VIEWPORT });
      await open(page, `${base}/${framework}/motion/recipes/pinned-scene`);
      const box = await frameBox(page);

      await assertAt(page, box, 0, 'start');
      await assertAt(page, box, 1, 'end');
      await assertAt(page, box, 1 / 6, 'middle');
      await assertAt(page, box, 0, 'back to the start');
      await browser.close();
    });

    test(`${browserName} ${framework}: after a resize the pieces follow the new layout, forwards and backwards`, async (t) => {
      const browser = await browserType.launch();
      t.after(() => browser.close());
      const page = await browser.newPage({ viewport: VIEWPORT });
      await open(page, `${base}/${framework}/motion/recipes/pinned-scene`);

      // The prose above the frame reflows on a narrower screen, so the frame moves: its ranges must follow it.
      await page.setViewportSize(NARROW);
      await page.waitForTimeout(400);
      const narrow = await frameBox(page);
      await assertAt(page, narrow, 1, 'narrow, end');
      await assertAt(page, narrow, 1 / 6, 'narrow, middle');
      await assertAt(page, narrow, 0, 'narrow, back to the start');

      await page.setViewportSize(VIEWPORT);
      await page.waitForTimeout(400);
      const wide = await frameBox(page);
      await assertAt(page, wide, 1, 'wide again, end');
      await assertAt(page, wide, 1 / 6, 'wide again, middle');
      await browser.close();
    });
  }

  test(`${browserName}: under reduced motion the pieces stay at rest`, async (t) => {
    const browser = await browserType.launch();
    t.after(() => browser.close());
    const context = await browser.newContext({
      viewport: VIEWPORT,
      reducedMotion: 'reduce',
    });
    const page = await context.newPage();
    await open(page, `${base}/react/motion/recipes/pinned-scene`);
    const box = await frameBox(page);
    await scrollTo(page, box.top, box.travel / 6);
    const pieces = await readPieces(page);
    assert.ok(
      pieces.every((piece) => piece.opacity > 0.95),
      `the pieces are at rest, got ${JSON.stringify(pieces)}`,
    );
    await browser.close();
  });
}
