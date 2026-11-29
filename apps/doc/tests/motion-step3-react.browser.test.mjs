// The React cases of the motion slice (spec §7.2: A3, F3, F4, O8, X1, X4), in a real browser, against the unlisted fixture page
// /motion/fixtures/step3-react: the arbitration of a hover and a press on an article, the first frame of an item added after the
// first commit, the items of the server HTML that hydrate with no entry, a panel that re-renders during its entry, and the
// bindings of a legacy name beside a new trigger.
// Run against the site: MOTION_BROWSERS=chromium,firefox,webkit MOTION_DOC_URL=http://localhost:4322 node --test --test-concurrency=1 tests/motion-step3-react.browser.test.mjs
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright';

const base = process.env.MOTION_DOC_URL ?? 'http://localhost:4322';
const browserTypes = { chromium, firefox, webkit };
const browsers = (process.env.MOTION_BROWSERS ?? 'chromium')
  .split(',')
  .map((name) => name.trim());
const PAGE = '/motion/fixtures/step3-react';
/** The re-renders of the overlay case, as the fixture defines them. */
const TICKS = '10';

/** Two numbers are the same within the rounding of a computed value. */
const near = (actual, expected) => Math.abs(actual - expected) < 0.001;

/** Waits for the islands of the page to hydrate. */
async function settle(page) {
  await page.waitForFunction(
    () => document.querySelectorAll('astro-island[ssr]').length === 0,
    null,
    { timeout: 60000 },
  );
  await page.waitForTimeout(300);
}

/** The computed scale of an element, 1 at rest. */
function scaleOf(locator) {
  return locator.evaluate((el) => {
    const value = getComputedStyle(el).scale;
    return value === 'none' ? 1 : Number.parseFloat(value);
  });
}

/** Reads the scale frame by frame, for at most two seconds, until it is the expected one; returns the last read. */
async function reachesScale(page, locator, expected) {
  let last = await scaleOf(locator);
  for (let frame = 0; frame < 120 && !near(last, expected); frame++) {
    await page.waitForTimeout(16);
    last = await scaleOf(locator);
  }
  return last;
}

/** The vertical translate of an element in px, 0 at rest. */
function translateYOf(locator) {
  return locator.evaluate((el) => {
    const value = getComputedStyle(el).translate;
    return value === 'none' ? 0 : Number.parseFloat(value.split(' ')[1] ?? '0');
  });
}

for (const name of browsers) {
  describe(`the React cases of the motion slice, in ${name}`, () => {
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

    it('A3: a hover, a press, a release over the element and a leave give the four holds of A1, with nothing inline', async () => {
      const card = page.locator('#case-a3 article');
      await card.hover();
      assert.ok(
        near(await reachesScale(page, card, 1.04), 1.04),
        'the hover holds 1.04',
      );
      assert.equal(
        await card.evaluate((el) => el.style.scale),
        '',
        'nothing inline while hovered',
      );

      await page.mouse.down();
      assert.ok(
        near(await reachesScale(page, card, 0.96), 0.96),
        'the press holds 0.96',
      );
      assert.equal(
        await card.evaluate((el) => el.style.scale),
        '',
        'nothing inline while pressed',
      );

      await page.mouse.up();
      assert.ok(
        near(await reachesScale(page, card, 1.04), 1.04),
        'the release, still over, holds 1.04',
      );

      await page.mouse.move(0, 0);
      assert.ok(
        near(await reachesScale(page, card, 1), 1),
        'the leave returns to rest',
      );
      await page.waitForFunction(
        () =>
          document.querySelector('#case-a3 article').getAnimations().length ===
          0,
        null,
        { timeout: 2000 },
      );
      assert.equal(
        await card.evaluate((el) => el.style.scale),
        '',
        'nothing inline at the end',
      );
    });

    it('F3: an item appended after the first commit reads opacity 0 and a translate of 0 24 px in the layout effect of its parent', async () => {
      await page
        .locator('#case-f3')
        .getByRole('button', { name: 'Add', exact: true })
        .click();
      const item = page
        .locator('#case-f3 ul[data-fixture-part="added"] > li')
        .last();
      await page.waitForFunction(
        () =>
          document
            .querySelector(
              '#case-f3 ul[data-fixture-part="added"] > li:last-child',
            )
            ?.hasAttribute('data-first-frame'),
        null,
        { timeout: 5000 },
      );
      assert.equal(await item.getAttribute('data-first-frame'), '0|0px 24px');
    });

    it('F4: the items of the server HTML hydrate with no animation, nothing inline and the phase rest', async () => {
      const items = page.locator('ul[data-fixture-part="hydrated"] > li');
      assert.equal(await items.count(), 2);
      for (let index = 0; index < 2; index++) {
        const state = await items.nth(index).evaluate((el) => ({
          animations: el.getAnimations().length,
          opacity: el.style.opacity,
          translate: el.style.translate,
          phase: el.getAttribute('data-motion-phase'),
        }));
        assert.deepEqual(
          state,
          { animations: 0, opacity: '', translate: '', phase: 'rest' },
          `item ${index + 1}`,
        );
      }
    });

    it('O8: a panel re-rendered ten times during its entry keeps one entry, one motion-start and one motion-end, and the scroll animation', async () => {
      await page.waitForFunction(
        () => document.getElementById('o8-scroll')?.getAnimations().length > 0,
        null,
        { timeout: 5000 },
      );
      await page.evaluate((ticks) => {
        window.__o8Scroll = document
          .getElementById('o8-scroll')
          .getAnimations()[0];
        const panel = document.getElementById('o8-panel');
        // One series of currentTime per animation of the panel: the entry is one animation per channel (opacity, translate).
        const record = {
          starts: 0,
          ends: 0,
          series: new Map(),
          runningAtLastTick: undefined,
        };
        window.__o8 = record;
        panel.addEventListener('motion-start', () => record.starts++);
        panel.addEventListener('motion-end', () => record.ends++);
        const stopAt = performance.now() + 3000;
        const sample = () => {
          for (const animation of panel.getAnimations()) {
            if (!record.series.has(animation)) record.series.set(animation, []);
            record.series.get(animation).push(animation.currentTime);
          }
          if (
            panel.dataset.ticks === ticks &&
            record.runningAtLastTick === undefined
          ) {
            record.runningAtLastTick = panel
              .getAnimations()
              .some((animation) => animation.playState === 'running');
          }
          if (performance.now() < stopAt) requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
      }, TICKS);
      await page
        .getByRole('button', { name: 'Open the panel', exact: true })
        .click();
      await page.waitForFunction(
        (ticks) => document.getElementById('o8-panel').dataset.ticks === ticks,
        TICKS,
        { timeout: 5000 },
      );
      await page.waitForTimeout(3000);
      const record = await page.evaluate(() => {
        const series = [...window.__o8.series.values()];
        return {
          starts: window.__o8.starts,
          ends: window.__o8.ends,
          animations: series.length,
          monotonic: series.every((times) =>
            times.every(
              (time, index) => index === 0 || time >= times[index - 1],
            ),
          ),
          samples: series.reduce((total, times) => total + times.length, 0),
          runningAtLastTick: window.__o8.runningAtLastTick,
          sameScroll: document
            .getElementById('o8-scroll')
            .getAnimations()
            .includes(window.__o8Scroll),
        };
      });
      assert.equal(
        record.runningAtLastTick,
        true,
        'the last re-render falls in the entry',
      );
      assert.ok(record.samples > 0, 'the entry was sampled');
      assert.equal(
        record.animations,
        2,
        'the entry is one animation per channel, created once: opacity and translate',
      );
      assert.equal(
        record.monotonic,
        true,
        'the currentTime of each only grows',
      );
      assert.equal(record.starts, 1, 'one motion-start');
      assert.equal(record.ends, 1, 'one motion-end');
      assert.equal(
        record.sameScroll,
        true,
        'the scroll animation is the same object after the re-renders',
      );
    });

    it('O8: the exit moves focus to the element the latest restoreFocus function returns', async () => {
      const close = page
        .locator('#o8-panel')
        .getByRole('button', { name: 'Close', exact: true });
      await close.focus();
      await close.click();
      await page.waitForFunction(
        () => document.activeElement?.textContent?.trim() === 'Latest opener',
        null,
        { timeout: 2000 },
      );
      assert.equal(
        await page.evaluate(() => document.activeElement?.textContent?.trim()),
        'Latest opener',
      );
    });

    it('X1: a legacy name with a new hover binds both, and the hover plays', async () => {
      const card = page.locator('[data-legacy-binding]');
      assert.equal(
        await card.getAttribute('data-legacy-binding'),
        'true',
        'the legacy binding is there (getBinding)',
      );
      await card.hover();
      await page.waitForFunction(
        () =>
          getComputedStyle(
            document.querySelector('[data-legacy-binding]'),
          ).translate.includes('-4px'),
        null,
        { timeout: 2000 },
      );
      assert.ok(
        near(await translateYOf(card), -4),
        'the hover moves the card to -4 px',
      );
      await page.waitForFunction(
        () =>
          document
            .querySelector('[data-legacy-binding]')
            ?.getAttribute('data-hover-binding') === 'true',
        null,
        { timeout: 2000 },
      );
      assert.equal(
        await card.getAttribute('data-hover-binding'),
        'true',
        'the new binding is there (binding), once the hover has started',
      );
    });

    it('X4: a legacy name with a new presence plays one entry, the presence', async () => {
      await page
        .getByRole('button', { name: 'Show the rise', exact: true })
        .click();
      const card = page.locator('#x4-card');
      await page.waitForFunction(
        () => document.getElementById('x4-card').getAnimations().length >= 2,
        null,
        { timeout: 2000 },
      );
      // The rise's channels: one opacity and one translate. The legacy fade, ignored, would add a second opacity.
      const properties = await card.evaluate((el) =>
        el
          .getAnimations()
          .map((animation) =>
            Object.keys(animation.effect.getKeyframes()[0]).filter(
              (key) =>
                !['offset', 'easing', 'composite', 'computedOffset'].includes(
                  key,
                ),
            ),
          )
          .flat()
          .sort(),
      );
      assert.deepEqual(
        properties,
        ['opacity', 'translate'],
        'one entry: the presence rise',
      );
    });

    it('the page raises no error', () => {
      assert.deepEqual(errors, []);
    });
  });
}
