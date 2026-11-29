// The demo page of the motion slice at step 3/8 (spec §9, §9.1, §9.2, §9.5, §9.6 with its corrections after the first build): the
// sections and the bar (two rows from md up), the bar's policy and scale, the list of section 1/4 and its source, the live line of the
// slice in both readings, the section tabs, the narrow layout, and the spring of section 2/4: the three candidates' "Kept" at speeds 1
// and 4, their rest after a run, the first frames of B after its interruption, Repeat and Reduced motion. Each browser of
// MOTION_BROWSERS runs the whole file. Run against the site:
// MOTION_BROWSERS=chromium MOTION_DOC_URL=http://localhost:4330 node --test --test-concurrency=1 tests/motion-step3-demo.browser.test.mjs
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright';

const browserTypes = { chromium, firefox, webkit };
const browsers = (process.env.MOTION_BROWSERS ?? 'chromium')
  .split(',')
  .map((name) => name.trim());

const base = process.env.MOTION_DOC_URL ?? 'http://localhost:4322';
const PAGE = '/motion/fixtures/step3-slice';
const SECTIONS = ['slice', 'spring', 'html-writing', 'scale'];
/** The top claim of a card under the pointer, pressed: the press (7) over the hover (5). */
const PRESSED = 'scale: press (7) over hover (5)';
const HOVERED = 'scale: hover (5)';
const AT_REST = 'scale: at rest';
/** The list of section 1/4: a pane of h-90 (360 px), five cards at the start. */
const PANE_PX = 360;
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

/** Sets Speed on the bar through its slider: 1 or 4. The stops are 0, 0.25, 0.5, 1, 2, 4, and Home is the first. */
async function setSpeed(page, speed) {
  const slider = page.getByRole('slider', { name: /Speed/ });
  await slider.focus();
  await page.keyboard.press('Home');
  const steps = speed === 4 ? 5 : 3;
  for (let step = 0; step < steps; step++)
    await page.keyboard.press('ArrowRight');
  assert.equal(
    await page.evaluate(() =>
      document
        .querySelector('main')
        .style.getPropertyValue('--udx-motion-scale'),
    ),
    String(speed),
    'the time factor of main',
  );
}

/** The runs of section 2/4 that have finished so far. */
function runsOf(page) {
  return page.evaluate(() =>
    Number(document.querySelector('#spring [data-runs]').dataset.runs),
  );
}

/** Clicks Interrupt at 40 % and waits until the run it starts has finished. */
async function runSpring(page) {
  const before = await runsOf(page);
  await page.getByRole('button', { name: 'Interrupt at 40 %' }).click();
  await page.waitForFunction(
    (count) =>
      Number(document.querySelector('#spring [data-runs]').dataset.runs) >
      count,
    before,
    { timeout: 15000 },
  );
}

/** The figures of the three cards, as the page writes them: velocities in scale per second, "Kept" in percent. */
function readingsOfSpring(page) {
  return page.evaluate(() =>
    Object.fromEntries(
      ['A', 'B', 'C'].map((id) => {
        const read = (figure) =>
          document.querySelector(
            '[data-candidate="' + id + '"] [data-figure="' + figure + '"] dd',
          ).textContent;
        return [
          id,
          { before: read('before'), after: read('after'), kept: read('kept') },
        ];
      }),
    ),
  );
}

/** "Kept" as a share of the continuation: 98 % is 0.98. */
function share(text) {
  return Number.parseFloat(text) / 100;
}

/** Asserts the arbitration of section 2/4 at a speed: C keeps at least 0.9, B at least 0.7, A less than 0.2. */
async function assertKept(page) {
  const readings = await readingsOfSpring(page);
  assert.ok(
    share(readings.C.kept) >= 0.9,
    'C keeps at least 0.9: ' + readings.C.kept,
  );
  assert.ok(
    share(readings.B.kept) >= 0.7,
    'B keeps at least 0.7: ' + readings.B.kept,
  );
  assert.ok(
    share(readings.A.kept) < 0.2,
    'A keeps under 0.2: ' + readings.A.kept,
  );
  for (const id of ['A', 'B', 'C']) {
    const points = await page
      .locator('[data-candidate="' + id + '"] polyline')
      .evaluate((el) => el.getAttribute('points').trim().split(' ').length);
    assert.ok(points > 2, id + ': its trace has points');
  }
}

for (const name of browsers) {
  describe('the step 3/8 demo page, in ' + name, () => {
    let browser;
    let page;
    const errors = [];

    before(async () => {
      browser = await browserTypes[name].launch();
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

    it('the list of section 1/4 is a scrolling pane of five cards, 360 px high, with a fade at its foot and a hint beside the buttons', async () => {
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

  describe(
    'the step 3/8 demo page: the bar stays at the top of the viewport, in ' +
      name,
    () => {
      it('the bar is at the top of the viewport after the page scrolls', async () => {
        const browser = await browserTypes[name].launch();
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
    },
  );

  describe('the step 3/8 demo page at 375 px, in ' + name, () => {
    let browser;
    let page;

    before(async () => {
      browser = await browserTypes[name].launch();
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

  describe('the spring of a held state (section 2/4), in ' + name, () => {
    let browser;
    let page;
    const errors = [];

    before(async () => {
      browser = await browserTypes[name].launch();
      page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
      page.on('pageerror', (error) => errors.push(error.message));
      await page.goto(base + PAGE, { waitUntil: 'load' });
      await settle(page);
    });

    after(async () => {
      await browser?.close();
    });

    it('section 2/4 has its controls, and each card has a trace and three figures under its name', async () => {
      const section = page.locator('#spring');
      for (const id of ['A', 'B', 'C']) {
        const column = section.locator('[data-candidate="' + id + '"]');
        assert.equal(
          await column.locator('article').count(),
          1,
          id + ': one card',
        );
        assert.equal(
          await column.locator('svg[role="img"]').count(),
          1,
          id + ': one trace',
        );
        assert.equal(
          await column.locator('[data-figure]').count(),
          3,
          id + ': three figures',
        );
        assert.equal(
          await column.locator('[data-figure="before"] dt').textContent(),
          'Velocity before',
        );
        assert.equal(
          await column.locator('[data-figure="after"] dt').textContent(),
          'Velocity after',
        );
        assert.equal(
          await column.locator('[data-figure="kept"] dt').textContent(),
          'Kept',
        );
      }
      assert.equal(
        await section
          .locator('[data-candidate="C"]', { hasText: 'Recommended' })
          .count(),
        1,
        'C is recommended',
      );
      assert.equal(
        await section
          .locator('[data-candidate="A"]', { hasText: 'Recommended' })
          .count(),
        0,
        'A is not',
      );
      assert.ok(
        await page
          .getByRole('button', { name: 'Interrupt at 40 %' })
          .isEnabled(),
        'the button is enabled',
      );
      assert.ok(
        await page.getByRole('switch', { name: 'Repeat' }).isVisible(),
        'the Repeat switch',
      );
      assert.ok(
        await page
          .getByRole('tab', { name: "Fast (a state's default)" })
          .isVisible(),
        'the Fast tab',
      );
      assert.ok(
        await page
          .getByRole('tab', { name: 'Default', exact: true })
          .isVisible(),
        'the Default tab',
      );
      assert.ok(
        await section
          .getByText(
            'Kept compares each card with the same spring left to itself',
          )
          .isVisible(),
        'the line that says what Kept compares',
      );
    });

    it('at speed 1, Interrupt at 40 % gives C at least 0.9 of its continuation, B at least 0.7 and A under 0.2', async () => {
      await setSpeed(page, 1);
      await runSpring(page);
      await assertKept(page);
    });

    it('at speed 4, the same thresholds hold', async () => {
      await setSpeed(page, 4);
      await runSpring(page);
      await assertKept(page);
    });

    it('B never paints a frame at rest while it moves away and back, the interruption included (c92c09a4)', async () => {
      await setSpeed(page, 1);
      await page.evaluate(() => {
        const card = document.querySelector('[data-candidate="B"] article');
        window.__frames = [];
        window.__recording = true;
        const sample = () => {
          if (!window.__recording) return;
          const value = getComputedStyle(card).scale;
          window.__frames.push(value === 'none' ? 1 : Number.parseFloat(value));
          requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
      });
      await runSpring(page);
      const frames = await page.evaluate(() => {
        window.__recording = false;
        return window.__frames;
      });
      const rising = frames.findIndex((scale) => scale > 1.001);
      const lastAbove = frames.findLastIndex((scale) => scale > 1.001);
      assert.ok(
        rising >= 0 && lastAbove > rising,
        'the card moves away from rest',
      );
      for (let index = rising; index <= lastAbove; index++) {
        assert.ok(
          Math.abs(frames[index] - 1) > 1e-6,
          'frame ' + index + ' paints the rest: ' + frames[index],
        );
      }
    });

    it('after a run every candidate is at rest, with nothing inline', async () => {
      await page.waitForTimeout(400);
      for (const id of ['A', 'B', 'C']) {
        const card = page.locator('[data-candidate="' + id + '"] article');
        assert.equal(
          await card.evaluate((el) => el.style.scale),
          '',
          id + ': nothing inline',
        );
        assert.ok(
          await card.evaluate((el) => {
            const value = getComputedStyle(el).scale;
            return value === 'none' || Number.parseFloat(value) === 1;
          }),
          id + ': at rest',
        );
      }
    });

    it('the tabs choose the spring of the hover', async () => {
      const defaults = page.getByRole('tab', { name: 'Default', exact: true });
      const fast = page.getByRole('tab', { name: "Fast (a state's default)" });
      await defaults.click();
      assert.equal(await defaults.getAttribute('aria-selected'), 'true');
      await fast.click();
      assert.equal(await fast.getAttribute('aria-selected'), 'true');
    });

    it('Repeat runs the spring again, until it is switched off', async () => {
      await setSpeed(page, 1);
      const repeat = page.getByRole('switch', { name: 'Repeat' });
      await repeat.click();
      await page.waitForFunction(
        () =>
          Number(document.querySelector('#spring [data-runs]').dataset.runs) >=
          2,
        null,
        { timeout: 20000 },
      );
      await repeat.click();
      await page.waitForFunction(
        () =>
          document.querySelector('#spring [data-run-state]').dataset
            .runState === 'done',
        null,
        { timeout: 20000 },
      );
      const stopped = await runsOf(page);
      await page.waitForTimeout(1500);
      assert.equal(
        await runsOf(page),
        stopped,
        'no run starts once Repeat is off',
      );
    });

    it('under Reduced motion the button is disabled, and each readout is one line of the same height', async () => {
      const heightBefore = await page
        .locator('[data-candidate="A"] [data-figure="kept"]')
        .evaluate((el) => el.closest('.h-48').getBoundingClientRect().height);
      const reduced = page.getByRole('switch', { name: 'Reduced motion' });
      const button = page.getByRole('button', { name: 'Interrupt at 40 %' });
      await reduced.click();
      assert.equal(
        await page.evaluate(() =>
          document.documentElement.getAttribute('data-motion-policy'),
        ),
        'reduce',
      );
      assert.equal(await button.isDisabled(), true, 'the button is disabled');
      assert.equal(
        await page.locator('#spring [data-candidate] svg[role="img"]').count(),
        0,
        'no trace is drawn',
      );
      const lines = page.locator('#spring [data-candidate] p.h-48');
      assert.equal(await lines.count(), 3, 'one line per card');
      const heightAfter = await lines
        .first()
        .evaluate((el) => el.getBoundingClientRect().height);
      assert.equal(
        heightAfter,
        heightBefore,
        'the line keeps the height of the readout',
      );
      await reduced.click();
      assert.equal(
        await button.isDisabled(),
        false,
        'the button is enabled again',
      );
    });

    it('the page raises no error', () => {
      assert.deepEqual(errors, []);
    });
  });

  describe(
    'the spring of a held state (section 2/4) at 375 px, in ' + name,
    () => {
      let browser;
      let page;

      before(async () => {
        browser = await browserTypes[name].launch();
        page = await browser.newPage({ viewport: { width: 375, height: 800 } });
        await page.goto(base + PAGE, { waitUntil: 'load' });
        await settle(page);
      });

      after(async () => {
        await browser?.close();
      });

      it('the cards are one column, and the button is full width', async () => {
        const first = await page
          .locator('#spring [data-candidate="A"]')
          .boundingBox();
        const second = await page
          .locator('#spring [data-candidate="B"]')
          .boundingBox();
        assert.ok(second.y >= first.y + first.height, 'B is below A');
        const button = await page
          .getByRole('button', { name: 'Interrupt at 40 %' })
          .boundingBox();
        assert.ok(
          button.width >= 300,
          'the button is ' + button.width + ' px wide',
        );
      });

      it('the page does not scroll sideways', async () => {
        const width = await page.evaluate(
          () => document.documentElement.scrollWidth,
        );
        assert.ok(width <= 375, 'the page is ' + width + ' px wide');
      });
    },
  );
}
