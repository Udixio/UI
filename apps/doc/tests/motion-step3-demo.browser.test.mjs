// The demo page of the motion slice at step 3/8 (spec §9, §9.1, §9.5, §9.6): its sections and bar, the bar's policy and scale, the
// live line of the slice in both readings, the section tabs, and the narrow layout. Chromium is enough: the page is checked, not the
// engine. Run against the site: MOTION_DOC_URL=http://localhost:4330 node --test --test-concurrency=1 tests/motion-step3-demo.browser.test.mjs
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.env.MOTION_DOC_URL ?? 'http://localhost:4322';
const PAGE = '/motion/fixtures/step3-slice';
const SECTIONS = ['slice', 'spring', 'html-writing', 'scale'];
/** The top claim of a card under the pointer, pressed: the press (7) over the hover (5). */
const PRESSED = 'scale: press (7) over hover (5)';
const HOVERED = 'scale: hover (5)';
const AT_REST = 'scale: at rest';

/** Waits for the islands of the page to hydrate. */
async function settle(page) {
  await page.waitForFunction(
    () => document.querySelectorAll('astro-island[ssr]').length === 0,
    null,
    { timeout: 60000 },
  );
  await page.waitForTimeout(300);
}

/** Waits until the text of an element is the expected one, and returns it. */
async function textOf(page, selector, expected) {
  await page
    .waitForFunction(
      ([sel, text]) => document.querySelector(sel)?.textContent === text,
      [selector, expected],
      { timeout: 3000 },
    )
    .catch(() => {});
  return page.locator(selector).textContent();
}

describe('the step 3/8 demo page, in chromium', () => {
  let browser;
  let page;
  const errors = [];

  before(async () => {
    browser = await chromium.launch();
    page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(`${base}${PAGE}`, { waitUntil: 'load' });
    await settle(page);
  });

  after(async () => {
    await browser?.close();
  });

  it('the page has its four sections, in order, and a bar with Reduced motion and Speed', async () => {
    for (const id of SECTIONS) {
      assert.equal(
        await page.locator(`section#${id}`).count(),
        1,
        `section #${id}`,
      );
    }
    assert.ok(
      await page.getByRole('switch', { name: 'Reduced motion' }).isVisible(),
    );
    assert.ok(await page.getByRole('slider', { name: /Speed/ }).isVisible());
    assert.ok(
      await page.getByRole('tab', { name: 'The scale' }).isVisible(),
      'the section tabs from md up',
    );
  });

  it('the bar: Reduced motion sets the policy on the document, and Speed sets the time factor on main', async () => {
    const reduced = page.getByRole('switch', { name: 'Reduced motion' });
    await reduced.click();
    assert.equal(
      await page.evaluate(() =>
        document.documentElement.getAttribute('data-motion-policy'),
      ),
      'reduce',
    );
    await reduced.click();
    assert.equal(
      await page.evaluate(() =>
        document.documentElement.hasAttribute('data-motion-policy'),
      ),
      false,
    );

    const speed = page.getByRole('slider', { name: /Speed/ });
    await speed.focus();
    await page.keyboard.press('End');
    assert.equal(
      await page.evaluate(() =>
        document
          .querySelector('main')
          .style.getPropertyValue('--udx-motion-scale'),
      ),
      '4',
      'the last stop, 4, is the time factor of main',
    );
    await page.keyboard.press('Home');
    assert.equal(
      await page.evaluate(() =>
        document
          .querySelector('main')
          .style.getPropertyValue('--udx-motion-scale'),
      ),
      '0',
      'the first stop, 0, is the time factor of main',
    );
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    assert.equal(
      await page.evaluate(() =>
        document
          .querySelector('main')
          .style.getPropertyValue('--udx-motion-scale'),
      ),
      '1',
      'three steps up from 0 is the stop 1',
    );
  });

  it('the live line of the React card names the top claim: a press over a hover', async () => {
    const card = page.locator('#step3-react-panel article').first();
    await card.hover();
    assert.equal(await textOf(page, '#step3-react-live', HOVERED), HOVERED);
    await page.mouse.down();
    assert.equal(await textOf(page, '#step3-react-live', PRESSED), PRESSED);
    await page.mouse.up();
    await page.mouse.move(0, 0);
    assert.equal(await textOf(page, '#step3-react-live', AT_REST), AT_REST);
  });

  it('the live line of the HTML card names the top claim: a press over a hover', async () => {
    const card = page.locator('#step3-html-panel article').first();
    await card.hover();
    assert.equal(await textOf(page, '#step3-html-live', HOVERED), HOVERED);
    await page.mouse.down();
    assert.equal(await textOf(page, '#step3-html-live', PRESSED), PRESSED);
    await page.mouse.up();
    await page.mouse.move(0, 0);
    assert.equal(await textOf(page, '#step3-html-live', AT_REST), AT_REST);
  });

  it('the section tabs scroll to their section, and the tab of the section in view is selected', async () => {
    await page.getByRole('tab', { name: 'The spring' }).click();
    // A section's scroll margin is 96 px (scroll-mt-24): its top lands there.
    await page.waitForFunction(
      () =>
        Math.abs(
          document.getElementById('spring').getBoundingClientRect().top - 96,
        ) < 24,
      null,
      { timeout: 5000 },
    );
    assert.equal(
      await page
        .getByRole('tab', { name: 'The spring' })
        .getAttribute('aria-selected'),
      'true',
    );
  });

  it('the page raises no error', () => {
    assert.deepEqual(errors, []);
  });
});

describe('the step 3/8 demo page: the bar stays at the top of the viewport', () => {
  it('the bar is at the top of the viewport after the page scrolls', async () => {
    const browser = await chromium.launch();
    const page = await browser.newPage({
      viewport: { width: 1280, height: 900 },
    });
    await page.goto(`${base}${PAGE}`, { waitUntil: 'load' });
    await settle(page);
    await page.evaluate(() => window.scrollTo(0, 900));
    await page.waitForTimeout(300);
    const top = await page
      .getByRole('switch', { name: 'Reduced motion' })
      .evaluate(
        (element) => element.closest('.sticky').getBoundingClientRect().top,
      );
    await browser.close();
    assert.ok(Math.abs(top) < 1, `the bar is ${top} px from the top`);
  });
});

describe('the step 3/8 demo page at 375 px', () => {
  let browser;
  let page;

  before(async () => {
    browser = await chromium.launch();
    page = await browser.newPage({ viewport: { width: 375, height: 800 } });
    await page.goto(`${base}${PAGE}`, { waitUntil: 'load' });
    await settle(page);
  });

  after(async () => {
    await browser?.close();
  });

  it('the bar is one row with the switch and the slider; the section tabs are not shown', async () => {
    const bar = page
      .getByRole('switch')
      .locator('xpath=ancestor::div[contains(@class,"sticky")][1]');
    const box = await bar.boundingBox();
    assert.ok(box.height < 96, `the bar is ${box.height} px high`);
    assert.equal(
      await page.getByRole('tab', { name: 'The scale' }).isVisible(),
      false,
    );
    assert.ok(await page.getByRole('slider', { name: /Speed/ }).isVisible());
  });

  it('section 1/4 shows one column at a time, chosen by its tabs', async () => {
    const html = page.locator('[data-slice-columns] > div').nth(0);
    const react = page.locator('[data-slice-columns] > div').nth(1);
    assert.ok(await html.isVisible());
    assert.equal(await react.isVisible(), false);
    await page.locator('#slice').getByRole('tab', { name: 'React' }).click();
    assert.equal(await html.isVisible(), false);
    assert.ok(await react.isVisible());
  });

  it('the page does not scroll sideways', async () => {
    const width = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    assert.ok(width <= 375, `the page is ${width} px wide`);
  });
});
