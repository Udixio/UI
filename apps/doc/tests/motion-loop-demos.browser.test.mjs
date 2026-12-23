// Run against a built site: MOTION_BROWSERS=chromium MOTION_DOC_URL=http://localhost:4340 node --test tests/motion-loop-demos.browser.test.mjs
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
const VIEWPORT = { width: 1280, height: 900 };

/** The preview of one reading of a demo, on the loop page. */
const preview = (demo, framework) =>
  `.motion-usage[data-example="${demo}"] [data-example-panel][data-framework="${framework}"][data-view="preview"]`;

/** Brings a demo to the view, and waits until each of its bars carries an animation: the loops start once mounted. */
async function bringDemo(page, selector) {
  await page.locator(selector).first().scrollIntoViewIfNeeded();
  await page.waitForFunction((selector) => {
    const bars = [...document.querySelectorAll(`${selector} span`)];
    return (
      bars.length > 0 && bars.every((bar) => bar.getAnimations().length > 0)
    );
  }, selector);
  await page.waitForLoadState('networkidle');
}

/** The play states of the animations of each bar of a demo, in document order. */
function playStates(page, selector) {
  return page.evaluate(
    (selector) =>
      [...document.querySelectorAll(`${selector} span`)].map((bar) =>
        bar.getAnimations().map((animation) => animation.playState),
      ),
    selector,
  );
}

for (const name of browsers) {
  if (!Object.hasOwn(browserTypes, name))
    throw new Error(`Unknown MOTION_BROWSERS entry: ${name}`);
  const browserType = browserTypes[name];

  for (const framework of FRAMEWORKS) {
    test(`${name}: the equalizer in ${framework} is three loops that play with no control, at 800, 1100 and 1400 ms`, async () => {
      const browser = await browserType.launch();
      try {
        const page = await browser.newPage({ viewport: VIEWPORT });
        const pageErrors = [];
        page.on('pageerror', (error) => pageErrors.push(error.message));
        await page.goto(base + motionUrl('loop', framework), {
          waitUntil: 'load',
        });
        const selector = preview('motion-loop', framework);
        await bringDemo(page, selector);
        assert.deepEqual(await playStates(page, selector), [
          ['running'],
          ['running'],
          ['running'],
        ]);
        const durations = await page.evaluate(
          (selector) =>
            [...document.querySelectorAll(`${selector} span`)].map(
              (bar) => bar.getAnimations()[0].effect.getTiming().duration,
            ),
          selector,
        );
        assert.deepEqual(durations, [800, 1100, 1400]);
        assert.equal(
          await page.locator(selector).getByRole('button').count(),
          0,
          'the equalizer has a control',
        );
        assert.deepEqual(pageErrors, []);
      } finally {
        await browser.close();
      }
    });

    test(`${name}: the indeterminate bar in ${framework} is one loop that plays with no control`, async () => {
      const browser = await browserType.launch();
      try {
        const page = await browser.newPage({ viewport: VIEWPORT });
        const pageErrors = [];
        page.on('pageerror', (error) => pageErrors.push(error.message));
        await page.goto(base + motionUrl('loop', framework), {
          waitUntil: 'load',
        });
        const selector = preview('motion-loop-bar', framework);
        await bringDemo(page, selector);
        assert.deepEqual(await playStates(page, selector), [['running']]);
        assert.equal(
          await page.locator(selector).getByRole('button').count(),
          0,
          'the bar has a control',
        );
        assert.deepEqual(pageErrors, []);
      } finally {
        await browser.close();
      }
    });
  }
}
