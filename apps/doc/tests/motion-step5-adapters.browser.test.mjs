// The step 5b fixture (spec §8, D2): the ten scenarios of the parity table (§7.2), each in its readings, in a real browser. Each reading is
// driven with real input (a click, a hover) and read from the DOM: the card's state, the motion events the page records, and the readout
// line that says what the reading reads. Under reduced motion each scenario still reaches its end state. The page is in neither the
// navigation nor the sitemap. Run against the built site or astro dev, one engine at a time:
// MOTION_BROWSERS=chromium MOTION_DOC_URL=http://localhost:4322 node --test --test-concurrency=1 tests/motion-step5-adapters.browser.test.mjs
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright';

const base = process.env.MOTION_DOC_URL ?? 'http://localhost:4322';
const PAGE = '/motion/fixtures/step5-adapters';
const browserTypes = { chromium, firefox, webkit };
const browsers = (process.env.MOTION_BROWSERS ?? 'chromium')
  .split(',')
  .map((name) => name.trim());

const ALL_READINGS = ['react', 'angular', 'svelte', 'html'];
const FIGURES = {
  A1: ALL_READINGS,
  A2: ALL_READINGS,
  A3: ALL_READINGS,
  A4: ALL_READINGS,
  A5: ALL_READINGS,
  A6: ALL_READINGS,
  A7: ALL_READINGS,
  A8: ALL_READINGS,
  A9: ALL_READINGS,
  A10: ['react', 'angular', 'svelte'],
};

/** The scenario of each figure, in the words of the parity table (the titles of the page). */
const TITLES = {
  A1: 'Each of the eleven triggers attaches, and detaches with the element',
  A2: 'An input that changes updates in place: a held hover survives it',
  A3: 'An element removed plays its exit before it leaves; coming back cancels it',
  A4: 'present with hidden: hidden on the server, shown with its entry',
  A5: 'Hydrated content plays no entry; an element inserted later plays it',
  A6: 'The first element shown by a click plays its entry',
  A7: 'watch, paused and state change alone, with no new attachment',
  A8: "The start and end events reach the adapter's own listener, once",
  A9: 'The controls: play({ trigger }) and binding(trigger)',
  A10: 'On a Udixio component: the host carries the state, the root the pixels',
};

/** The ten triggers of A1 with the name each binding gives, and the eleventh: the state. Sorted, as the readout sorts them. */
const A1_NAMES = [
  'change',
  'focus',
  'hover',
  'in-view',
  'layout',
  'loop',
  'pointer',
  'press',
  'presence',
  'scroll',
  'state-open',
].sort();
const SAME_HELD = 'same attachment, hover held';

/** Polls a check until it is truthy: a condition the page reaches on its own, such as the end of an exit. */
async function until(
  check,
  { timeout = 5000, message = 'condition not met' } = {},
) {
  const started = Date.now();
  for (;;) {
    const value = await check();
    if (value) return value;
    if (Date.now() - started > timeout) throw new Error(message);
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

/** The locator of one reading of one figure. */
const readingOf = (page, figure, reading) =>
  page.locator(
    '[data-figure="' + figure + '"] [data-reading="' + reading + '"]',
  );

/** The card of a reading, by its name in the data-step5-card attribute. */
const cardOf = (column, name) =>
  column.locator('[data-step5-card="' + name + '"]');

/** The readout line of a reading, as text. */
const readoutOf = async (column) =>
  (await column.locator('[data-readout]').first().textContent())?.trim() ?? '';

/** The motion events the page recorded: each with the card it came from, its type, phase and trigger. */
const recordedEvents = (page) =>
  page.evaluate(() => window.__step5Events ?? []);

/** The events of one card, after an index of the list. */
async function eventsOf(page, card, from = 0) {
  return (await recordedEvents(page))
    .slice(from)
    .filter((event) => event.card === card);
}

/**
 * Scrolls a reading into view and waits until its islands are hydrated: an island hydrates once it is in view. A reading with no island
 * (the HTML one) is ready at once. Then a short pause, so that the page has written its first attributes.
 */
/**
 * Moves the pointer onto the centre of a card. A card that breathes in a loop never stops moving, so Playwright's hover, which waits for
 * the element to be still, would never act: the pointer is placed where the card is, and the loop keeps running under it.
 */
async function hoverCenter(page, locator) {
  await locator.evaluate((node) => node.scrollIntoView({ block: 'center' }));
  const box = await locator.boundingBox();
  assert.ok(box, 'the card has a box');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
}

async function hydrated(page, column) {
  await column.scrollIntoViewIfNeeded();
  const handle = await column.elementHandle();
  await page.waitForFunction(
    (element) =>
      [...element.querySelectorAll('astro-island')].every(
        (island) => !island.hasAttribute('ssr'),
      ),
    handle,
    { timeout: 30000 },
  );
  await page.waitForTimeout(200);
}

/** The name of a reading's card: the figure, the reading, and a part of the figure when it has several cards. */
const name = (figure, reading, part) =>
  part === undefined
    ? figure + '-' + reading
    : figure + '-' + reading + '-' + part;

/**
 * Waits, in the page, until half of the longest running exit of the cards that match a selector has elapsed on the document's timeline:
 * the exit starts with its earliest animation, and ends with the latest end of them. Returns that longest length, and whether each card
 * is still connected at the middle. Measured on the animations' own timeline, so that no round trip of the test shifts the read.
 */
async function atHalfOfExit(page, selector) {
  return page.evaluate(async (selector) => {
    const cards = [...document.querySelectorAll(selector)];
    const running = () =>
      cards.flatMap((card) =>
        card
          .getAnimations({ subtree: true })
          .filter((animation) => animation.playState === 'running'),
      );
    const deadline = performance.now() + 1500;
    while (running().length === 0 && performance.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
    const animations = running();
    const timeline = document.timeline;
    const now = () => timeline.currentTime ?? performance.now();
    const starts = animations.map((animation) => animation.startTime ?? now());
    const start = starts.length === 0 ? now() : Math.min(...starts);
    const ends = animations.map(
      (animation, index) =>
        starts[index] +
        (Number(animation.effect.getComputedTiming().endTime) || 0),
    );
    const longest = Math.max(0, ...ends.map((end) => end - start));
    const middle = start + longest / 2;
    while (now() < middle) {
      await new Promise((resolve) => setTimeout(resolve, 2));
    }
    return { longest, connected: cards.map((card) => card.isConnected) };
  }, selector);
}

/**
 * Whether every card of a locator has left the page: removed, or hidden with its exit over (an HTML card stays in the DOM). A card
 * that is gone from the locator has left too.
 */
async function allLeft(locator) {
  for (const handle of await locator.elementHandles()) {
    const left = await handle.evaluate(
      (node) =>
        !node.isConnected || (node.hidden && node.getAnimations().length === 0),
    );
    if (!left) return false;
  }
  return true;
}

/**
 * The scenarios. Each one causes the scenario with real input in one reading, and asserts what the reading shows. Under reduced motion
 * (`reduced`) the mid-exit reads are skipped: the motion has no duration, and the end state is what is checked.
 */
const SCENARIOS = {
  async A1({ page, column, reading }) {
    await until(async () => (await readoutOf(column)) === A1_NAMES.join(', '), {
      message: 'the readout lists the eleven triggers',
    });
    const card = cardOf(column, name('A1', reading));
    assert.equal(await card.count(), 1);
    await column.getByRole('switch', { name: 'Shown' }).click();
    await until(() => allLeft(card), {
      message: 'the card detaches with its element',
    });
  },

  async A2({ page, column, reading }) {
    const card = cardOf(column, name('A2', reading));
    await hoverCenter(page, card);
    await until(async () => (await readoutOf(column)) === SAME_HELD, {
      message: 'the hover is held',
    });
    await column.getByRole('button', { name: 'Change' }).dispatchEvent('click');
    await until(
      async () =>
        (await eventsOf(page, name('A2', reading))).some(
          (event) => event.trigger === 'change',
        ),
      {
        message: 'the change replays on the card',
      },
    );
    assert.equal(await readoutOf(column), SAME_HELD);
  },

  async A3({ page, column, reading, reduced }) {
    const selector = '[data-step5-card^="' + name('A3', reading) + '-"]';
    const cards = column.locator(selector);
    const switchControl = column.getByRole('switch', { name: 'Shown' });
    assert.equal(await cards.count(), 3);

    // Removed: the three cards are still in the DOM at half of the longest exit, and have left after it.
    await switchControl.click();
    if (!reduced) {
      const mid = await atHalfOfExit(page, selector);
      assert.ok(mid.longest > 0, 'the exit has a duration');
      assert.deepEqual(
        mid.connected,
        [true, true, true],
        'still in the DOM at half of the longest exit',
      );
    }
    await until(() => allLeft(cards), {
      timeout: 8000,
      message: 'the cards have left after their exit',
    });

    // Brought back: one set is left, not inert, at rest.
    await switchControl.click();
    await until(async () => (await cards.count()) === 3, {
      message: 'one set of three is left',
    });
    for (const handle of await cards.elementHandles()) {
      assert.equal(
        await handle.evaluate((node) => node.hasAttribute('inert')),
        false,
      );
    }

    // Brought back during the exit: switched off, then on again at half of the longest exit.
    await switchControl.click();
    if (!reduced) await atHalfOfExit(page, selector);
    await switchControl.click();
    // The cancelled entry ends at rest: one set of three, none inert, each with its phase at rest.
    await until(
      async () => {
        if ((await cards.count()) !== 3) return false;
        for (const handle of await cards.elementHandles()) {
          const settled = await handle.evaluate(
            (node) =>
              !node.hasAttribute('inert') &&
              node.getAttribute('data-motion-phase') === 'rest',
          );
          if (!settled) return false;
        }
        return true;
      },
      { timeout: 8000, message: 'the cancelled cards are one set, at rest' },
    );
  },

  async A4({ page, column, reading }) {
    const card = cardOf(column, name('A4', reading));
    const hidden = () => card.first().evaluate((node) => node.hidden);
    assert.equal(await hidden(), true, 'hidden in the server HTML');
    const from = (await recordedEvents(page)).length;
    await column.getByRole('switch', { name: 'Shown' }).click();
    await until(async () => !(await hidden()), {
      message: 'the card is shown',
    });
    await until(
      async () =>
        (await eventsOf(page, name('A4', reading), from)).some(
          (event) =>
            event.type === 'motion-start' &&
            event.phase === 'enter' &&
            event.trigger === 'presence',
        ),
      { message: 'the card plays its entry' },
    );
    await until(
      async () =>
        (await card.first().getAttribute('data-motion-phase')) === 'rest' ||
        reading === 'html',
      {
        message: 'the entry ends at rest',
      },
    );
    await column.getByRole('switch', { name: 'Shown' }).click();
    await until(async () => await hidden(), {
      message: 'hidden once its exit has ended',
    });
    const exits = (await eventsOf(page, name('A4', reading), from)).filter(
      (event) => event.phase === 'exit',
    );
    assert.ok(
      exits.some((event) => event.type === 'motion-start'),
      'the exit started',
    );
  },

  async A5({ page, column, reading }) {
    await page.waitForTimeout(300);
    const painted = name('A5', reading, 'painted');
    assert.deepEqual(
      (await eventsOf(page, painted)).filter(
        (event) => event.type === 'motion-start',
      ),
      [],
      'the painted card plays no entry',
    );
    await column.getByRole('switch', { name: 'Shown' }).click();
    await until(
      async () =>
        (await eventsOf(page, name('A5', reading, 'late'))).some(
          (event) => event.type === 'motion-start' && event.phase === 'enter',
        ),
      { message: 'the inserted card plays its entry' },
    );
  },

  async A6({ page, column, reading }) {
    const late = name('A6', reading, 'late');
    assert.equal(
      await cardOf(column, late).count(),
      0,
      'no card before the click',
    );
    const from = (await recordedEvents(page)).length;
    await column.getByRole('switch', { name: 'Shown' }).click();
    await until(
      async () =>
        (await eventsOf(page, late, from)).some(
          (event) =>
            event.type === 'motion-start' &&
            event.phase === 'enter' &&
            event.trigger === 'presence',
        ),
      { timeout: 1500, message: 'the entry starts in the task of the click' },
    );
  },

  async A7({ page, column, reading }) {
    const card = cardOf(column, name('A7', reading));
    await hoverCenter(page, card);
    await until(async () => (await readoutOf(column)) === SAME_HELD, {
      message: 'the hover is held',
    });
    const button = column.getByRole('button', { name: 'Change' });
    for (let press = 1; press <= 2; press++) {
      await button.dispatchEvent('click');
      await until(
        async () =>
          (await eventsOf(page, name('A7', reading))).filter(
            (event) => event.trigger === 'change',
          ).length >= press,
        {
          message: 'the change replays on each press',
        },
      );
      assert.equal(
        await readoutOf(column),
        SAME_HELD,
        'the attachment and the hover are kept',
      );
    }
  },

  async A8({ page, column, reading }) {
    const readout = () => readoutOf(column);
    await until(async () => (await readout()) === 'starts 0, ends 0', {
      message: 'the counts start at zero',
    });
    const button = column.getByRole('button', { name: 'Change' });
    await button.dispatchEvent('click');
    await until(async () => (await readout()) === 'starts 1, ends 1', {
      timeout: 6000,
      message: 'one start and one end for one change',
    });
    await page.waitForTimeout(400);
    assert.equal(
      await readout(),
      'starts 1, ends 1',
      "the child's events are not counted",
    );
    const childEvents = await eventsOf(page, name('A8', reading, 'child'));
    assert.ok(
      childEvents.some((event) => event.type === 'motion-start'),
      'the child plays its own change',
    );
    await button.dispatchEvent('click');
    await until(async () => (await readout()) === 'starts 2, ends 2', {
      timeout: 6000,
      message: 'one more start and end for one more change',
    });
  },

  async A9({ page, column, reading }) {
    await until(
      async () => (await readoutOf(column)) === "binding is the core's",
      {
        message: 'the replay control binds the core binding',
      },
    );
    const from = (await recordedEvents(page)).length;
    await column.getByRole('button', { name: 'Replay' }).click();
    await until(
      async () =>
        (await eventsOf(page, name('A9', reading), from)).some(
          (event) =>
            event.type === 'motion-start' && event.trigger === 'change',
        ),
      { message: 'Replay plays the change trigger' },
    );
  },

  async A10({ page, column, reading, reduced }) {
    const cardName = name('A10', reading);
    const card = cardOf(column, cardName);
    // The host is the element that carries the state and dispatches the motion events; the root is the Card's own box, that plays the
    // exit. In React the card is the root and the host is its wrapper, display: contents while it is shown and while its exit plays
    // (Motion.tsx). In Angular the card is the host, the <udx-card> element, display: contents too, and the root is its first element
    // child, the Card's div. In Svelte the Card has no element of its own around its root: the card is both.
    const host = reading === 'react' ? card.locator('xpath=..') : card;
    const isHidden = () => host.first().evaluate((node) => node.hidden);
    const displayOf = () =>
      host.first().evaluate((node) => getComputedStyle(node).display);
    assert.equal(await isHidden(), false, 'shown at first');
    await armExitSampler(page, cardName, reading);
    await column.getByRole('switch', { name: 'Shown' }).click();
    await until(async () => await isHidden(), {
      message: 'the host is hidden at the exit',
    });
    // Under reduced motion the exit has no animation, so the end state (hidden) is all there is to read.
    if (reduced) return;
    // The state is read in the page, in the first frame of the exit: the exit lasts a quarter of a second, and a read made after a round
    // trip to the page can come once it has ended.
    const sample = await until(() => exitSampleOf(page, cardName), {
      message: 'the exit starts',
    });
    assert.equal(sample.phase, 'exit');
    assert.equal(sample.inert, true, 'the host is inert during the exit');
    // The root is the box that stays displayed and plays the exit, in every reading.
    assert.ok(sample.rects > 0, 'the root stays displayed through its exit');
    assert.ok(sample.animations > 0, 'the root plays the exit');
    // Once the exit has ended the host is display: none.
    await until(async () => (await displayOf()) === 'none', {
      message: 'the host is display: none once the exit ends',
    });
  },
};

/**
 * Arms a sampler of the exit of one card, in the page: on the motion-start with phase exit that the card's host dispatches, it reads the
 * state of the host and of the root in the next animation frame and keeps it in `window.__step5ExitSamples`. Which element is the host
 * and which the root depends on the reading (see A10).
 */
function armExitSampler(page, cardName, reading) {
  return page.evaluate(
    ({ cardName, reading }) => {
      const scope = window;
      scope.__step5ExitSamples = scope.__step5ExitSamples ?? {};
      const card = document.querySelector(
        '[data-step5-card="' + cardName + '"]',
      );
      const host = reading === 'react' ? card.parentElement : card;
      const root = reading === 'angular' ? card.firstElementChild : card;
      document.addEventListener(
        'motion-start',
        (event) => {
          if (event.target !== host) return;
          if (event.detail?.phase !== 'exit') return;
          if (cardName in scope.__step5ExitSamples) return;
          scope.__step5ExitSamples[cardName] = null;
          requestAnimationFrame(() => {
            scope.__step5ExitSamples[cardName] = {
              phase: host.getAttribute('data-motion-phase'),
              inert: host.hasAttribute('inert'),
              hidden: host.hidden,
              rects: root.getClientRects().length,
              animations: root.getAnimations({ subtree: true }).length,
            };
          });
        },
        true,
      );
    },
    { cardName, reading },
  );
}

/** The sample of a card's exit that `armExitSampler` took, or null until it has been taken. */
const exitSampleOf = (page, cardName) =>
  page.evaluate(
    (cardName) => window.__step5ExitSamples?.[cardName] ?? null,
    cardName,
  );

/** Opens the page in a fresh context, and hands its page to the body of a test. */
async function withPage(browser, body, options = {}) {
  const context = await browser.newContext(options);
  try {
    const page = await context.newPage();
    await page.goto(base + PAGE);
    await page.waitForLoadState('load');
    await body(page);
  } finally {
    await context.close();
  }
}

for (const browserName of browsers) {
  describe('step 5b adapters, ' + browserName, () => {
    let browser;
    before(async () => {
      browser = await browserTypes[browserName].launch();
    });
    after(async () => {
      await browser?.close();
    });

    it('the page shows ten figures, each with its readings', async () => {
      await withPage(browser, async (page) => {
        for (const [figure, readings] of Object.entries(FIGURES)) {
          const section = page.locator('[data-figure="' + figure + '"]');
          assert.equal(await section.count(), 1, figure + ' is on the page');
          assert.equal(
            await section.locator('[data-reading]').count(),
            readings.length,
            figure + ' has its readings',
          );
        }
      });
    });

    for (const [figure, readings] of Object.entries(FIGURES)) {
      for (const reading of readings) {
        it(figure + ' in ' + reading + ': ' + TITLES[figure], async () => {
          await withPage(browser, async (page) => {
            const column = readingOf(page, figure, reading);
            await hydrated(page, column);
            await SCENARIOS[figure]({ page, column, reading, reduced: false });
          });
        });
      }
    }

    it('under reduced motion each figure still reaches its end state', async () => {
      await withPage(
        browser,
        async (page) => {
          for (const figure of Object.keys(FIGURES)) {
            const reading = FIGURES[figure][0];
            const column = readingOf(page, figure, reading);
            await hydrated(page, column);
            await SCENARIOS[figure]({ page, column, reading, reduced: true });
          }
        },
        { reducedMotion: 'reduce' },
      );
    });

    it('is in neither the navigation nor the sitemap', async () => {
      await withPage(browser, async (page) => {
        await page.goto(base + '/motion/');
        const links = await page.$$eval('a[href]', (anchors) =>
          anchors.map((anchor) => anchor.getAttribute('href')),
        );
        assert.ok(
          !links.some((href) => href?.includes('fixtures/step5')),
          'no link to the fixture',
        );
      });
      const sitemap = await fetch(base + '/sitemap-0.xml');
      if (sitemap.ok)
        assert.ok(
          !(await sitemap.text()).includes('fixtures/step5'),
          'no sitemap entry',
        );
    });
  });
}
