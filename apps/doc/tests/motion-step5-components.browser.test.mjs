// The step 5c fixture of the components (spec §8, D2 and D11): the Snackbar, the Badge, the Menu and the two progress indicators, in the
// React, Angular and Svelte readings. Each figure plays and replays, says its reduced-motion sentence, and reads as the baseline in each
// engine. The baseline is written by the orchestrator with MOTION_COMPONENTS_BASELINE=write, one engine at a time, and compared without
// it; MOTION_COMPONENTS_BASELINE_FILE gives another file to write and compare (a scratch copy).
// Run against the site: MOTION_BROWSERS=chromium MOTION_DOC_URL=http://localhost:4322 node --test tests/motion-step5-components.browser.test.mjs
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium, firefox, webkit } from 'playwright';
import {
  COMPONENTS,
  PROGRESS,
  READINGS,
  START_MS,
  SURFACE,
  animatingWithin,
  controlOf,
  figureOf,
  firstDifference,
  hydrated,
  readComponent,
  runningIn,
  runningMotionsIn,
  watchAnimations,
} from './components-readings.mjs';

const base = process.env.MOTION_DOC_URL ?? 'http://localhost:4322';
const PAGE = '/motion/fixtures/step5-components';
const browserTypes = { chromium, firefox, webkit };
const browsers = (process.env.MOTION_BROWSERS ?? 'chromium')
  .split(',')
  .map((name) => name.trim());
const BASELINE =
  process.env.MOTION_COMPONENTS_BASELINE_FILE ??
  new URL('./fixtures/step5-components-baseline.json', import.meta.url);
const writing = process.env.MOTION_COMPONENTS_BASELINE === 'write';
/**
 * How long a reduced-motion figure is watched for an animation after its trigger, in ms. An absence shows only once the time has passed,
 * so this clock wait is by design; the other waits of the file are for an animation of the component.
 */
const QUIET_MS = 1200;
/**
 * How long an animation is watched after its trigger, in ms. A play starts within a frame of its trigger, so a toggle that animates is
 * seen whatever its length; the window only bounds the wait for an absence.
 */
const WATCH_MS = 1500;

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
    figure.getByText('3', { exact: true }).evaluate((element) =>
      element.checkVisibility({
        visibilityProperty: true,
        opacityProperty: true,
      }),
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
 * The trigger of a phase in a figure, with real input. A toggle opens and closes with a click on its control. The menu opens from the
 * keyboard, Shift+F10 as ContextMenu documents it, after its control has taken focus; it closes with Escape from its first item.
 */
async function trigger(page, component, figure, phase) {
  if (component === 'menu') {
    if (phase === 'open') {
      await controlOf(figure).focus();
      await page.keyboard.press('Shift+F10');
    } else {
      await figure.locator('[role="menu"] [role="menuitem"]').first().focus();
      await page.keyboard.press('Escape');
    }
    return;
  }
  await controlOf(figure).click();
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
  // The islands mount their controllers a moment after their markup, and a click that comes earlier is lost: a settle, not a wait for
  // an animation.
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
            const surface = SURFACE[component];
            // The play is watched from before its trigger, on the component's own surface: the control's ripple does not count.
            const playedBy = async (phase) => {
              const watch = animatingWithin(figure, surface, START_MS);
              await trigger(page, component, figure, phase);
              return watch;
            };
            if (PROGRESS.includes(component)) {
              // A progress indicator plays from its mount, is hidden (it leaves no motion behind), and plays again when shown.
              assert.ok(
                await animatingWithin(figure, surface, START_MS),
                component + ' in ' + reading + ' plays',
              );
              await trigger(page, component, figure, 'close');
              assert.ok(
                await settles(() => SHOWN[component](figure), false),
                component + ' in ' + reading + ' is hidden',
              );
              assert.ok(
                await playedBy('open'),
                component + ' in ' + reading + ' replays',
              );
              return;
            }
            assert.ok(
              await playedBy('open'),
              component + ' in ' + reading + ' plays on open',
            );
            // The open has ended before the close is asked, so the close plays from the open's end.
            assert.ok(
              await settles(() => runningIn(figure, surface), 0),
              component + ' in ' + reading + ' ends its open',
            );
            // Once the open has ended the badge must still read as shown: an inline opacity left from first paint would be the rest
            // state the fade returns to, and the badge would vanish here while the visibility check still passed.
            if (component === 'badge')
              assert.ok(
                await SHOWN.badge(figure),
                component +
                  ' in ' +
                  reading +
                  ' stays shown after its open ends',
              );
            if (component === 'menu')
              assert.ok(
                await SHOWN.menu(figure),
                component + ' in ' + reading + ' is open before its close',
              );
            assert.ok(
              await playedBy('close'),
              component + ' in ' + reading + ' plays on close',
            );
          } finally {
            await context.close();
          }
        });
      }
    }

    for (const reading of READINGS) {
      it(
        'a menu opened from the keyboard stays open when its focus scrolls its trigger into view (F9) in ' +
          reading,
        async () => {
          const { context, page } = await openPage(browser);
          try {
            const figure = figureOf(page, 'menu', reading);
            assert.equal(
              await page.evaluate(() => window.scrollY),
              0,
              'the page starts at the top',
            );
            // Focus scrolls the trigger into view; Shift+F10 follows at once, so the scroll event lands after the menu has opened.
            await controlOf(figure).focus();
            await page.keyboard.press('Shift+F10');
            assert.ok(
              await settles(() => SHOWN.menu(figure), true, 1000),
              'the menu of the keyboard opens in ' + reading,
            );
            await page.waitForTimeout(600);
            assert.ok(
              await SHOWN.menu(figure),
              'the menu of ' + reading + ' is still open after 600 ms',
            );
            assert.ok(
              (await page.evaluate(() => window.scrollY)) > 0,
              'the focus scrolled the trigger, so the scroll event was pending',
            );
          } finally {
            await context.close();
          }
        },
      );
    }

    for (const reading of READINGS) {
      for (const component of COMPONENTS) {
        it(component + ' says its reduced sentence in ' + reading, async () => {
          const { context, page } = await openPage(browser, { reduced: true });
          try {
            const figure = figureOf(page, component, reading);
            const surface = SURFACE[component];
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
              // Watched from before each trigger, as the plays are. The reduced form of a toggle is its end at once (the snackbar's
              // presence names `reduced: 'end'`, and the page's sentence says "at once, with no fade"), so no animation runs at all.
              const watchedOpen = watchAnimations(figure, surface, WATCH_MS);
              await trigger(page, component, figure, 'open');
              assert.ok(
                await settles(shown, true),
                component + ' in ' + reading + ' is open under reduced motion',
              );
              // A zero-length change is an instant write, which plays nothing: only a play with a duration counts.
              assert.deepEqual(
                (await watchedOpen).filter((play) => play.endTime > 0),
                [],
                component +
                  ' in ' +
                  reading +
                  ' runs no animation on open under reduced motion',
              );
              const watchedClose = watchAnimations(figure, surface, WATCH_MS);
              await trigger(page, component, figure, 'close');
              assert.ok(
                await settles(shown, false),
                component +
                  ' in ' +
                  reading +
                  ' is closed under reduced motion',
              );
              assert.deepEqual(
                (await watchedClose).filter((play) => play.endTime > 0),
                [],
                component +
                  ' in ' +
                  reading +
                  ' runs no animation on close under reduced motion',
              );
            }
            await page.waitForTimeout(QUIET_MS);
            if (PROGRESS.includes(component)) {
              // Under reduced motion an indicator stays in place and pulses in opacity: it runs at least one animation, and every
              // animation it runs is an infinite pulse of opacity, with no other property written.
              const motions = await runningMotionsIn(figure, surface);
              assert.ok(
                motions.length > 0,
                component + ' in ' + reading + ' pulses under reduced motion',
              );
              assert.deepEqual(
                motions.map(({ properties, infinite }) => ({
                  properties,
                  infinite,
                })),
                motions.map(() => ({
                  properties: ['opacity'],
                  infinite: true,
                })),
                component +
                  ' in ' +
                  reading +
                  ' moves nothing under reduced motion, and only pulses in opacity',
              );
            } else {
              assert.equal(
                await runningIn(figure, surface),
                0,
                component +
                  ' in ' +
                  reading +
                  ' runs no animation under reduced motion',
              );
            }
          } finally {
            await context.close();
          }
        });
      }
    }

    for (const reading of READINGS) {
      it(
        "an author's hover on a free channel plays on the Snackbar, and one on a reserved channel is refused, in " +
          reading,
        async () => {
          const { context, page } = await openPage(browser);
          try {
            const surface = SURFACE.snackbar;
            // Each figure opens its Snackbar, waits for the open to end, then the pointer rests on the panel: the author's hover is
            // watched from before the pointer moves. The lift writes y, which the Snackbar does not hold, so it plays; the grow writes
            // scale, which the Snackbar reserves, so it is refused and no scale animation runs.
            for (const [figure, free] of [
              [figureOf(page, 'snackbar-lift', reading), true],
              [figureOf(page, 'snackbar-grow', reading), false],
            ]) {
              const figureName = await figure.getAttribute('data-step5c');
              await controlOf(figure).click();
              assert.ok(
                await settles(() => SHOWN.snackbar(figure), true),
                figureName + ' in ' + reading + ' is open',
              );
              assert.ok(
                await settles(() => runningIn(figure, surface), 0),
                figureName + ' in ' + reading + ' ends its open',
              );
              const watch = watchAnimations(figure, surface, WATCH_MS);
              await figure.locator(surface).hover();
              const properties = (await watch).flatMap(
                (play) => play.properties,
              );
              assert.ok(
                await figure
                  .locator(surface)
                  .evaluate((element) => element.matches(':hover')),
                figureName + ' in ' + reading + ' has the pointer on the panel',
              );
              if (free)
                assert.ok(
                  properties.includes('translate'),
                  figureName +
                    ' in ' +
                    reading +
                    ' plays the hover (' +
                    properties +
                    ')',
                );
              else
                assert.ok(
                  !properties.includes('scale'),
                  figureName +
                    ' in ' +
                    reading +
                    ' refuses the hover on scale (' +
                    properties +
                    ')',
                );
            }
          } finally {
            await context.close();
          }
        },
      );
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
          const difference = firstDifference(
            current[reading][component],
            expected[reading][component],
          );
          assert.equal(
            difference,
            null,
            component +
              ' in ' +
              reading +
              ' in ' +
              name +
              ' reads as the baseline: ' +
              difference,
          );
        }
      }
    });
  });
}
