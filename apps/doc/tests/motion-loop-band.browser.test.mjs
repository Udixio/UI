// Run against a built site: MOTION_BROWSERS=chromium MOTION_DOC_URL=http://localhost:4340 node --test tests/motion-loop-band.browser.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright';
import { motionUrl } from './motion-url.mjs';

const base = process.env.MOTION_DOC_URL ?? 'http://localhost:4322';
const browserTypes = { chromium, firefox, webkit };
const browsers = (process.env.MOTION_BROWSERS ?? 'chromium')
  .split(',')
  .map((name) => name.trim());
const FRAMEWORKS = ['react', 'angular', 'svelte', 'html'];
/** The cycle of the band in milliseconds: its timing in the examples. */
const CYCLE = 20000;
const VIEWPORT = { width: 1280, height: 900 };

/** Two frames: the code after them has seen the page painted once. */
const frames = (page) =>
  page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );

/** The preview of the band in one framework, on the loop page. */
const preview = (framework) =>
  `.motion-usage[data-example="motion-loop-band"] [data-example-panel][data-framework="${framework}"][data-view="preview"]`;

/** The track of the band: the element as wide as its two strips. */
const track = (framework) => `${preview(framework)} .w-max`;

/** Brings the band to the view, and waits until its loop runs: the loop starts once the component is mounted. */
async function bringBand(page, framework) {
  await page.locator(preview(framework)).first().scrollIntoViewIfNeeded();
  await page.waitForFunction(
    (selector) =>
      (document.querySelector(selector)?.getAnimations().length ?? 0) > 0,
    track(framework),
  );
  await page.waitForLoadState('networkidle');
  await frames(page);
}

/** The state of the band's loop: its play state, and how many animations its track runs. */
function loopState(page, selector) {
  return page.evaluate((selector) => {
    const track = document.querySelector(selector);
    const loop = track
      .getAnimations()
      .find((item) => item.effect.getTiming().iterations === Infinity);
    return {
      playState: loop?.playState ?? null,
      animations: track.getAnimations().length,
    };
  }, selector);
}

/** Waits until the band's loop is in this play state. */
function waitForPlayState(page, selector, playState) {
  return page.waitForFunction(
    ({ selector, playState }) =>
      document
        .querySelector(selector)
        ?.getAnimations()
        .find((item) => item.effect.getTiming().iterations === Infinity)
        ?.playState === playState,
    { selector, playState },
  );
}

/** Whether the band's pause control shows: a control under a hidden ancestor has no box. */
function controlShows(page, framework) {
  return page.evaluate((scope) => {
    const control = [
      ...document.querySelector(scope).querySelectorAll('button'),
    ].find((button) => /^(Pause|Play)$/.test(button.textContent.trim()));
    return control !== undefined && control.getClientRects().length > 0;
  }, preview(framework));
}

/** Clicks the band's control that has this label, in one framework's preview. */
function clickControl(page, framework, label) {
  return page.evaluate(
    ({ scope, label }) =>
      [...document.querySelector(scope).querySelectorAll('button')]
        .find((button) => button.textContent.trim() === label)
        .click(),
    { scope: preview(framework), label },
  );
}

/** The band as the page draws it, its loop held by the test: read at its start, a quarter of its cycle and its end. */
function measureBand({ selector, cycle }) {
  const track = document.querySelector(selector);
  const [strip, copy] = track.children;
  const animation = track
    .getAnimations()
    .find((item) => item.effect.getTiming().iterations === Infinity);
  if (animation === undefined) return null;
  animation.pause();
  const first = strip.querySelector('span');
  const copyFirst = copy.querySelector('span');
  const seek = (time) => {
    animation.currentTime = time;
    return {
      first: first.getBoundingClientRect().left,
      copyFirst: copyFirst.getBoundingClientRect().left,
    };
  };
  const start = seek(0);
  const quarter = seek(cycle * 0.25);
  const end = seek(cycle - 1);
  return {
    duration: animation.effect.getTiming().duration,
    width: track.getBoundingClientRect().width,
    clipWidth: track.parentElement.getBoundingClientRect().width,
    stripWidth: strip.getBoundingClientRect().width,
    copyWidth: copy.getBoundingClientRect().width,
    start,
    quarter,
    end,
    copyAria: copy.getAttribute('aria-hidden'),
    copyInert: copy.inert,
    stripAria: strip.getAttribute('aria-hidden'),
    stripInert: strip.inert,
  };
}

for (const name of browsers) {
  if (!Object.hasOwn(browserTypes, name))
    throw new Error(`Unknown MOTION_BROWSERS entry: ${name}`);
  const browserType = browserTypes[name];

  for (const framework of FRAMEWORKS) {
    test(`${name}: the band in ${framework} travels one strip over its cycle, joins at its seam, and its copy is hidden and inert`, async () => {
      const browser = await browserType.launch();
      try {
        const page = await browser.newPage({ viewport: VIEWPORT });
        await page.goto(base + motionUrl('loop', framework), {
          waitUntil: 'load',
        });
        await bringBand(page, framework);
        const band = await page.evaluate(measureBand, {
          selector: track(framework),
          cycle: CYCLE,
        });
        assert.ok(band !== null, 'the band has no loop animation');
        assert.equal(band.duration, CYCLE, 'the cycle is not the band timing');
        // The track is two strips wide: the copy starts one strip after the first, and the loop moves the track by half its width.
        assert.ok(
          Math.abs(band.copyWidth - band.stripWidth) < 1,
          'the copy is not as wide as the strip',
        );
        assert.ok(
          band.stripWidth >= band.clipWidth - 1,
          `the strip (${band.stripWidth}px) is narrower than the box that clips it (${band.clipWidth}px)`,
        );
        assert.ok(
          Math.abs(band.start.copyFirst - band.start.first - band.stripWidth) <
            1,
          'the copy does not follow the strip',
        );
        assert.ok(
          Math.abs(band.quarter.first - band.start.first + band.width / 8) < 1,
          'after a quarter of the cycle the band has not moved a quarter of its travel',
        );
        assert.ok(
          Math.abs(band.end.first - band.start.first + band.width / 2) < 1,
          'the band does not reach -50% of its track',
        );
        assert.ok(
          Math.abs(band.end.copyFirst - band.start.first) < 1,
          'the band jumps at its seam',
        );
        assert.equal(band.copyAria, 'true', 'the copy is not aria-hidden');
        assert.equal(band.copyInert, true, 'the copy is not inert');
        assert.equal(band.stripAria, null, 'the first strip is hidden');
        assert.equal(band.stripInert, false, 'the first strip is inert');
      } finally {
        await browser.close();
      }
    });

    test(`${name}: the band in ${framework} is one running loop, its pause control holds it, and its play control turns it again`, async () => {
      const browser = await browserType.launch();
      try {
        const page = await browser.newPage({ viewport: VIEWPORT });
        await page.goto(base + motionUrl('loop', framework), {
          waitUntil: 'load',
        });
        await bringBand(page, framework);
        const selector = track(framework);
        assert.deepEqual(
          await loopState(page, selector),
          { playState: 'running', animations: 1 },
          'the band is not one running loop before Pause',
        );
        assert.equal(
          await controlShows(page, framework),
          true,
          'the pause control is hidden under the default motion',
        );
        await clickControl(page, framework, 'Pause');
        await waitForPlayState(page, selector, 'paused');
        await clickControl(page, framework, 'Play');
        await waitForPlayState(page, selector, 'running');
      } finally {
        await browser.close();
      }
    });

    test(`${name}: the band in ${framework} under reduced motion has no loop, stays at its start, and its pause control is hidden`, async () => {
      const browser = await browserType.launch();
      try {
        const context = await browser.newContext({
          viewport: VIEWPORT,
          reducedMotion: 'reduce',
        });
        const page = await context.newPage();
        await page.goto(base + motionUrl('loop', framework), {
          waitUntil: 'load',
        });
        await page.locator(preview(framework)).first().scrollIntoViewIfNeeded();
        await page.waitForSelector(track(framework));
        await page.waitForLoadState('networkidle');
        await frames(page);
        const still = await page.evaluate((selector) => {
          const element = document.querySelector(selector);
          const style = getComputedStyle(element);
          return {
            animations: element.getAnimations().length,
            translate: style.translate,
            transform: style.transform,
          };
        }, track(framework));
        assert.equal(still.animations, 0, 'a loop plays under reduced motion');
        assert.equal(
          still.translate,
          'none',
          'the band is moved under reduced motion',
        );
        assert.equal(
          still.transform,
          'none',
          'the band is transformed under reduced motion',
        );
        assert.equal(
          await controlShows(page, framework),
          false,
          'the pause control shows under reduced motion',
        );
      } finally {
        await browser.close();
      }
    });

    test(`${name}: the band in ${framework} under the page reduce policy stops its loop, and its pause control is hidden`, async () => {
      const browser = await browserType.launch();
      try {
        const context = await browser.newContext({
          viewport: VIEWPORT,
          reducedMotion: 'no-preference',
        });
        const page = await context.newPage();
        await page.goto(base + motionUrl('loop', framework), {
          waitUntil: 'load',
        });
        await page.locator(preview(framework)).first().scrollIntoViewIfNeeded();
        await page.waitForSelector(track(framework));
        await page.waitForLoadState('networkidle');
        await waitForPlayState(page, track(framework), 'running');
        assert.equal(
          await controlShows(page, framework),
          true,
          'the pause control does not show before the page sets its policy',
        );
        await page.evaluate(() =>
          document.documentElement.setAttribute('data-motion-policy', 'reduce'),
        );
        await page.waitForFunction(
          (selector) =>
            document.querySelector(selector)?.getAnimations().length === 0,
          track(framework),
        );
        assert.equal(
          await controlShows(page, framework),
          false,
          'the pause control shows under the page reduce policy',
        );
      } finally {
        await browser.close();
      }
    });
  }
}
