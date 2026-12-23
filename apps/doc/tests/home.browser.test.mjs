// Run against a served site: MOTION_BROWSERS=chromium,firefox,webkit MOTION_DOC_URL=http://localhost:4322 node --test tests/home.browser.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright';

const base = process.env.MOTION_DOC_URL ?? 'http://localhost:4322';
const browserTypes = { chromium, firefox, webkit };
const browsers = (process.env.MOTION_BROWSERS ?? 'chromium')
  .split(',')
  .map((name) => name.trim());

const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 664 };
const FRAMEWORKS = ['react', 'angular', 'svelte'];
/** The scroll, in screens, where each scene of the pinned stage rests (src/components/home/journeyBeats.ts). */
const REST = { react: 7.45, angular: 8, svelte: 8.6 };
/** The headings of the stage: the opening, the roles, five variants, the brand, the sub-theme, two contrasts, the file, three frameworks. */
const HEADINGS = 15;

const scene = (page, name) => page.locator(`[data-journey-scene="${name}"]`);
/** The top row of the room control in a framework's scene: it is drawn by the adapter, unlike the frame around the panel. */
const panel = (page, name) =>
  scene(page, name)
    .locator('div', { hasText: /^\s*Living room/ })
    .last();

async function scrollToScreens(page, screens) {
  await page.evaluate((count) => {
    const stage = document.querySelector('[data-journey-stage]').offsetHeight;
    window.scrollTo({ top: count * stage, behavior: 'instant' });
  }, screens);
}

/** Whether a point of an element is what the visitor sees there. */
const isUncovered = (locator) =>
  locator.evaluate((element) => {
    const box = element.getBoundingClientRect();
    const hit = document.elementFromPoint(box.x + box.width / 2, box.y + 8);
    return hit !== null && (element.contains(hit) || hit.contains(element));
  });

const until = async (read, expected, message) => {
  const end = Date.now() + 10_000;
  let value;
  do {
    value = await read();
    if (value === expected) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  } while (Date.now() < end);
  assert.equal(value, expected, message);
};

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
      // Under reduced motion nothing follows the scroll, so there is no range to wait for.
      if (options?.reducedMotion !== 'reduce')
        await page.waitForFunction(() =>
          document
            .querySelector('[data-journey-beat]')
            ?.hasAttribute('data-motion-scroll-range'),
        );
      return { page, errors };
    };

    await t.test(
      'the panel never covers the words on a small laptop',
      async () => {
        const { page, errors } = await open({
          viewport: { width: 1024, height: 700 },
        });
        /** The lines of text of a scene whose end shows something else. */
        const coveredLines = (id) =>
          scene(page, id)
            .first()
            .evaluate((element) =>
              [...element.querySelectorAll('h1, h2, p, pre')].flatMap(
                (text) => {
                  const range = document.createRange();
                  range.selectNodeContents(text);
                  return [...range.getClientRects()]
                    .filter(({ width }) => width > 1)
                    .filter(({ right, top, height }) => {
                      const hit = document.elementFromPoint(
                        right - 1,
                        top + height / 2,
                      );
                      return !text.contains(hit);
                    })
                    .map(
                      ({ right, top }) => `${text.textContent} ${right},${top}`,
                    );
                },
              ),
            );
        for (const [id, screens] of Object.entries({ hero: 0, ...REST })) {
          await scrollToScreens(page, screens);
          await until(
            async () => (await coveredLines(id)).join('\n'),
            '',
            `every line of the ${id} scene is readable`,
          );
        }
        assert.deepEqual(errors, []);
        await page.context().close();
      },
    );

    await t.test('a swatch gives the whole page another color', async () => {
      const { page, errors } = await open();
      const background = () =>
        page
          .getByRole('link', { name: 'Get started' })
          .last()
          .evaluate((link) => getComputedStyle(link).backgroundColor);
      const before = await background();
      const coral = page.getByRole('button', { name: 'Coral' }).first();
      await until(async () => {
        await coral.click();
        return coral.getAttribute('aria-pressed');
      }, 'true');
      await until(
        async () => (await background()) !== before,
        true,
        'the button is repainted',
      );
      assert.deepEqual(errors, []);
      await page.context().close();
    });

    await t.test(
      'the theme file and its steps are computed again from the color the visitor picks',
      async () => {
        const { page, errors } = await open();
        const step = (id) => page.locator(`[data-theme-step="${id}"]`).first();
        const read = () =>
          page.evaluate(() => ({
            source: [
              ...new Set(
                [...document.querySelectorAll('[data-theme-source]')].map(
                  (element) => element.textContent,
                ),
              ),
            ],
            contrasts: [
              ...document.querySelectorAll('[data-theme-contrast]'),
            ].map((element) => parseFloat(element.textContent)),
          }));
        const field = (id) =>
          step(id).evaluate((element) => getComputedStyle(element).color);
        const before = await field('vibrant');
        const lagoon = page.getByRole('button', { name: 'Lagoon' }).first();
        await until(async () => {
          await lagoon.click();
          return (await read()).source.join();
        }, '#00C2A8');
        assert.notEqual(await field('vibrant'), before);
        const [standard, high] = (await read()).contrasts;
        assert.ok(high > standard + 1, `${standard} to ${high}`);
        assert.deepEqual(errors, []);
        await page.context().close();
      },
    );

    await t.test(
      'the settings at the end change the theme of the whole site',
      async () => {
        const { page, errors } = await open();
        const colors = () =>
          page.evaluate(() => {
            const style = getComputedStyle(document.body);
            return [
              style.getPropertyValue('--color-secondary'),
              style.getPropertyValue('--color-on-surface-variant'),
            ].join();
          });
        const start = await colors();
        const vibrant = page.getByRole('button', {
          name: 'Vibrant',
          exact: true,
        });
        await vibrant.scrollIntoViewIfNeeded();
        await until(async () => {
          await vibrant.click();
          return vibrant.getAttribute('aria-pressed');
        }, 'true');
        await until(async () => (await colors()) !== start, true, 'variant');

        const variant = await colors();
        const contrast = page.getByRole('slider', { name: 'Contrast' });
        await contrast.focus();
        await page.keyboard.press('End');
        assert.equal(await contrast.getAttribute('aria-valuenow'), '1');
        await until(async () => (await colors()) !== variant, true, 'contrast');
        assert.deepEqual(errors, []);
        await page.context().close();
      },
    );

    await t.test(
      'each framework uncovers the panel at the same place, with the same state',
      async () => {
        const { page, errors } = await open();
        const boxes = [];
        for (const framework of FRAMEWORKS) {
          await scrollToScreens(page, REST[framework]);
          await until(
            () => isUncovered(scene(page, framework).getByRole('heading')),
            true,
            `${framework} is shown`,
          );
          boxes.push(await panel(page, framework).boundingBox());
        }
        assert.deepEqual(
          boxes[1],
          boxes[0],
          'Angular draws the panel where React does',
        );
        assert.deepEqual(
          boxes[2],
          boxes[0],
          'Svelte draws the panel where React does',
        );

        const night = scene(page, 'svelte').getByRole('button', {
          name: 'Night',
        });
        await until(
          async () => {
            await night.click();
            return scene(page, 'react').getByText('Heating to 17°').count();
          },
          1,
          'React follows a change made in Svelte',
        );
        await until(
          () => scene(page, 'angular').getByText('Heating to 17°').count(),
          1,
          'Angular follows it too',
        );
        assert.deepEqual(errors, []);
        await page.context().close();
      },
    );

    await t.test(
      'another language turns the wall around, with its dates and its texts',
      async () => {
        const { page, errors } = await open();
        const arabic = page.getByRole('button', { name: 'العربية' });
        await arabic.scrollIntoViewIfNeeded();
        await until(async () => {
          await arabic.click();
          return arabic.getAttribute('aria-pressed');
        }, 'true');
        const wall = page.locator('[lang="ar"]');
        assert.equal(await wall.getAttribute('dir'), 'rtl');
        assert.equal(await wall.getByText('مارس').count(), 1, 'the month');
        const tabs = await Promise.all(
          ['يوم', 'شهر'].map((name) =>
            wall.getByRole('tab', { name, exact: true }).boundingBox(),
          ),
        );
        assert.ok(tabs[0].x > tabs[1].x, 'the first tab is on the right');
        assert.equal(
          await page.evaluate(
            () => document.documentElement.scrollWidth - window.innerWidth,
          ),
          0,
        );
        assert.deepEqual(errors, []);
        await page.context().close();
      },
    );

    await t.test(
      'each framework gives an install command with the package its styles are read from, and a guide that exists',
      async () => {
        const { page, errors } = await open();
        for (const framework of ['Angular', 'Svelte', 'React']) {
          const tab = page.getByRole('tab', { name: framework, exact: true });
          await until(async () => {
            await tab.click();
            return tab.getAttribute('aria-selected');
          }, 'true');
          const command = page.locator('code', { hasText: 'npm install' });
          await until(
            async () =>
              (await command.innerText()).includes(
                `@udixio/ui-${framework.toLowerCase()} `,
              ),
            true,
            framework,
          );
          assert.match(await command.innerText(), /@udixio\/core(\s|$)/);
          const guide = await page
            .getByRole('link', { name: `Set up ${framework}` })
            .getAttribute('href');
          const response = await page.request.get(new URL(guide, base).href);
          assert.equal(response.status(), 200, guide);
        }
        assert.deepEqual(errors, []);
        await page.context().close();
      },
    );

    await t.test(
      'the keyboard brings the scene it enters into view',
      async () => {
        const { page } = await open();
        // From the last control of a panel, the next one is in a scene that is still covered.
        for (const [from, to] of [
          ['hero', 'file'],
          ['file', 'react'],
          ['react', 'angular'],
        ]) {
          await scene(page, from)
            .getByRole('button', { name: 'Schedule' })
            .first()
            .focus();
          await page.keyboard.press('Tab');
          await until(
            () => isUncovered(scene(page, to).getByRole('heading')),
            true,
            `${to} is shown`,
          );
        }
        await page.context().close();
      },
    );

    await t.test(
      'under reduced motion every scene is laid out, one under the other',
      async () => {
        const { page } = await open({ reducedMotion: 'reduce' });
        const tops = await page.evaluate(() =>
          [...document.querySelectorAll('[data-journey-stage] :is(h1, h2)')]
            .filter((heading) => heading.checkVisibility())
            .map(
              (heading) => heading.getBoundingClientRect().top + window.scrollY,
            ),
        );
        assert.equal(tops.length, HEADINGS);
        tops.reduce((previous, top) => {
          assert.ok(top > previous + 300, 'each heading has its own screen');
          return top;
        });
        for (const heading of await page
          .locator('[data-journey-stage] :is(h1, h2)')
          .filter({ visible: true })
          .all()) {
          await heading.scrollIntoViewIfNeeded();
          assert.equal(await isUncovered(heading), true);
        }
        await page.context().close();
      },
    );

    await t.test(
      'on a phone nothing overflows, and the panel leaves the first actions free',
      async () => {
        const { page } = await open({ viewport: PHONE });
        assert.equal(
          await page.evaluate(
            () => document.documentElement.scrollWidth - window.innerWidth,
          ),
          0,
        );
        for (const label of ['Get started', 'Components'])
          assert.equal(
            await isUncovered(
              scene(page, 'hero').getByRole('link', { name: label }),
            ),
            true,
            label,
          );
        await page.context().close();
      },
    );
  });
}
