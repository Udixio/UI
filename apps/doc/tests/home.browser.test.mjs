// Run against a served site: MOTION_BROWSERS=chromium,firefox,webkit MOTION_DOC_URL=http://localhost:4322 node --test tests/home.browser.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright';
import { STEP } from '../src/components/home/steps.ts';

const base = process.env.MOTION_DOC_URL ?? 'http://localhost:4322';
const browserTypes = { chromium, firefox, webkit };
const browsers = (process.env.MOTION_BROWSERS ?? 'chromium')
  .split(',')
  .map((name) => name.trim());

const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 760 };
const NAMES = Object.keys(STEP);

const disc = (page) => page.locator('[data-disc]');
const scene = (page, name) => page.locator(`[data-scene="${STEP[name]}"]`);
/** The element that the disc stands for. The day is the one that the DatePicker marks as selected. */
const place = (page, name) =>
  scene(page, name).locator(
    name === 'date' ? '[aria-selected=true] button' : '[data-place]',
  );

const until = async (read, isDone, message) => {
  const end = Date.now() + 10_000;
  let value;
  do {
    value = await read();
    if (isDone(value)) return value;
    await new Promise((resolve) => setTimeout(resolve, 50));
  } while (Date.now() < end);
  assert.fail(`${message}: ${JSON.stringify(value)}`);
};

/** How far the disc is from an element, in pixels, on its worst side. */
const gap = async (page, target) => {
  const [a, b] = await Promise.all([
    disc(page).boundingBox(),
    target.boundingBox(),
  ]);
  if (!a || !b) return Infinity;
  return Math.max(
    ...['x', 'y', 'width', 'height'].map((side) => Math.abs(a[side] - b[side])),
  );
};
const landsOn = (page, name) =>
  until(
    () => gap(page, place(page, name)),
    (distance) => distance < 2,
    `the disc does not land on its place in "${name}"`,
  );

/** Puts a step under the eyes of the reader at once, and does nothing more: the page plays the step by itself. */
const jump = (page, name) =>
  page
    .locator('[data-step]')
    .nth(STEP[name])
    .evaluate((step) => {
      const top = step.getBoundingClientRect().top + window.scrollY;
      const bar = window.innerWidth < 600 ? 64 : 0;
      window.scrollTo({ top: top - bar, behavior: 'instant' });
    });
/** The share of a scene that its circle shows. */
const isWhole = (page, name) =>
  scene(page, name).evaluate(
    (element) =>
      getComputedStyle(element).visibility === 'visible' &&
      element.getAnimations().length === 0,
  );
async function read(page, name) {
  await jump(page, name);
  await until(
    () => isWhole(page, name),
    Boolean,
    `the scene of "${name}" does not open`,
  );
}

const ground = (page) =>
  page
    .locator('[data-home]')
    .evaluate((home) => getComputedStyle(home).backgroundColor);
const brightness = (color) =>
  color
    .match(/[\d.]+/g)
    .slice(0, 3)
    .reduce((sum, channel) => sum + Number(channel), 0) / 3;

for (const name of browsers) {
  test(`${name}: the home page`, async (t) => {
    const browser = await browserTypes[name].launch();
    t.after(() => browser.close());

    const open = async (options) => {
      const context = await browser.newContext({
        viewport: DESKTOP,
        ...options,
      });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.goto(base + '/', { waitUntil: 'load' });
      await disc(page).waitFor();
      return { page, errors };
    };
    /** A page for one test, closed at its end, which fails on an error of the page. */
    const on = (title, run, options, skip = false) =>
      t.test(title, { skip }, async () => {
        const { page, errors } = await open(options);
        await run(page);
        assert.deepEqual(errors, []);
        await page.context().close();
      });

    for (const viewport of [DESKTOP, PHONE])
      await on(
        `at ${viewport.width} px, the disc is a part of every scene, down the page and back up`,
        async (page) => {
          for (const step of [...NAMES, ...NAMES.toReversed()]) {
            await read(page, step);
            await landsOn(page, step);
            const others = NAMES.filter((other) => other !== step);
            for (const other of others)
              assert.ok(
                await scene(page, other).evaluate((element) => element.inert),
                `"${other}" can be used under "${step}"`,
              );
          }
          const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth - window.innerWidth,
          );
          assert.ok(overflow <= 0, `the page is ${overflow} px too wide`);
        },
        { viewport },
      );

    await on(
      'the words of a step are beside its scene, or under it on a phone',
      async (page) => {
        for (const viewport of [DESKTOP, { width: 1100, height: 700 }, PHONE]) {
          await page.setViewportSize(viewport);
          for (const step of NAMES.slice(1, -1)) {
            await read(page, step);
            const covered = await page.evaluate((index) => {
              const heading = document
                .querySelectorAll('[data-step]')
                [index].querySelector('h2');
              const range = document.createRange();
              range.selectNodeContents(heading);
              const words = range.getBoundingClientRect();
              return [
                ...document.querySelector(`[data-scene="${index}"]`).children,
              ].some((part) => {
                const box = part.getBoundingClientRect();
                return (
                  box.left < words.right &&
                  box.right > words.left &&
                  box.top < words.bottom &&
                  box.bottom > words.top
                );
              });
            }, STEP[step]);
            assert.ok(!covered, `"${step}" at ${viewport.width} px`);
          }
        }
      },
    );

    await on(
      'a scene gets its component when the reader comes close, and the links to the components are there from the start',
      async (page) => {
        const days = scene(page, 'date').locator('[role=gridcell]');
        const links = scene(page, 'kind').locator('a[href^="/components/"]');
        assert.equal(await days.count(), 0);
        assert.equal(await links.count(), 16);
        await page.evaluate(() => window.scrollBy(0, 60));
        await days.first().waitFor({ state: 'attached' });
        assert.ok(
          await scene(page, 'date').evaluate((element) => element.inert),
          'the calendar opens before its step',
        );
      },
    );

    await on('the switch turns on by itself, then obeys', async (page) => {
      const control = page.getByRole('switch', { name: 'Light the page' });
      const checked = () => control.getAttribute('aria-checked');
      await until(checked, (value) => value === 'true', 'the switch is off');
      await landsOn(page, 'switch');
      await control.click();
      await until(checked, (value) => value === 'false', 'the switch is on');
      await landsOn(page, 'switch');
    });

    await on('the disc is the day that is picked', async (page) => {
      await read(page, 'date');
      await landsOn(page, 'date');
      await page.locator('[data-date="Thu May 20 2027"]').click();
      await landsOn(page, 'date');
      // The number is over the disc, at the place of the day.
      const number = page
        .locator('[data-lens]')
        .getByText('20', { exact: true });
      assert.ok((await gap(page, number.locator('..'))) < 2);
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('Enter');
      await page
        .locator('[data-lens]')
        .getByText('21', { exact: true })
        .waitFor();
      await landsOn(page, 'date');
    });

    await on(
      'the dock gives each family of components, ready to use',
      async (page) => {
        await read(page, 'kind');
        const dock = page.getByRole('group', {
          name: 'Families of components',
        });
        const families = {
          Act: ['Button', 'SplitButton', 'IconButton', 'Fab'],
          Choose: ['Switch', 'Chips', 'Slider', 'RadioGroup'],
          Write: ['Search', 'TextField', 'Select'],
          'Get around': ['Tabs', 'Toolbar'],
          'Keep informed': ['ProgressIndicator', 'Badge', 'Tooltip'],
        };
        const links = scene(page, 'kind').getByRole('link');
        for (const [family, components] of Object.entries(families)) {
          await dock.getByRole('button', { name: family }).click();
          await landsOn(page, 'kind');
          // Only the components of the family can be seen and reached.
          await until(
            () => links.allTextContents(),
            (names) => names.join() === components.join(),
            family,
          );
          for (const link of await links.all()) {
            const href = await link.getAttribute('href');
            const response = await page.request.get(base + href);
            assert.equal(response.status(), 200, href);
          }
        }
        await dock.getByRole('button', { name: 'Write' }).click();
        const city = page.getByRole('textbox', { name: 'City' });
        await city.fill('Porto');
        assert.equal(await city.inputValue(), 'Porto');
      },
    );

    await on(
      'the disc slides under the icons of the dock, which stay where they are',
      async (page) => {
        await read(page, 'kind');
        await landsOn(page, 'kind');
        const trip = await page.evaluate(
          () =>
            new Promise((resolve) => {
              const dock = document.querySelector(
                '[aria-label="Families of components"]',
              );
              const lens = document.querySelector('[data-lens]');
              const below = [...dock.querySelectorAll('svg')];
              const above = [...lens.querySelectorAll('svg')];
              const at = (icon) => icon.getBoundingClientRect().x;
              const start = below.map(at);
              const seen = { frames: 0, off: 0, apart: 0, passed: 0 };
              dock.querySelector('button:last-of-type').click();
              const end = performance.now() + 1000;
              const look = () => {
                const box = document
                  .querySelector('[data-disc]')
                  .getBoundingClientRect();
                const [, x] = getComputedStyle(lens)
                  .clipPath.match(/[\d.]+/g)
                  .map(Number);
                const middle = box.x + box.width / 2;
                seen.frames++;
                seen.off = Math.max(
                  seen.off,
                  Math.abs(middle - lens.getBoundingClientRect().x - x),
                );
                seen.apart = Math.max(
                  seen.apart,
                  ...below.map((icon, index) =>
                    Math.max(
                      Math.abs(at(icon) - start[index]),
                      Math.abs(at(above[index]) - start[index]),
                    ),
                  ),
                );
                if (middle > start[2] && middle < start[4]) seen.passed++;
                if (performance.now() < end) requestAnimationFrame(look);
                else resolve(seen);
              };
              requestAnimationFrame(look);
            }),
        );
        assert.ok(trip.passed > 2, 'the disc does not cross the dock');
        assert.ok(trip.apart < 1, `an icon moves by ${trip.apart} px`);
        assert.ok(trip.off < 2, `the colors are ${trip.off} px off the disc`);
      },
    );

    await on(
      'a finger along the dock takes the disc from family to family',
      async (page) => {
        await read(page, 'kind');
        const dock = page.getByRole('group', {
          name: 'Families of components',
        });
        const pressed = () =>
          dock.locator('[aria-pressed=true]').getAttribute('aria-label');
        const box = await dock.boundingBox();
        const y = box.y + box.height / 2;
        const x = (index) => box.x + (box.width * (index + 0.5)) / 5;
        const touch = await page.context().newCDPSession(page);
        const send = (type, touchPoints) =>
          touch.send('Input.dispatchTouchEvent', { type, touchPoints });
        await send('touchStart', [{ x: x(0), y }]);
        for (let at = 0; at <= 3; at += 0.25)
          await send('touchMove', [{ x: x(at), y }]);
        assert.equal(await pressed(), 'Get around');
        await send('touchEnd', []);
        await landsOn(page, 'kind');
        assert.equal(await pressed(), 'Get around');
      },
      { viewport: PHONE, isMobile: true, hasTouch: true },
      // The touches are sent through the protocol of Chromium.
      name !== 'chromium',
    );

    await on(
      'the wheel sets the theme of the page and of the file',
      async (page) => {
        await read(page, 'wheel');
        const wheel = page.getByRole('slider', {
          name: 'Hue of the source color',
        });
        await wheel.focus();
        await page.keyboard.press('PageUp');
        const hue = Number(await wheel.getAttribute('aria-valuenow'));
        const before = await ground(page);
        for (let press = 0; press < 4; press++)
          await page.keyboard.press('PageUp');
        assert.equal(
          Number(await wheel.getAttribute('aria-valuenow')),
          (hue + 120) % 360,
        );
        await landsOn(page, 'wheel');
        await until(
          () => ground(page),
          (color) => color !== before,
          'the page keeps its color',
        );
        const source = await wheel.getAttribute('aria-valuetext');
        await page.getByText(`sourceColor: '${source}'`).waitFor();
      },
    );

    await on(
      'the contrast and the mode move the roles, and leave the site alone',
      async (page) => {
        await read(page, 'tones');
        await page.getByRole('switch', { name: 'Dark', exact: true }).click();
        await until(
          async () => brightness(await ground(page)),
          (value) => value > 200,
          'the page stays dark',
        );
        await landsOn(page, 'tones');
        const before = (await disc(page).boundingBox()).x;
        await page.getByRole('slider', { name: 'Contrast' }).focus();
        await page.keyboard.press('End');
        await until(
          async () => (await disc(page).boundingBox()).x,
          (x) => x > before + 20,
          'the role keeps its tone',
        );
        await page.getByText('contrastLevel: 1').waitFor();
        assert.ok(
          await page.evaluate(() => document.body.classList.contains('dark')),
        );
      },
    );

    await on('the springs go and come back', async (page) => {
      await read(page, 'springs');
      const side = async () => (await disc(page).boundingBox()).x;
      const start = await side();
      await until(side, (x) => x > start + 300, 'the springs do not start');
      await landsOn(page, 'springs');
      // The disc never leaves the lane by more than the bounce of its spring.
      const lane = await scene(page, 'springs')
        .getByRole('button')
        .boundingBox();
      const xs = await page.evaluate(
        () =>
          new Promise((resolve) => {
            const seen = [];
            [...document.querySelectorAll('button')]
              .find((button) => button.textContent.includes('Send them back'))
              .click();
            const end = performance.now() + 900;
            const look = () => {
              seen.push(
                document.querySelector('[data-disc]').getBoundingClientRect().x,
              );
              if (performance.now() < end) requestAnimationFrame(look);
              else resolve(seen);
            };
            look();
          }),
      );
      assert.ok(Math.min(...xs) > lane.x - 40, `${Math.min(...xs)}`);
      await landsOn(page, 'springs');
    });

    await on('the button becomes the form, and back', async (page) => {
      await read(page, 'open');
      const save = scene(page, 'open').getByRole('button', { name: 'Save' });
      await save.waitFor();
      await landsOn(page, 'open');
      await save.click();
      await page.getByRole('button', { name: 'New event' }).waitFor();
      await landsOn(page, 'open');
    });

    await on(
      'each framework has its install command and guide',
      async (page) => {
        await read(page, 'framework');
        for (const framework of ['Angular', 'Svelte', 'React']) {
          await page.getByRole('radio', { name: framework }).click();
          await landsOn(page, 'framework');
          const id = framework.toLowerCase();
          await page.getByText(`npm install @udixio/ui-${id} `).waitFor();
          const guide = page.getByRole('link', { name: 'Open the guide' });
          assert.equal(await guide.getAttribute('href'), `/get-started/${id}`);
        }
      },
    );

    await on(
      'with reduced motion, every scene is there at once and nothing plays by itself for long',
      async (page) => {
        for (const step of NAMES) {
          await jump(page, step);
          await page.waitForTimeout(150);
          assert.ok(await isWhole(page, step), step);
          assert.ok((await gap(page, place(page, step))) < 2, step);
        }
        await read(page, 'wheel');
        const wheel = page.getByRole('slider', {
          name: 'Hue of the source color',
        });
        const hue = await wheel.getAttribute('aria-valuenow');
        await page.waitForTimeout(2500);
        assert.equal(await wheel.getAttribute('aria-valuenow'), hue);
      },
      { reducedMotion: 'reduce' },
    );

    await on('the page follows the mode of the site', async (page) => {
      await read(page, 'date');
      const dark = brightness(await ground(page));
      await page.getByRole('button', { name: 'Switch to light mode' }).click();
      await until(
        async () => brightness(await ground(page)),
        (value) => value > dark + 60,
        'the page stays dark',
      );
    });
  });
}
