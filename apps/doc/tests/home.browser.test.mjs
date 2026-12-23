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
/** The headings of the act: the opening, the roles, the modes, the brand, the file, three frameworks. */
const HEADINGS = 8;

/** A step of the text, and what the stage shows for it (src/components/home/Journey.astro). */
const step = (page, name) => page.locator(`[data-journey-step="${name}"]`);
const layer = (page, name) => page.locator(`[data-journey-layer="${name}"]`);

/** Waits for the motions of the stage to end. */
const settled = (page) =>
  page.locator('[data-journey-stage]').evaluate(async (stage) => {
    const nextFrame = () =>
      new Promise((resolve) => requestAnimationFrame(resolve));
    await nextFrame();
    await nextFrame();
    await Promise.allSettled(
      stage
        .getAnimations({ subtree: true })
        .filter((animation) => animation.effect?.getTiming().iterations === 1)
        .map((animation) => animation.finished),
    );
  });

/** Scrolls until the headline of a step is where a reader stops to read it, and the stage shows the step. */
async function read(page, name) {
  await step(page, name).evaluate((element) => {
    const headline = element.querySelector('h1, h2') ?? element;
    const top = headline.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({
      top: top - window.innerHeight * 0.25,
      behavior: 'instant',
    });
  });
  await layer(page, name).waitFor({ state: 'visible' });
  await settled(page);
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
      await page.locator('[data-journey-step][data-current]').first().waitFor();
      return { page, errors };
    };

    await t.test(
      'a reader who stops anywhere finds a whole layer, and words that nothing covers',
      async () => {
        for (const viewport of [DESKTOP, { width: 1024, height: 700 }, PHONE]) {
          const { page, errors } = await open({ viewport });
          const problems = [];
          const end = await page
            .locator('[data-journey]')
            .evaluate((act) => act.offsetHeight - window.innerHeight);
          for (let top = 0; top < end; top += viewport.height * 0.4) {
            await page.evaluate(
              (y) => window.scrollTo({ top: y, behavior: 'instant' }),
              top,
            );
            await settled(page);
            const problem = await page.evaluate(() => {
              const stage = document
                .querySelector('[data-journey-stage]')
                .getBoundingClientRect();
              const field = getComputedStyle(
                document.querySelector('[data-journey-stage]'),
              ).backgroundColor;
              if (/^rgba|\/|transparent/.test(field))
                return 'the text shows through the stage';
              const shown = [
                ...document.querySelectorAll('[data-journey-layer]'),
              ].findLast((element) => !element.hidden);
              const current = document.querySelector('[data-current]');
              if (shown.getBoundingClientRect().top !== stage.top)
                return 'a layer is shown in part';
              if (current.dataset.journeyStep !== shown.dataset.journeyLayer)
                return 'the stage is not on the current step';
              const headline = (
                current.querySelector('h1, h2') ?? current
              ).getBoundingClientRect();
              const beside =
                headline.right <= stage.left || headline.left >= stage.right;
              return beside || headline.bottom <= stage.top
                ? undefined
                : `the stage covers ${current.dataset.journeyStep}`;
            });
            if (problem) problems.push(`${Math.round(top)}: ${problem}`);
          }
          assert.deepEqual(problems, [], `${viewport.width} px`);
          assert.deepEqual(errors, []);
          await page.context().close();
        }
      },
    );

    await t.test(
      'the stage stays in its place while the scroll changes what it shows',
      async () => {
        const { page, errors } = await open();
        await read(page, 'roles');
        const tops = await page
          .locator('[data-journey-stage]')
          .evaluate(async (stage) => {
            const seen = new Set();
            for (let frame = 0; frame < 60; frame++) {
              window.scrollBy({ top: 25, behavior: 'instant' });
              await new Promise((resolve) => requestAnimationFrame(resolve));
              seen.add(Math.round(stage.getBoundingClientRect().top));
            }
            return [...seen];
          });
        assert.equal(await layer(page, 'dark').isVisible(), true);
        assert.equal(tops.length, 1, `tops: ${tops}`);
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
      const coral = page.getByRole('button', { name: 'Coral' });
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
        const written = () =>
          page.evaluate(() => ({
            source: [
              ...new Set(
                [...document.querySelectorAll('[data-theme-source]')].map(
                  (element) => element.textContent,
                ),
              ),
            ],
          }));
        const field = (id) =>
          page
            .locator(`[data-theme-step="${id}"]`)
            .evaluate((element) =>
              element.style.getPropertyValue('--color-primary'),
            );
        const before = await field('brand');
        const lagoon = page.getByRole('button', { name: 'Lagoon' });
        await until(async () => {
          await lagoon.click();
          return (await written()).source.join();
        }, '#00C2A8');
        assert.notEqual(await field('brand'), before);
        assert.deepEqual(errors, []);
        await page.context().close();
      },
    );

    await t.test(
      'the panel sets the theme of the whole site, from each framework',
      async () => {
        const { page, errors } = await open();
        const root = () =>
          page.evaluate(() => {
            const style = getComputedStyle(document.body);
            return ['secondary', 'on-surface-variant', 'surface']
              .map((role) => style.getPropertyValue(`--color-${role}`))
              .join();
          });
        /** Uses a control until the site changes: on a cold page, an island may not listen yet. */
        const changes = async (use, message) => {
          const before = await root();
          await until(
            async () => {
              await use();
              await page.waitForTimeout(300);
              return (await root()) !== before;
            },
            true,
            message,
          );
        };
        const control = (id, role, name) =>
          layer(page, id).getByRole(role, { name, exact: true });

        await changes(
          () => control('hero', 'button', 'Next color').click(),
          'the color, from the opening',
        );
        await read(page, 'react');
        await changes(
          () => control('react', 'button', 'Next color').click(),
          'the color, from React',
        );
        await read(page, 'angular');
        await changes(async () => {
          await control('angular', 'slider', 'Contrast').focus();
          await page.keyboard.press('End');
        }, 'the contrast, from Angular');
        await read(page, 'svelte');
        await changes(
          () => control('svelte', 'switch', 'Dark').click(),
          'the mode, from Svelte',
        );
        for (const id of FRAMEWORKS) {
          await read(page, id);
          assert.equal(
            await control(id, 'slider', 'Contrast').getAttribute(
              'aria-valuenow',
            ),
            '1',
            `${id} shows the change`,
          );
        }
        await changes(
          () => page.getByRole('button', { name: /^Switch to/ }).click(),
          "the mode, from the site's own button",
        );
        await control('svelte', 'button', 'Reset the theme').click();
        await until(
          () =>
            control('svelte', 'slider', 'Contrast').getAttribute(
              'aria-valuenow',
            ),
          '0',
          'the reset',
        );
        assert.deepEqual(errors, []);
        await page.context().close();
      },
    );

    await t.test(
      'the page dissolves from one mode to the other, and offers one variant only',
      async () => {
        const { page, errors } = await open();
        /** The longest crossing of two pictures of the page seen while `use` runs, in milliseconds. */
        const longestDissolve = async (use) => {
          await page.evaluate(() => {
            window.dissolve = 0;
            const watch = () => {
              for (const { effect } of document.getAnimations())
                if (effect?.pseudoElement === '::view-transition-new(root)')
                  window.dissolve = Math.max(
                    window.dissolve,
                    effect.getTiming().duration,
                  );
              requestAnimationFrame(watch);
            };
            watch();
          });
          await use();
          await page.waitForTimeout(2500);
          return page.evaluate(() => window.dissolve);
        };
        const mode = layer(page, 'hero').getByRole('switch', { name: 'Dark' });
        const surface = () =>
          page.evaluate(() => getComputedStyle(document.body).backgroundColor);
        const dark = await surface();
        assert.ok((await longestDissolve(() => mode.click())) >= 1200);
        assert.notEqual(await surface(), dark);
        assert.doesNotMatch(
          await page.locator('main').innerText(),
          /TonalSpot|Neutral|Vibrant|Expressive/,
        );
        assert.deepEqual(errors, []);
        await page.context().close();
      },
    );

    await t.test(
      'the stage crosses for the frameworks, and each one draws the panel at the same place',
      async () => {
        const { page, errors } = await open();
        const stageLeft = () =>
          page
            .locator('[data-journey-stage]')
            .evaluate((stage) => stage.getBoundingClientRect().left);
        await read(page, 'file');
        const before = await stageLeft();
        const boxes = [];
        for (const framework of FRAMEWORKS) {
          await read(page, framework);
          // The top row of the panel, which the adapter draws, counted from the corner of the stage.
          boxes.push(
            await layer(page, framework).evaluate((element) => {
              const row = [...element.querySelectorAll('div')].findLast((div) =>
                /^\s*Your theme/.test(div.textContent),
              );
              const corner = element.getBoundingClientRect();
              const { x, y, width, height } = row.getBoundingClientRect();
              return [x - corner.x, y - corner.y, width, height].map(
                Math.round,
              );
            }),
          );
        }
        assert.ok((await stageLeft()) < before - 300, 'the stage crossed');
        assert.deepEqual(boxes[1], boxes[0], 'Angular draws it as React does');
        assert.deepEqual(boxes[2], boxes[0], 'Svelte draws it as React does');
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
      'the shapes trade places, then rest in a box of the right size',
      async () => {
        const { page, errors } = await open();
        const rearrange = page.getByRole('button', { name: 'Rearrange' });
        await rearrange.scrollIntoViewIfNeeded();
        const boxes = () =>
          page.evaluate(() =>
            [...document.querySelectorAll('[data-place]')].map((shape) => {
              const { x, y, width } = shape.getBoundingClientRect();
              return [x, y, width].map(Math.round).join();
            }),
          );
        const [first, second, third] = await boxes();
        await rearrange.click();
        await until(
          async () => (await boxes()).join(';'),
          [second, third, first].join(';'),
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
      'under reduced motion the stage follows the text all the same',
      async () => {
        const { page, errors } = await open({ reducedMotion: 'reduce' });
        assert.equal(
          await page.locator('[data-journey] :is(h1, h2)').count(),
          HEADINGS,
        );
        for (const name of ['roles', 'dark', 'file', 'svelte'])
          await read(page, name);
        assert.deepEqual(errors, []);
        await page.context().close();
      },
    );

    await t.test(
      'on a phone nothing overflows, and the panel leaves the first actions free',
      async () => {
        const { page, errors } = await open({ viewport: PHONE });
        await page.getByRole('button', { name: 'Menu', exact: true }).waitFor();
        /** The lines of code are not cut by the edge of the screen. */
        const cut = await page.evaluate(() =>
          [...document.querySelectorAll('[data-journey] pre')].flatMap(
            (code) => {
              const range = document.createRange();
              range.selectNodeContents(code);
              return range.getBoundingClientRect().right > window.innerWidth
                ? [code.textContent]
                : [];
            },
          ),
        );
        assert.deepEqual(cut, []);
        assert.equal(
          await page.evaluate(
            () => document.documentElement.scrollWidth - window.innerWidth,
          ),
          0,
        );
        for (const label of ['Get started', 'Components'])
          assert.equal(
            await isUncovered(
              step(page, 'hero').getByRole('link', { name: label }),
            ),
            true,
            label,
          );
        assert.deepEqual(errors, []);
        await page.context().close();
      },
    );
  });
}
