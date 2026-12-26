// Run against a built site or a dev server: MOTION_BROWSERS=chromium MOTION_DOC_URL=http://localhost:4340 node --test tests/motion-recipe-scroll-steps.browser.test.mjs
// The scroll steps recipe: each step sets the state of its lane, whose motion plays to its end while the scroll is still, and back on the
// way back, also when the reader turns back while it plays; the box snaps to a step; and under reduced motion each lane shows at once.
// Every reading is tested.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright';

const base = process.env.MOTION_DOC_URL ?? 'http://localhost:4322';
const browserTypes = { chromium, firefox, webkit };
const browsers = (process.env.MOTION_BROWSERS ?? 'chromium')
  .split(',')
  .map((name) => name.trim());
const FRAMEWORKS = ['react', 'angular', 'svelte', 'html'];
const VIEWPORT = { width: 1280, height: 800 };
/** The first lane alone, the first two, then all of them: what the picture shows at rest on each step. */
const AT_STEP = [
  [1, 0, 0],
  [1, 1, 0],
  [1, 1, 1],
];

const boxOf = (page) => page.getByRole('region', { name: 'Build a mix' });

/** Opens the recipe, with its box in view and its reading hydrated: the first step is then reached, and its lane is in. */
async function open(page, framework) {
  await page.goto(`${base}/${framework}/motion/recipes/scroll-steps`, {
    waitUntil: 'load',
    timeout: 240000,
  });
  await boxOf(page).scrollIntoViewIfNeeded({ timeout: 60000 });
  await lanesAre(page, AT_STEP[0]);
}

/** Waits until the opacity of each lane is the one expected, with no scroll in between. */
async function lanesAre(page, expected) {
  const box = await boxOf(page).elementHandle({ timeout: 60000 });
  await page.waitForFunction(
    ([element, wanted]) =>
      [...element.firstElementChild.children].every(
        (lane, index) =>
          Number(getComputedStyle(lane).opacity) === wanted[index],
      ),
    [box, expected],
    { timeout: 60000 },
  );
}

/** Scrolls the box to an offset, as a script does: the browser snaps it. */
const scrollBox = (page, top) =>
  boxOf(page).evaluate((element, y) => element.scrollTo(0, y), top);

/** Scrolls the box, and reads the opacity of the last lane at each frame of the second after it. */
const opacitiesAfterScroll = (page, top) =>
  boxOf(page).evaluate(async (element, y) => {
    const lane = element.firstElementChild.lastElementChild;
    const seen = [];
    element.scrollTo(0, y);
    const end = performance.now() + 1000;
    while (performance.now() < end) {
      await new Promise(requestAnimationFrame);
      seen.push(Number(getComputedStyle(lane).opacity));
    }
    return seen;
  }, top);

/** Goes to the second step and, as soon as its lane is seen half-way, back to the first: the opacity it turned at, and the ones after. */
const turnBack = (page) =>
  boxOf(page).evaluate(async (element) => {
    const lane = element.firstElementChild.children[1];
    const opacity = () => Number(getComputedStyle(lane).opacity);
    const frame = () => new Promise(requestAnimationFrame);
    element.scrollTo(0, 192);
    while (opacity() === 0) await frame();
    const turned = opacity();
    element.scrollTo(0, 0);
    const after = [];
    while (after.length < 60) {
      await frame();
      after.push(opacity());
    }
    return { turned, after };
  });

for (const browserName of browsers) {
  const browserType = browserTypes[browserName];
  assert.ok(browserType, `unknown browser "${browserName}"`);

  for (const framework of FRAMEWORKS) {
    test(`${browserName} ${framework}: each step plays its lane to its end, and backwards on the way back`, async (t) => {
      const browser = await browserType.launch();
      t.after(() => browser.close());
      const page = await browser.newPage({ viewport: VIEWPORT });
      await open(page, framework);
      for (const step of [1, 2, 1, 0, 2, 0]) {
        await scrollBox(page, step * 192);
        await lanesAre(page, AT_STEP[step]);
      }
    });

    test(`${browserName} ${framework}: a reader who turns back while a lane moves turns it back from where it is`, async (t) => {
      const browser = await browserType.launch();
      t.after(() => browser.close());
      const page = await browser.newPage({ viewport: VIEWPORT });
      await open(page, framework);
      const read = await turnBack(page);
      assert.ok(read.turned > 0 && read.turned < 1, 'it turns half-way');
      assert.ok(
        read.after.every((value, index) => {
          const before = index === 0 ? read.turned : read.after[index - 1];
          return Math.abs(value - before) < 0.6;
        }),
        `it never jumps: ${read.after}`,
      );
      await lanesAre(page, AT_STEP[0]);
    });

    test(`${browserName} ${framework}: a scroll that stops between two steps comes to rest on one`, async (t) => {
      const browser = await browserType.launch();
      t.after(() => browser.close());
      const page = await browser.newPage({ viewport: VIEWPORT });
      await open(page, framework);
      await scrollBox(page, 150);
      await lanesAre(page, AT_STEP[1]);
      assert.equal(await boxOf(page).evaluate((el) => el.scrollTop), 192);
    });
  }

  test(`${browserName}: a box already scrolled to its last step when the page starts shows every lane`, async (t) => {
    const browser = await browserType.launch();
    t.after(() => browser.close());
    const page = await browser.newPage({ viewport: VIEWPORT });
    await page.goto(`${base}/react/motion/recipes/scroll-steps`, {
      waitUntil: 'load',
      timeout: 240000,
    });
    // The example starts once it is in view: the box is scrolled before.
    await scrollBox(page, 384);
    await boxOf(page).scrollIntoViewIfNeeded({ timeout: 60000 });
    await lanesAre(page, AT_STEP[2]);
  });

  test(`${browserName}: under reduced motion each lane shows, and leaves, at once`, async (t) => {
    const browser = await browserType.launch();
    t.after(() => browser.close());
    const context = await browser.newContext({
      viewport: VIEWPORT,
      reducedMotion: 'reduce',
    });
    const page = await context.newPage();
    await open(page, 'react');
    for (const step of [2, 0]) {
      const seen = await opacitiesAfterScroll(page, step * 192);
      assert.ok(
        seen.every((value) => value === 0 || value === 1),
        `no value in between: ${seen}`,
      );
      await lanesAre(page, AT_STEP[step]);
    }
  });
}
