// The step 5a fixture (spec §8, D2): the trigger figures, each in a React reading and in an HTML reading. Every reading plays its trigger
// with a real input and draws its curves, and a flat curve is refused: a curve spans at least an eighth of its box. Under reduced motion
// each reading shows its sentence and no curve. The page is in neither the navigation nor the sitemap. The pointer and the loop are
// traced from their interaction, and the layout from the events of its flight. The trace of the loop follows it while it runs, and stops
// when it is paused.
// The states figure gives its state back too: in both readings, the release is a curve of its own that eases back.
// On a fresh page, a figure that plays as it comes into view draws its first entry in both readings, and the tile of the pointer figure
// stays inside its column at rest and at both ends of a sweep.
// Run against the built site: MOTION_BROWSERS=chromium MOTION_DOC_URL=http://localhost:4322 node --test tests/motion-step5.browser.test.mjs
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright';

const base = process.env.MOTION_DOC_URL ?? 'http://localhost:4322';
const PAGE = '/motion/fixtures/step5-triggers';
const browserTypes = { chromium, firefox, webkit };
const browsers = (process.env.MOTION_BROWSERS ?? 'chromium')
  .split(',')
  .map((name) => name.trim());
const FIGURES = [
  'focus',
  'states',
  'hold-false',
  'change',
  'in-view',
  'pointer',
  'loop',
  'layout',
  'stagger',
  'split',
];
const READINGS = ['react', 'html'];
/** A curve spans at least this much of its 96-unit box: a flat trace is refused. */
const MIN_AMPLITUDE = 12;
/** The time a trigger's motion, and its trace, take to end, in ms. */
const SETTLE_MS = 2500;
/** A viewport tall enough for the in-view card, which the page places at about 5 100 px, to be in view when the page loads: no scroll. */
const IN_VIEW_AT_LOAD_HEIGHT = 6000;
/** The period of the breathing of the loop figure, in ms: one breath of step5-motions.ts (`duration.extraLong4`). */
const LOOP_PERIOD_MS = 1000;
/** The least a pointer sweep moves the tile of the pointer figure: half of its glide (GLIDE_PX in step5-figures.ts), in px. */
const MIN_GLIDE = 32;
const REDUCED = 'Reduced motion is on:';
/** A phrase of the reduced sentence of each figure, shown in place of its curves under reduced motion. */
const REDUCED_PHRASE = {
  focus: 'lifted at once while it has the focus',
  states: 'dimmed at once while the state holds',
  'hold-false': 'the hover does nothing',
  change: 'a change plays nothing',
  'in-view': 'the card is at rest at once',
  pointer: 'the tile does not glide',
  loop: 'the loop shows nothing',
  layout: 'the box is moved at once',
  stagger: 'the items are at rest at once',
  split: 'the words are at rest at once',
};
/** The names of the layout button: each click moves the middle box to the front, then back to its place, and each move is a flight. */
const LAYOUT_NAMES = [
  'Move the middle box to the front',
  'Move the middle box back',
];
/** Where each flight starts, as the sentence of its trace gives it: 88 px right of its place to the front, 88 px left of it back. */
const LAYOUT_STARTS = ['88', '-88'];

const figureOf = (page, figure) =>
  page.locator('[data-step5-figure="' + figure + '"]');
const columnOf = (page, figure, reading) =>
  figureOf(page, figure).locator('[data-step5-reading="' + reading + '"]');
/** The data-step5-target of a reading's element to trigger; the stagger has two traces, and the first item is the one that starts. */
const targetOf = (figure, reading) =>
  figure === 'stagger'
    ? 'stagger-' + reading + '-first'
    : figure + '-' + reading;

/** Scrolls a column into view and waits until the islands it holds are hydrated: an island hydrates once it is in view. */
async function hydrated(page, column) {
  await column.scrollIntoViewIfNeeded();
  const handle = await column.elementHandle();
  await page.waitForFunction(
    (element) => {
      const islands = [...element.querySelectorAll('astro-island')];
      return (
        islands.length > 0 &&
        islands.every((island) => !island.hasAttribute('ssr'))
      );
    },
    handle,
    { timeout: 30000 },
  );
  await page.waitForTimeout(200);
}

/**
 * Waits until the islands that hydrate with the page are hydrated, without scrolling: a reader scrolls to a figure once they are, as on a
 * page that has loaded. The islands that hydrate on view are left to their view.
 */
async function hydratedWithPage(page) {
  await page.waitForFunction(
    () =>
      [...document.querySelectorAll('astro-island[client="load"]')].every(
        (island) => !island.hasAttribute('ssr'),
      ),
    undefined,
    { timeout: 30000 },
  );
}

/** The points of each polyline of a column: one curve per trace. */
function curvesOf(column) {
  return column.evaluate((element) =>
    [...element.querySelectorAll('polyline')].map(
      (polyline) => polyline.getAttribute('points') ?? '',
    ),
  );
}

/** The amplitude of a curve: the span of its y values, in the units of the box. */
function amplitudeOf(points) {
  const ys = points
    .split(' ')
    .filter(Boolean)
    .map((pair) => Number(pair.split(',')[1]));
  return ys.length === 0 ? 0 : Math.max(...ys) - Math.min(...ys);
}

/** Causes a figure's trigger in one reading, with a real input: a key, a pointer, a click on its control, or a scroll. */
async function causeTrigger(page, figure, reading, column, play = 0) {
  const target = column
    .locator("[data-step5-target='" + targetOf(figure, reading) + "']")
    .first();
  switch (figure) {
    case 'focus':
      await figureOf(page, figure).locator('h2').click();
      for (let press = 0; press < 40; press++) {
        if (
          await target.evaluate((element) => element === document.activeElement)
        )
          return;
        await page.keyboard.press('Tab');
      }
      throw new Error('the keyboard does not reach the ' + reading + ' button');
    case 'states':
      await column.getByRole('switch').click();
      return;
    case 'hold-false':
      await target.hover();
      return;
    case 'change':
    case 'split':
      await column.getByRole('button', { name: 'Change the value' }).click();
      return;
    case 'pointer': {
      await target.scrollIntoViewIfNeeded();
      const box = await target.boundingBox();
      const y = box.y + box.height / 2;
      // The pointer enters the tile at its left edge, then crosses it to the right one.
      await page.mouse.move(box.x + 4, y);
      await page.mouse.move(box.x + box.width - 4, y, { steps: 24 });
      return;
    }
    case 'loop':
      await column.getByRole('switch').click();
      return;
    case 'layout':
      await column.getByRole('button', { name: LAYOUT_NAMES[play] }).click();
      return;
    case 'in-view':
    case 'stagger':
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(600);
      await target.evaluate((element) =>
        element.scrollIntoView({ block: 'center' }),
      );
      return;
    default:
      throw new Error('no trigger for ' + figure);
  }
}

/** A reading plays its trigger: its traces record a new curve, and each curve is not flat. The layout plays twice, to the front and back: each flight shows its own curve. */
async function assertPlays(page, figure, reading) {
  const column = columnOf(page, figure, reading);
  const label = figure + ' in ' + reading;
  await hydrated(page, column);
  const plays = figure === 'layout' ? LAYOUT_NAMES.length : 1;
  for (let play = 0; play < plays; play++) {
    const flight = plays > 1 ? ' (flight ' + (play + 1) + ')' : '';
    const before = await curvesOf(column);
    await causeTrigger(page, figure, reading, column, play);
    await page.waitForTimeout(SETTLE_MS);
    const after = await curvesOf(column);
    assert.equal(
      after.length,
      figure === 'stagger' ? 2 : 1,
      label + flight + ' draws its traces',
    );
    assert.notDeepEqual(after, before, label + flight + ' records a new play');
    for (const points of after) {
      assert.ok(
        amplitudeOf(points) >= MIN_AMPLITUDE,
        label + flight + ' draws a curve, not a flat trace',
      );
    }
    if (figure === 'layout')
      assert.match(
        await column.innerText(),
        new RegExp('went from ' + LAYOUT_STARTS[play] + ' to'),
        label + flight + ' traces its own flight',
      );
  }
}

/**
 * A state given back eases back, in both readings. The switch turns the state off, and the release is a motion of the tile: it is traced
 * as a new curve, which is not flat. A release that runs no motion records nothing, so the first curve stays in place.
 */
async function assertEasesBack(page, reading) {
  const column = columnOf(page, 'states', reading);
  const label = 'states in ' + reading;
  await hydrated(page, column);
  await causeTrigger(page, 'states', reading, column);
  await page.waitForTimeout(SETTLE_MS);
  const played = await curvesOf(column);
  await causeTrigger(page, 'states', reading, column);
  await page.waitForTimeout(SETTLE_MS);
  const released = await curvesOf(column);
  assert.equal(released.length, 1, label + ' draws its release');
  assert.notDeepEqual(released, played, label + ' records the release');
  assert.ok(
    amplitudeOf(released[0]) >= MIN_AMPLITUDE,
    label + ' eases back: its release is a curve, not a flat trace',
  );
}

/**
 * Wheel-scrolls the page down a few pixels at a time, as a reader does, until the readings of the figure are in the upper part of the
 * view: the readings, not the figure's heading, since the steps of the gate stand between the two. The figure plays as it comes into
 * view, so a fresh page reaches it by scrolling, not by a jump.
 */
async function wheelTo(page, figure) {
  await page.mouse.move(640, 450);
  for (let turn = 0; turn < 400; turn++) {
    const top = await columnOf(page, figure, 'react').evaluate(
      (element) => element.getBoundingClientRect().top,
    );
    if (top < 260) return;
    await page.mouse.wheel(0, 60);
    await page.waitForTimeout(40);
  }
  throw new Error('the wheel does not reach the ' + figure + ' figure');
}

/**
 * The first entry of a figure that plays as it comes into view: on a fresh page, scrolled to, each reading draws that first play. Both
 * readings listen before the play, so the first curve is not lost to a trace that hydrates after its target has played. The islands
 * that hydrate with the page are hydrated before the wheel starts: the reader is not timed against hydration.
 */
async function assertFirstEntry(page, figure) {
  await hydratedWithPage(page);
  await wheelTo(page, figure);
  await page.waitForTimeout(SETTLE_MS);
  for (const reading of READINGS) {
    const column = columnOf(page, figure, reading);
    const label = figure + ' in ' + reading + ' on its first entry';
    const curves = await curvesOf(column);
    assert.equal(
      curves.length,
      figure === 'stagger' ? 2 : 1,
      label + ' draws its traces',
    );
    for (const points of curves)
      assert.ok(
        amplitudeOf(points) >= MIN_AMPLITUDE,
        label + ' draws a curve, not a flat trace',
      );
  }
}

/**
 * The trace of a loop follows it while it runs: once the pause is off, the curve redraws as the breathing goes on, and once the pause is
 * on again the curve stops and stays where it was.
 */
async function assertFollowsLoop(page, reading) {
  const column = columnOf(page, 'loop', reading);
  const label = 'loop in ' + reading;
  await hydrated(page, column);
  await column.getByRole('switch').click();
  await page.waitForTimeout(LOOP_PERIOD_MS * 2);
  const twoPeriods = await curvesOf(column);
  await page.waitForTimeout(LOOP_PERIOD_MS / 2);
  const later = await curvesOf(column);
  assert.equal(twoPeriods.length, 1, label + ' draws its trace while it runs');
  assert.equal(
    later.length,
    1,
    label + ' still draws its trace after two periods',
  );
  for (const points of later)
    assert.ok(
      amplitudeOf(points) >= MIN_AMPLITUDE,
      label + ' draws a curve, not a flat trace',
    );
  assert.notDeepEqual(
    later,
    twoPeriods,
    label + ' redraws its curve as the loop goes on',
  );
  await column.getByRole('switch').click();
  await page.waitForTimeout(300);
  const paused = await curvesOf(column);
  await page.waitForTimeout(LOOP_PERIOD_MS * 2);
  assert.equal(paused.length, 1, label + ' keeps its last curve when paused');
  assert.deepEqual(
    await curvesOf(column),
    paused,
    label + ' stops gaining points once paused',
  );
}

/**
 * The tile of the pointer figure stays inside its column: at rest, at the left end of a pointer sweep, at its right end, and once the
 * pointer has left. The sweep must move the tile, so that the check is not met by a tile that never glides.
 */
async function assertTileInColumn(page, reading) {
  const column = columnOf(page, 'pointer', reading);
  const tile = column
    .locator("[data-step5-target='" + targetOf('pointer', reading) + "']")
    .first();
  const label = 'pointer in ' + reading;
  const inside = async (when) => {
    const frame = await column.boundingBox();
    const box = await tile.boundingBox();
    assert.ok(
      box.x >= frame.x - 0.5 &&
        box.x + box.width <= frame.x + frame.width + 0.5,
      label + ' ' + when + ': the tile lies inside its column',
    );
    return box.x;
  };
  await hydrated(page, column);
  const rest = await inside('at rest');
  const box = await tile.boundingBox();
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + 4, y);
  await page.waitForTimeout(300);
  await inside('at the left end of a sweep');
  await page.mouse.move(box.x + box.width - 4, y, { steps: 24 });
  await page.waitForTimeout(300);
  const far = await inside('at the right end of a sweep');
  assert.ok(
    far - rest >= MIN_GLIDE,
    label + ' glides: its sweep moves the tile to its far end',
  );
  await page.mouse.move(0, 0);
  await page.waitForTimeout(300);
  await inside('once the pointer has left');
}

for (const name of browsers) {
  describe('the step 5a fixture in ' + name, () => {
    let browser;

    before(async () => {
      browser = await browserTypes[name].launch();
    });

    after(async () => {
      await browser?.close();
    });

    it('shows the ten figures, each in a React reading and in an HTML reading', async () => {
      const page = await browser.newPage({
        viewport: { width: 1280, height: 900 },
      });
      try {
        await page.goto(base + PAGE);
        assert.equal(
          await page.locator('[data-step5-figure]').count(),
          FIGURES.length,
        );
        for (const figure of FIGURES) {
          for (const reading of READINGS) {
            assert.equal(
              await columnOf(page, figure, reading).count(),
              1,
              figure + ' has its ' + reading + ' reading',
            );
          }
        }
      } finally {
        await page.close();
      }
    });

    for (const figure of FIGURES) {
      for (const reading of READINGS) {
        it(
          figure +
            ' in ' +
            reading +
            ': the trigger plays with a real input, and its curve is not flat',
          async () => {
            const page = await browser.newPage({
              viewport: { width: 1280, height: 900 },
            });
            try {
              await page.goto(base + PAGE);
              await assertPlays(page, figure, reading);
            } finally {
              await page.close();
            }
          },
        );
      }
    }

    for (const reading of READINGS) {
      it(
        'states in ' +
          reading +
          ': the release eases back, its curve is not flat',
        async () => {
          const page = await browser.newPage({
            viewport: { width: 1280, height: 900 },
          });
          try {
            await page.goto(base + PAGE);
            await assertEasesBack(page, reading);
          } finally {
            await page.close();
          }
        },
      );
    }

    for (const figure of ['in-view', 'stagger']) {
      it(
        figure +
          ': on a fresh page, the first scroll into view draws its curves in both readings',
        async () => {
          const page = await browser.newPage({
            viewport: { width: 1280, height: 900 },
          });
          try {
            await page.goto(base + PAGE);
            await assertFirstEntry(page, figure);
          } finally {
            await page.close();
          }
        },
      );
    }

    it('in view: a card in view when the page loads plays its entry, in both readings', async () => {
      const page = await browser.newPage({
        viewport: { width: 1280, height: IN_VIEW_AT_LOAD_HEIGHT },
      });
      try {
        // Records each motion-start with the card it is sent on, from the first script of the page.
        await page.addInitScript(() => {
          window.__motionStarts = [];
          document.addEventListener(
            'motion-start',
            (event) => {
              window.__motionStarts.push({
                target: event.target.dataset?.step5Target ?? null,
                trigger: event.detail.trigger,
              });
            },
            true,
          );
        });
        await page.goto(base + PAGE);
        for (const reading of READINGS) {
          await page.waitForFunction(
            (target) =>
              window.__motionStarts.some((start) => start.target === target),
            targetOf('in-view', reading),
            { timeout: SETTLE_MS * 4 },
          );
        }
        const starts = await page.evaluate(() => window.__motionStarts);
        for (const reading of READINGS) {
          const label = 'the in-view card in ' + reading;
          assert.deepEqual(
            starts
              .filter((start) => start.target === targetOf('in-view', reading))
              .map((start) => start.trigger),
            ['in-view'],
            label + ' sends one motion-start, of the in-view trigger',
          );
        }
        await page.waitForFunction(
          (targets) =>
            targets.every((target) => {
              const card = document.querySelector(
                '[data-step5-target="' + target + '"]',
              );
              return (
                card !== null &&
                getComputedStyle(card).opacity === '1' &&
                card.getAnimations().length === 0
              );
            }),
          READINGS.map((reading) => targetOf('in-view', reading)),
          { timeout: SETTLE_MS * 4 },
        );
      } finally {
        await page.close();
      }
    });

    it('pointer: the tile stays inside its column at rest, at both ends of a sweep and after it, in both readings (320 and 1280 px)', async () => {
      for (const width of [1280, 320]) {
        const page = await browser.newPage({
          viewport: { width, height: 900 },
        });
        try {
          await page.goto(base + PAGE);
          for (const reading of READINGS)
            await assertTileInColumn(page, reading);
        } finally {
          await page.close();
        }
      }
    });

    it('pointer: before the first move the tile has no animation and sits where its style puts it, in both readings', async () => {
      const page = await browser.newPage({
        viewport: { width: 1280, height: 900 },
      });
      try {
        await page.goto(base + PAGE);
        for (const reading of READINGS) {
          const column = columnOf(page, 'pointer', reading);
          await hydrated(page, column);
          const tile = column
            .locator(
              "[data-step5-target='" + targetOf('pointer', reading) + "']",
            )
            .first();
          const label = 'pointer in ' + reading;
          const rest = await tile.evaluate((element) => ({
            animations: element.getAnimations().length,
            translate: getComputedStyle(element).translate,
          }));
          assert.equal(
            rest.animations,
            0,
            label + ': the tile has an animation before the first move',
          );
          assert.match(
            rest.translate,
            /^(none|0px( 0px)?)$/,
            label +
              ': the tile is moved before the first move (translate ' +
              rest.translate +
              ')',
          );
        }
      } finally {
        await page.close();
      }
    });

    for (const reading of READINGS) {
      it(
        'loop in ' +
          reading +
          ': the trace follows the loop while it runs, and stops when it is paused',
        async () => {
          const page = await browser.newPage({
            viewport: { width: 1280, height: 900 },
          });
          try {
            await page.goto(base + PAGE);
            await assertFollowsLoop(page, reading);
          } finally {
            await page.close();
          }
        },
      );
    }

    it('under reduced motion each reading shows its sentence and no curve', async () => {
      const context = await browser.newContext({
        reducedMotion: 'reduce',
        viewport: { width: 375, height: 800 },
      });
      const page = await context.newPage();
      try {
        await page.goto(base + PAGE);
        for (const figure of FIGURES) {
          for (const reading of READINGS) {
            const column = columnOf(page, figure, reading);
            const label = figure + ' in ' + reading;
            await hydrated(page, column);
            // The trace reads the reduced choice once it has mounted: under load the sentence may come a few frames after hydration.
            await column
              .getByText(REDUCED, { exact: false })
              .first()
              .waitFor({ timeout: 10000 })
              .catch(() => undefined);
            assert.equal(
              await column.locator('polyline').count(),
              0,
              label + ' draws no curve',
            );
            const text = await column.textContent();
            assert.ok(
              text.includes(REDUCED),
              label + ' shows the reduced sentence',
            );
            assert.ok(
              text.includes(REDUCED_PHRASE[figure]),
              label + ' says what its trigger does',
            );
          }
        }
      } finally {
        await context.close();
      }
    });

    it('is in neither the navigation nor the sitemap', async () => {
      const page = await browser.newPage();
      try {
        await page.goto(base + '/motion/');
        const links = await page.$$eval('a[href]', (anchors) =>
          anchors.map((anchor) => anchor.getAttribute('href')),
        );
        assert.ok(
          !links.some((href) => href?.includes('fixtures/step5')),
          'no link to the fixture',
        );
      } finally {
        await page.close();
      }
      const sitemap = await fetch(base + '/sitemap-0.xml');
      if (sitemap.ok)
        assert.ok(
          !(await sitemap.text()).includes('fixtures/step5'),
          'no sitemap entry',
        );
    });
  });
}

/**
 * The probes of the new model (the step 5c plan, Task 7, gaps G1 to G3): an item a React parent adds after the first commit, and the
 * items of the server HTML (G1); a panel re-rendered during its entry (G2); the travel and the time of a presence at three time factors,
 * in React and in HTML (G3).
 */
const PROBE_SCALES = [1, 0.5, 0.25];
/** The re-renders of the overlay probe, as its data-ticks reads them: its TICKS. */
const PROBE_TICKS = '10';
/** The travel of a rise of 120 px, in px: the distance a presence keeps at every time factor. */
const RISE_PX = 120;
/** How far the travel of a probe may differ from the rise, in px. */
const TRAVEL_TOLERANCE_PX = 3;

for (const name of browsers) {
  describe('the probes of the new model on step5-triggers, in ' + name, () => {
    let browser;

    before(async () => {
      browser = await browserTypes[name].launch();
    });

    after(async () => {
      await browser?.close();
    });

    /** Opens the page, scrolls to its probes, and waits until the islands that hydrate with the page are hydrated. */
    async function openProbes() {
      const page = await browser.newPage({
        viewport: { width: 1280, height: 900 },
      });
      await page.goto(base + PAGE);
      await hydratedWithPage(page);
      await page.locator('[data-step5-probes]').scrollIntoViewIfNeeded();
      return page;
    }

    it('G1: an item appended by a React parent reads opacity 0 and a translate of 0 24 px in the layout effect of its parent', async () => {
      const page = await openProbes();
      try {
        const probe = page.locator('[data-step5-probe="appended"]');
        await probe.getByRole('button', { name: 'Add an item' }).click();
        const item = probe.locator('[data-probe-part="added"] > li').last();
        await page.waitForFunction(
          () =>
            document
              .querySelector('[data-probe-part="added"] > li:last-child')
              ?.hasAttribute('data-first-frame'),
          null,
          { timeout: 5000 },
        );
        assert.equal(await item.getAttribute('data-first-frame'), '0|0px 24px');
      } finally {
        await page.close();
      }
    });

    it('G1: the items of the server HTML hydrate with no animation, nothing inline and the phase rest', async () => {
      const page = await openProbes();
      try {
        const items = page.locator('[data-probe-part="hydrated"] > li');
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
      } finally {
        await page.close();
      }
    });

    it('G2: a panel re-rendered ten times during its entry keeps one entry, one motion-start and one motion-end, and the scroll animation', async () => {
      const page = await openProbes();
      try {
        const probe = page.locator('[data-step5-probe="overlay"]');
        await probe.scrollIntoViewIfNeeded();
        await page.waitForFunction(
          () =>
            document.getElementById('probe-scroll')?.getAnimations().length > 0,
          null,
          { timeout: 5000 },
        );
        await page.evaluate((ticks) => {
          window.__probeScroll = document
            .getElementById('probe-scroll')
            .getAnimations()[0];
          const panel = document.getElementById('probe-panel');
          // One series of currentTime per animation of the panel: the entry is one animation per channel (opacity, translate).
          const record = {
            starts: 0,
            ends: 0,
            series: new Map(),
            runningAtLastTick: undefined,
            seen: false,
            done: false,
          };
          window.__probe = record;
          panel.addEventListener('motion-start', () => record.starts++);
          panel.addEventListener('motion-end', () => record.ends++);
          // The sampler runs until the panel's animations have ended (after it has seen one), or for a frame cap.
          let frames = 0;
          const sample = () => {
            const animations = panel.getAnimations();
            for (const animation of animations) {
              if (!record.series.has(animation))
                record.series.set(animation, []);
              record.series.get(animation).push(animation.currentTime);
            }
            if (
              panel.dataset.ticks === ticks &&
              record.runningAtLastTick === undefined
            ) {
              record.runningAtLastTick = animations.some(
                (animation) => animation.playState === 'running',
              );
            }
            if (animations.length > 0) record.seen = true;
            frames += 1;
            if (record.seen && animations.length === 0) record.done = true;
            if (!record.done && frames < 600) requestAnimationFrame(sample);
            else record.done = true;
          };
          requestAnimationFrame(sample);
        }, String(PROBE_TICKS));
        await probe.getByRole('button', { name: 'Open the panel' }).click();
        await page.waitForFunction(
          (ticks) =>
            document.getElementById('probe-panel').dataset.ticks === ticks,
          String(PROBE_TICKS),
          { timeout: 5000 },
        );
        await page.waitForFunction(
          () => window.__probe.done && window.__probe.ends > 0,
          null,
          { timeout: 15000 },
        );
        const record = await page.evaluate(() => {
          const series = [...window.__probe.series.values()];
          return {
            starts: window.__probe.starts,
            ends: window.__probe.ends,
            animations: series.length,
            monotonic: series.every((times) =>
              times.every(
                (time, index) => index === 0 || time >= times[index - 1],
              ),
            ),
            samples: series.reduce((total, times) => total + times.length, 0),
            runningAtLastTick: window.__probe.runningAtLastTick,
            sameScroll: document
              .getElementById('probe-scroll')
              .getAnimations()
              .includes(window.__probeScroll),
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
      } finally {
        await page.close();
      }
    });

    it('O8: an exit moves focus to the restoreFocus read after the last render, not the first one', async () => {
      const page = await openProbes();
      try {
        const probe = page.locator('[data-step5-probe="overlay"]');
        await probe.getByRole('button', { name: 'Open the panel' }).click();
        await page.waitForFunction(
          (ticks) =>
            document.getElementById('probe-panel').dataset.ticks === ticks,
          String(PROBE_TICKS),
          { timeout: 5000 },
        );
        await probe.getByRole('button', { name: 'Close' }).click();
        await page.waitForFunction(
          () =>
            document
              .querySelector('[data-probe-part="latest-opener"]')
              ?.contains(document.activeElement),
          null,
          { timeout: 5000 },
        );
        const focus = await page.evaluate(() => ({
          latest: document
            .querySelector('[data-probe-part="latest-opener"]')
            .contains(document.activeElement),
          earlier: document
            .querySelector('[data-probe-part="earlier-opener"]')
            .contains(document.activeElement),
        }));
        assert.deepEqual(focus, { latest: true, earlier: false });
      } finally {
        await page.close();
      }
    });

    for (const reading of ['react', 'html']) {
      it(`G3 in ${reading}: a rise of 120 px keeps its travel at time factors 1, 0.5 and 0.25, and its time follows the factor`, async () => {
        const page = await openProbes();
        try {
          const probe = page.locator(`[data-step5-probe="travel-${reading}"]`);
          const card = `[data-step5-target="travel-${reading}"]`;
          const travel = {};
          for (const scale of PROBE_SCALES) {
            await probe.evaluate((element, factor) => {
              element.style.setProperty('--udx-motion-scale', String(factor));
            }, scale);
            // The recorder starts before the click, so that the first frame of the entry is read.
            await page.evaluate((selector) => {
              const element = document.querySelector(selector);
              const record = {
                travel: [],
                durations: [],
                seen: false,
                done: false,
              };
              window.__travel = record;
              let frames = 0;
              const sample = () => {
                const translate = getComputedStyle(element).translate;
                record.travel.push(
                  translate === 'none'
                    ? 0
                    : Number.parseFloat(translate.split(' ')[1] ?? '0'),
                );
                const animations = element.getAnimations();
                for (const animation of animations) {
                  record.durations.push(
                    animation.effect.getComputedTiming().activeDuration,
                  );
                }
                if (animations.length > 0) record.seen = true;
                frames += 1;
                if (record.seen && animations.length === 0) record.done = true;
                if (!record.done && frames < 600) requestAnimationFrame(sample);
                else record.done = true;
              };
              requestAnimationFrame(sample);
            }, card);
            await probe.getByRole('button', { name: 'Show the card' }).click();
            await page.waitForFunction(() => window.__travel.done, null, {
              timeout: 15000,
            });
            const readings = await page.evaluate(() => window.__travel);
            const range =
              Math.max(...readings.travel) - Math.min(...readings.travel);
            travel[scale] = { range, time: Math.max(...readings.durations) };
            assert.ok(
              Math.abs(range - RISE_PX) <= TRAVEL_TOLERANCE_PX,
              `at time factor ${scale} the card travels ${range} px, not ${RISE_PX}`,
            );
            // Hide the card again: its exit plays, and the next entry starts from rest.
            await probe.getByRole('button', { name: 'Hide the card' }).click();
            await page.waitForFunction(
              (selector) => {
                const element = document.querySelector(selector);
                return element.getAnimations().length === 0 && element.hidden;
              },
              card,
              { timeout: 15000 },
            );
          }
          const ratio = (scale) => travel[scale].time / travel[1].time;
          assert.ok(
            ratio(0.5) > 0.35 && ratio(0.5) < 0.65,
            `at 0.5 the time is ${ratio(0.5).toFixed(2)} of the time at 1`,
          );
          assert.ok(
            ratio(0.25) > 0.15 && ratio(0.25) < 0.4,
            `at 0.25 the time is ${ratio(0.25).toFixed(2)} of the time at 1`,
          );
        } finally {
          await page.close();
        }
      });
    }
  });
}
