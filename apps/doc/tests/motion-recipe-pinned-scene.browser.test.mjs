// Run against a built site or a dev server: MOTION_BROWSERS=chromium MOTION_DOC_URL=http://localhost:4340 node --test tests/motion-recipe-pinned-scene.browser.test.mjs
// The pinned scene recipe: the stage stays on screen while the page scrolls past its frame, each piece moves in on its own
// stretch of the scroll, forwards and backwards, and at rest under reduced motion. Every reading is tested.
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

/** The document top of the scene's frame: the stage's parent, found from the first piece. */
const frameTop = (page) =>
  page.evaluate((text) => {
    const piece = [...document.querySelectorAll('p')].find((p) =>
      p.textContent.includes(text),
    );
    const frame = piece.parentElement.parentElement;
    return frame.getBoundingClientRect().top + window.scrollY;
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

for (const browserName of browsers) {
  const browserType = browserTypes[browserName];
  assert.ok(browserType, `unknown browser "${browserName}"`);

  for (const framework of FRAMEWORKS) {
    test(`${browserName} ${framework}: the pieces follow the scroll forwards and backwards, and the stage stays on screen`, async (t) => {
      const browser = await browserType.launch();
      t.after(() => browser.close());
      const page = await browser.newPage({ viewport: VIEWPORT });
      await page.goto(`${base}/${framework}/motion/recipes/pinned-scene`, {
        waitUntil: 'load',
        timeout: 240000,
      });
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
      const top = await frameTop(page);

      await scrollTo(page, top, 0);
      let pieces = await readPieces(page);
      assert.ok(
        pieces[0].opacity < 0.05,
        `piece one hidden before the frame, got ${pieces[0].opacity}`,
      );

      await scrollTo(page, top, 900);
      pieces = await readPieces(page);
      assert.ok(
        pieces.every((piece) => piece.opacity > 0.95),
        `every piece in place at the end, got ${JSON.stringify(pieces)}`,
      );

      await scrollTo(page, top, 300);
      pieces = await readPieces(page);
      assert.ok(
        Math.abs(pieces[0].stageTop) < 2,
        `the stage is pinned at the top of the screen, got ${pieces[0].stageTop}`,
      );
      assert.ok(
        pieces[0].opacity > 0.05 && pieces[0].opacity < 0.95,
        `piece one is part way in, got ${pieces[0].opacity}`,
      );
      assert.ok(
        pieces[2].opacity < 0.05,
        `piece three has not started, got ${pieces[2].opacity}`,
      );

      await scrollTo(page, top, 0);
      pieces = await readPieces(page);
      assert.ok(
        pieces[0].opacity < 0.05,
        `piece one goes back out when the page scrolls back, got ${pieces[0].opacity}`,
      );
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
    await page.goto(`${base}/react/motion/recipes/pinned-scene`, {
      waitUntil: 'load',
      timeout: 240000,
    });
    await page.evaluate(() => window.scrollTo(0, 700));
    await page.waitForFunction(
      (text) =>
        [...document.querySelectorAll('p')].some((p) =>
          p.textContent.includes(text),
        ),
      PIECES[0],
      { timeout: 60000 },
    );
    const top = await frameTop(page);
    await scrollTo(page, top, 300);
    const pieces = await readPieces(page);
    assert.ok(
      pieces.every((piece) => piece.opacity > 0.95),
      `the pieces are at rest, got ${JSON.stringify(pieces)}`,
    );
    await browser.close();
  });
}
