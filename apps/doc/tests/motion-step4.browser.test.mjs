// The step 4/8 fixture (spec §8.2, D3): five figures, each with a curve after its replay, the replacement sentence under reduced
// motion, the x curve of the first figure unmoved by a hover, and the page in neither the navigation nor the sitemap.
// Run against the site: MOTION_DOC_URL=http://localhost:4322 node --test tests/motion-step4.browser.test.mjs
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.env.MOTION_DOC_URL ?? 'http://localhost:4322';
const PAGE = '/motion/fixtures/step4';
const FIGURES = ['axes', 'timing-by', 'keyframes', 'iterations', 'spring'];
const REDUCED =
  'Reduced motion is on: a state is applied and given back at once';

let browser;

before(async () => {
  browser = await chromium.launch();
});

after(async () => {
  await browser?.close();
});

/** Scrolls to a locator, and waits until the island it sits in has hydrated: a client:visible island hydrates in view. */
async function hydratedAt(page, locator) {
  await locator.scrollIntoViewIfNeeded();
  const handle = await locator.elementHandle();
  await page.waitForFunction(
    (element) => {
      const island = element.closest('astro-island');
      return island !== null && !island.hasAttribute('ssr');
    },
    handle,
    { timeout: 30000 },
  );
  await page.waitForTimeout(200);
}

/** The points of the curves of a figure, one per trace, and how many of them have a curve. */
function curvesOf(figure) {
  return figure.evaluate((element) =>
    [...element.querySelectorAll('polyline')].map(
      (polyline) => polyline.getAttribute('points') ?? '',
    ),
  );
}

/** Plays the figure's replay, then waits until no trace of it is still moving. */
async function replayFigure(page, figure) {
  await figure.getByRole('button', { name: 'Replay' }).click();
  await page.waitForTimeout(3000);
}

describe('the step 4/8 fixture', () => {
  it('shows five figures, each with a curve after its replay', async () => {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 900 },
    });
    try {
      await page.goto(base + PAGE);
      const figures = page.locator('[data-step4-figure]');
      assert.equal(await figures.count(), FIGURES.length);
      for (const id of FIGURES) {
        const figure = page.locator(`[data-step4-figure="${id}"]`);
        await hydratedAt(page, figure);
        await replayFigure(page, figure);
        const curves = await curvesOf(figure);
        assert.ok(curves.length > 0, `${id} has a trace`);
        assert.ok(
          curves.some((points) => points.split(' ').length > 3),
          `${id} has a curve after its replay`,
        );
      }
    } finally {
      await page.close();
    }
  });

  it('shows the replacement sentence in place of each curve under reduced motion', async () => {
    const context = await browser.newContext({
      reducedMotion: 'reduce',
      viewport: { width: 375, height: 800 },
    });
    const page = await context.newPage();
    try {
      await page.goto(base + PAGE);
      for (const id of FIGURES) {
        const figure = page.locator(`[data-step4-figure="${id}"]`);
        await hydratedAt(page, figure);
        assert.equal(
          await figure.locator('svg').count(),
          0,
          `${id} draws no curve`,
        );
        assert.ok(
          (await figure.textContent()).includes(REDUCED),
          `${id} shows the reduced sentence`,
        );
      }
    } finally {
      await context.close();
    }
  });

  it('does not move the x curve of the first figure at the hover marks', async () => {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 900 },
    });
    try {
      await page.goto(base + PAGE);
      const figure = page.locator('[data-step4-figure="axes"]');
      await hydratedAt(page, figure);
      await replayFigure(page, figure);
      const [xBefore] = await curvesOf(figure);
      const card = figure.locator('[data-step4-target="axes"]');
      await card.hover();
      await page.waitForTimeout(900);
      await page.mouse.move(0, 0);
      await page.waitForTimeout(900);
      const [xAfter, yAfter] = await curvesOf(figure);
      assert.equal(xAfter, xBefore, 'the x curve is unchanged by the hover');
      assert.ok(yAfter.split(' ').length > 3, 'the y curve records the hover');
    } finally {
      await page.close();
    }
  });

  it('is in neither the navigation nor the sitemap', async () => {
    const page = await browser.newPage();
    try {
      await page.goto(base + '/motion/');
      const links = await page.$$eval('a[href]', (anchors) =>
        anchors.map((anchor) => anchor.getAttribute('href')),
      );
      assert.ok(!links.some((href) => href?.includes('fixtures/step4')));
    } finally {
      await page.close();
    }
    const sitemap = await fetch(base + '/sitemap-0.xml');
    if (sitemap.ok)
      assert.ok(!(await sitemap.text()).includes('/motion/fixtures/'));
  });
});
