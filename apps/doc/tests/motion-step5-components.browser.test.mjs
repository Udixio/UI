// The step 5c fixture of the components (spec §8, D2 and D11): the Snackbar, the Badge, the Menu and the two progress indicators, in the
// React, Angular and Svelte readings. Each figure plays and replays, says its reduced-motion sentence, and reads as the baseline in each
// engine. The baseline is written by the orchestrator with MOTION_COMPONENTS_BASELINE=write, one engine at a time, and compared without it.
// Run against the site: MOTION_BROWSERS=chromium MOTION_DOC_URL=http://localhost:4322 node --test tests/motion-step5-components.browser.test.mjs
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium, firefox, webkit } from 'playwright';
import {
  COMPONENTS,
  PROGRESS,
  READINGS,
  animatingWithin,
  controlOf,
  figureOf,
  hydrated,
  readComponent,
  runningIn,
  sameReadings,
} from './components-readings.mjs';

const base = process.env.MOTION_DOC_URL ?? 'http://localhost:4322';
const PAGE = '/motion/fixtures/step5-components';
const browserTypes = { chromium, firefox, webkit };
const browsers = (process.env.MOTION_BROWSERS ?? 'chromium')
  .split(',')
  .map((name) => name.trim());
const BASELINE = new URL(
  './fixtures/step5-components-baseline.json',
  import.meta.url,
);
const writing = process.env.MOTION_COMPONENTS_BASELINE === 'write';
/** How long a figure has to start an animation after its trigger, in ms. */
const START_MS = 3000;
/** How long a reduced-motion figure is watched for an animation after its trigger, in ms. */
const QUIET_MS = 1200;

/**
 * Whether the component is in its shown state, read from its own DOM: the Snackbar's live region, the Badge's label (hidden with the
 * badge), the Menu's surface (a popover in the figure, open when it matches :popover-open), and the progress indicator's role.
 */
const SHOWN = {
  snackbar: (figure) =>
    figure
      .locator('[role="status"]')
      .evaluate((element) => element.getAttribute('aria-hidden') !== 'true'),
  badge: (figure) =>
    figure
      .getByText('3', { exact: true })
      .evaluate((element) =>
        element.checkVisibility({ visibilityProperty: true }),
      ),
  menu: (figure) =>
    figure
      .locator('[role="menu"]')
      .evaluateAll((menus) =>
        menus.some(
          (menu) =>
            menu.closest('[popover]')?.matches(':popover-open') ?? false,
        ),
      ),
  'circular-progress': (figure) =>
    figure
      .locator('[role="progressbar"]')
      .evaluateAll((bars) => bars.length > 0),
  'linear-progress': (figure) =>
    figure
      .locator('[role="progressbar"]')
      .evaluateAll((bars) => bars.length > 0),
};

/**
 * The trigger of a phase in a figure, with real input: a click on the control (which also focuses it). The menu opens from the keyboard
 * (Shift+F10, as ContextMenu documents) and closes with Escape.
 */
async function trigger(page, component, figure, phase) {
  const control = controlOf(figure);
  if (component === 'menu') {
    if (phase === 'close') {
      // Escape closes the menu from inside it: focus its first item first.
      const item = figure.locator('[role="menu"] [role="menuitem"]').first();
      if ((await item.count()) > 0) await item.focus();
      await page.keyboard.press('Escape');
      return;
    }
    // ContextMenu listens for the key once its island has mounted its effects: the key is pressed again until the menu shows.
    for (let attempt = 0; attempt < 5; attempt++) {
      if (await SHOWN.menu(figure)) return;
      await control.click();
      // The pointer is moved off the trigger before the key: with it over the trigger, the menu opened by the key closed again in
      // the browser checks, within about 200 ms.
      await page.mouse.move(2, 2);
      await page.keyboard.press('Shift+F10');
      if (await settles(() => SHOWN.menu(figure), true, 1000)) return;
    }
    throw new Error(
      'the menu of ' + 'a figure' + ' does not open with Shift+F10',
    );
  }
  await control.click();
}

/** Resolves true once the check gives the expected value, false after the time (in ms): a state of the DOM lands a frame after its input. */
async function settles(check, expected, ms = 3000) {
  const started = Date.now();
  for (;;) {
    if ((await check()) === expected) return true;
    if (Date.now() - started > ms) return false;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

async function openPage(browser, { reduced = false } = {}) {
  const context = await browser.newContext({
    reducedMotion: reduced ? 'reduce' : 'no-preference',
  });
  const page = await context.newPage();
  const response = await page.goto(base + PAGE, { waitUntil: 'load' });
  assert.equal(
    response?.status(),
    200,
    'the fixture page ' + PAGE + ' answers 200',
  );
  await hydrated(page, page.locator('body'));
  // The islands hydrate their effects a moment after their markup: a key or a click that comes earlier is lost.
  await page.waitForTimeout(500);
  return { context, page };
}

for (const name of browsers) {
  describe('the components fixture in ' + name, () => {
    let browser;
    before(async () => {
      browser = await browserTypes[name].launch();
    });
    after(async () => {
      await browser?.close();
    });

    for (const reading of READINGS) {
      for (const component of COMPONENTS) {
        it(component + ' plays and replays in ' + reading, async () => {
          const { context, page } = await openPage(browser);
          try {
            const figure = figureOf(page, component, reading);
            // Each play is watched from before its trigger: a short exit (the menu's) ends within a few frames.
            const playing = async (phase) => {
              const watch = animatingWithin(figure, START_MS);
              await trigger(page, component, figure, phase);
              return watch;
            };
            if (PROGRESS.includes(component)) {
              // A progress indicator runs from its mount: it plays, is hidden, and plays again when it is shown.
              assert.ok(
                await animatingWithin(figure, START_MS),
                component + ' in ' + reading + ' plays',
              );
              assert.ok(
                await playing('close'),
                component + ' in ' + reading + ' is hidden',
              );
              assert.ok(
                await playing('open'),
                component + ' in ' + reading + ' replays',
              );
              return;
            }
            assert.ok(
              await playing('open'),
              component + ' in ' + reading + ' plays on open',
            );
            await page.waitForTimeout(1200);
            if (component === 'menu')
              assert.ok(
                await SHOWN.menu(figure),
                component +
                  ' in ' +
                  reading +
                  ' is still open before its close',
              );
            assert.ok(
              await playing('close'),
              component + ' in ' + reading + ' plays on close',
            );
          } finally {
            await context.close();
          }
        });
      }
    }

    for (const reading of READINGS) {
      for (const component of COMPONENTS) {
        it(component + ' says its reduced sentence in ' + reading, async () => {
          const { context, page } = await openPage(browser, { reduced: true });
          try {
            const figure = figureOf(page, component, reading);
            const sentence = await figure
              .locator('[data-step5c-reduced]')
              .textContent();
            assert.match(
              sentence ?? '',
              /^Under reduced motion/,
              component + ' in ' + reading + ' says its reduced sentence',
            );
            const shown = () => SHOWN[component](figure);
            if (PROGRESS.includes(component)) {
              await trigger(page, component, figure, 'close');
              assert.ok(
                await settles(shown, false),
                component + ' in ' + reading + ' hides',
              );
              await trigger(page, component, figure, 'open');
              assert.ok(
                await settles(shown, true),
                component + ' in ' + reading + ' shows',
              );
            } else {
              await trigger(page, component, figure, 'open');
              assert.ok(
                await settles(shown, true),
                component + ' in ' + reading + ' is open under reduced motion',
              );
              await page.waitForTimeout(QUIET_MS);
              assert.equal(
                await runningIn(figure),
                0,
                component + ' in ' + reading + ' runs no animation on open',
              );
              await trigger(page, component, figure, 'close');
              assert.ok(
                await settles(shown, false),
                component +
                  ' in ' +
                  reading +
                  ' is closed under reduced motion',
              );
            }
            await page.waitForTimeout(QUIET_MS);
            assert.equal(
              await runningIn(figure),
              0,
              component +
                ' in ' +
                reading +
                ' runs no animation under reduced motion',
            );
          } finally {
            await context.close();
          }
        });
      }
    }

    it('each component reads as the baseline, at five points of its open and of its close, in this engine', async (t) => {
      if (!writing && !existsSync(BASELINE)) {
        t.skip(
          'no baseline yet: fixtures/step5-components-baseline.json is written by the orchestrator, MOTION_COMPONENTS_BASELINE=write',
        );
        return;
      }
      const baseline = existsSync(BASELINE)
        ? JSON.parse(readFileSync(BASELINE, 'utf8'))
        : {};
      const current = {};
      for (const reading of READINGS) {
        current[reading] = {};
        for (const component of COMPONENTS) {
          const { context, page } = await openPage(browser);
          try {
            current[reading][component] = await readComponent(
              page,
              component,
              reading,
              (figure, phase) => trigger(page, component, figure, phase),
            );
          } finally {
            await context.close();
          }
        }
      }
      if (writing) {
        baseline[name] = current;
        writeFileSync(BASELINE, JSON.stringify(baseline, null, 2) + '\n');
        return;
      }
      const expected = baseline[name];
      assert.ok(
        expected,
        'the baseline has no readings for ' +
          name +
          ': write them with MOTION_COMPONENTS_BASELINE=write',
      );
      for (const reading of READINGS) {
        for (const component of COMPONENTS) {
          assert.ok(
            sameReadings(
              current[reading][component],
              expected[reading][component],
            ),
            component +
              ' in ' +
              reading +
              ' in ' +
              name +
              ' reads as the baseline',
          );
        }
      }
    });
  });
}
