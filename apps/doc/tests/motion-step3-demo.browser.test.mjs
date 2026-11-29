// The demo page of the motion slice at step 3/8 (spec §9, §9.1, §9.5, §9.6 with its corrections after the first build): the sections
// and the bar (two rows from md up), the bar's policy and scale, the list of section 1/4 and its source, the live line of the slice in
// both readings, the section tabs, and the narrow layout. Chromium is enough: the page is checked, not the engine. Run against the
// site: MOTION_DOC_URL=http://localhost:4330 node --test --test-concurrency=1 tests/motion-step3-demo.browser.test.mjs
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
/** The list of section 1/4: a pane of h-80, five cards at the start. */
const PANE_PX = 320;
const CARDS_AT_START = 5;
const HINT = 'Scroll the list: each image drifts.';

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

/** The scale of the section's sticky bar at the current viewport, read from the page. */
function barGeometry(page) {
  return page.evaluate(() => {
    const bar = document
      .querySelector('#step3-reduced-label')
      .closest('.sticky');
    const switchRow = bar
      .querySelector('[role="switch"]')
      .getBoundingClientRect();
    const tabs = bar.querySelector('[role="tablist"]');
    const tabsBox = tabs?.getBoundingClientRect();
    const barBox = bar.getBoundingClientRect();
    return {
      classes: bar.className,
      switchBottom: switchRow.bottom,
      tabsTop: tabsBox?.top ?? null,
      tabsWidth: tabsBox?.width ?? 0,
      barWidth: barBox.width,
      barBottom: barBox.bottom,
      tabsScrollable: tabs ? tabs.scrollWidth > tabs.clientWidth : false,
    };
  });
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

  it('the bar is two rows from md up: the switch and the slider, then the section tabs at full width, not scrollable', async () => {
    const bar = await barGeometry(page);
    assert.ok(
      bar.classes.split(' ').includes('bg-surface'),
      'the bar is bg-surface',
    );
    assert.ok(
      bar.tabsTop >= bar.switchBottom,
      'the tabs are on a row below the switch',
    );
    assert.ok(
      bar.tabsWidth >= bar.barWidth - 60,
      `the tabs span the bar (${bar.tabsWidth} of ${bar.barWidth} px)`,
    );
    assert.equal(bar.tabsScrollable, false, 'the tabs do not scroll');
  });

  it('a section starts below the bar: its scroll margin is scroll-mt-36 (144 px)', async () => {
    for (const id of SECTIONS) {
      assert.equal(
        await page.evaluate(
          (sectionId) =>
            getComputedStyle(document.getElementById(sectionId))
              .scrollMarginTop,
          id,
        ),
        '144px',
        `#${id}`,
      );
    }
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

  it('the list of section 1/4 is a scrolling pane of five cards, 320 px high, with a fade at its foot and a hint beside the buttons', async () => {
    for (const pane of ['#step3-html-panel', '#step3-react-panel']) {
      const box = await page.locator(pane).boundingBox();
      assert.equal(box.height, PANE_PX, `${pane} is h-80`);
      assert.equal(
        await page.locator(`${pane} article`).count(),
        CARDS_AT_START,
        `${pane} starts with five cards`,
      );
      const overflows = await page
        .locator(pane)
        .evaluate((el) => el.scrollHeight > el.clientHeight);
      assert.ok(overflows, `${pane} scrolls`);
      const fade = await page
        .locator(`${pane} > [aria-hidden="true"]`)
        .evaluate((el) => {
          const style = getComputedStyle(el);
          return {
            isLast: el === el.parentElement.lastElementChild,
            pointerEvents: style.pointerEvents,
            position: style.position,
            height: el.getBoundingClientRect().height,
          };
        });
      assert.ok(fade.isLast, `${pane}: the fade is its last child`);
      assert.equal(fade.pointerEvents, 'none');
      assert.equal(fade.position, 'sticky');
      assert.equal(fade.height, 40, 'the fade is h-10');
    }
    assert.equal(
      await page
        .locator('[data-column] p.text-body-small', { hasText: HINT })
        .count(),
      2,
      'one hint line per column',
    );
  });

  it('the source of each column is closed by default, and opens at its full height', async () => {
    for (const id of ['html', 'react']) {
      const source = `#step3-${id}-source`;
      const toggle = page.locator(`[aria-controls="step3-${id}-source"]`);
      assert.equal(
        await page.locator(source).isHidden(),
        true,
        `${source} closed`,
      );
      assert.equal(await toggle.textContent(), 'Show source');
      await toggle.click();
      assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
      assert.equal(await toggle.textContent(), 'Hide source');
      assert.equal(
        await page.locator(source).isVisible(),
        true,
        `${source} open`,
      );
      const height = (await page.locator(source).boundingBox()).height;
      assert.ok(height > PANE_PX, `${source} is ${height} px: not capped`);
      await toggle.click();
      assert.equal(
        await page.locator(source).isHidden(),
        true,
        `${source} closed again`,
      );
    }
  });

  it('the code of each source keeps its lines whole', async () => {
    for (const id of ['html', 'react']) {
      const toggle = page.locator(`[aria-controls="step3-${id}-source"]`);
      await toggle.click();
      const whiteSpace = await page
        .locator(`#step3-${id}-source pre`)
        .first()
        .evaluate((el) => getComputedStyle(el).whiteSpace);
      assert.equal(whiteSpace, 'pre', `${id}: a line is not wrapped`);
      await toggle.click();
    }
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

  it('each live line has a Registry label before its value', async () => {
    for (const id of ['step3-html-live', 'step3-react-live']) {
      assert.equal(
        await page
          .locator(`#${id}`)
          .evaluate((el) => el.previousElementSibling?.textContent),
        'Registry',
        id,
      );
    }
  });

  it('the section tabs scroll to their section, and the tab of the section in view is selected', async () => {
    await page.getByRole('tab', { name: 'The spring' }).click();
    // The section's top lands on its scroll margin, the line under the bar.
    await page.waitForFunction(
      () => {
        const section = document.getElementById('spring');
        const margin = Number.parseFloat(
          getComputedStyle(section).scrollMarginTop,
        );
        return Math.abs(section.getBoundingClientRect().top - margin) < 2;
      },
      null,
      { timeout: 5000 },
    );
    await page.waitForTimeout(300);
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

  it('the switch shows "Reduced" and keeps its full accessible name, "Reduced motion"', async () => {
    assert.ok(
      await page.getByRole('switch', { name: 'Reduced motion' }).isVisible(),
    );
    const visibleWord = await page
      .locator('#step3-reduced-label')
      .evaluate((label) => label.firstChild.textContent);
    assert.equal(visibleWord, 'Reduced');
    const extra = await page
      .locator('#step3-reduced-label > span')
      .boundingBox();
    assert.ok(extra.width <= 1, 'the rest of the name is visually hidden');
  });

  it('section 1/4: the view tabs are the head of the pane, flush at its top, and the column titles are not shown', async () => {
    const pane = await page.locator('[data-slice-columns]').boundingBox();
    const tabs = await page.locator('#slice [role="tablist"]').boundingBox();
    assert.ok(
      Math.abs(tabs.y - pane.y) < 1,
      `the tabs are ${tabs.y - pane.y} px below the pane's top`,
    );
    assert.equal(
      await page
        .locator('[data-slice-columns]')
        .evaluate((el) => getComputedStyle(el).overflow),
      'hidden',
    );
    assert.equal(await page.locator('#slice h3').first().isVisible(), false);
  });

  it('section 1/4 shows one column at a time, chosen by its tabs', async () => {
    const html = page.locator('[data-column="html"]');
    const react = page.locator('[data-column="react"]');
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
