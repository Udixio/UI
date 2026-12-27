// Run against a built site: MOTION_BROWSERS=chromium,firefox,webkit MOTION_DOC_URL=http://localhost:4322 node --test tests/theme-builder.browser.test.mjs
// The theme builder as a visitor uses it: compose a theme, take its code, share it, come back to it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright';

const base = process.env.MOTION_DOC_URL ?? 'http://localhost:4322';
const url = `${base}/theme/builder/`;
const browserTypes = { chromium, firefox, webkit };
const browsers = (process.env.MOTION_BROWSERS ?? 'chromium')
  .split(',')
  .map((name) => name.trim());

const phone = { width: 390, height: 844 };
const desktop = { width: 1440, height: 900 };

const hexField = (page) => page.getByLabel('Hex', { exact: true }).first();
const action = (page, name) =>
  page
    .getByRole('toolbar', { name: 'Theme actions' })
    .getByRole('button', { name });
/** The primary colour the page is drawn with. */
const primary = (page) =>
  page.evaluate(() => {
    const probe = document.createElement('span');
    probe.style.color = 'var(--color-primary)';
    document.body.append(probe);
    const { color } = getComputedStyle(probe);
    probe.remove();
    return color;
  });
const untilPrimaryLeaves = async (page, previous) => {
  for (let tries = 0; tries < 100; tries++) {
    const color = await primary(page);
    if (color !== previous) return color;
    await page.waitForTimeout(100);
  }
  assert.fail(`the page keeps its primary colour, ${previous}`);
};
const untilHex = (page, hex) =>
  page.waitForFunction(
    (value) =>
      document.querySelector('input[name="color-source-hex"]')?.value === value,
    hex,
  );

/** Waits for the theme the page keeps to match, written as in a link. */
const untilDraft = (page, pattern) =>
  page.waitForFunction(
    ({ source }) =>
      new RegExp(source).test(
        localStorage.getItem('udixio:docs:theme-draft') ?? '',
      ),
    { source: pattern.source },
  );
/** Types a source colour, and waits until it is a step of the history. */
const compose = async (page, hex) => {
  await hexField(page).fill(hex);
  await hexField(page).blur();
  await untilDraft(page, new RegExp(`source=${hex.slice(1)}`));
};
const SETTINGS = [
  'Source color',
  'Palettes',
  'Backgrounds',
  'Contrast',
  'Roles',
  'Fonts',
];
const scene = (page, mode) =>
  page.getByRole('group', { name: `Preview in ${mode} mode` });
/** The card that is open, once it says what is expected: the color that is there, then the style of a text or the name of a component. */
const untilTooltip = async (page, ...lines) => {
  const tooltip = page.getByRole('tooltip').filter({ hasText: lines[0] });
  const read = async () =>
    (await tooltip.count()) === 1
      ? (await tooltip.innerText()).split(/\n+/)
      : [];
  let said = [];
  for (let tries = 0; tries < 50; tries++) {
    said = await read();
    if (said.join() === lines.join()) return tooltip;
    await page.waitForTimeout(100);
  }
  return assert.deepEqual(said, lines);
};
const pointAt = async (page, locator, across, down) => {
  const box = await locator.boundingBox();
  await page.mouse.move(box.x + box.width * across, box.y + box.height * down, {
    steps: 5,
  });
};
const untilNoTooltip = (page) =>
  page.waitForFunction(
    () => !document.querySelector('[role="tooltip"][aria-hidden="false"]'),
  );
const setting = (page, name) =>
  page.getByRole('heading', { name, level: 2 }).getByRole('button');
/** Opens a setting, and waits until it is open: what it holds moves until then, and a click may fall beside it. */
const openSetting = async (page, name) => {
  await setting(page, name).click();
  await page
    .locator('#section-customize')
    .evaluate((settings) =>
      Promise.allSettled(
        settings
          .getAnimations({ subtree: true })
          .map(({ finished }) => finished),
      ),
    );
};

for (const name of browsers) {
  test(`the theme builder in ${name}`, async (t) => {
    const browser = await browserTypes[name].launch();
    t.after(() => browser.close());

    /** Opens the builder in a fresh visit, and fails the test on any error of the page. */
    const open = async (context, address = url) => {
      const errors = [];
      const page = await context.newPage();
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (message) => {
        if (message.type() === 'error' && /theme/i.test(message.text()))
          errors.push(message.text());
      });
      await page.goto(address);
      await action(page, 'Get the code').waitFor();
      // The settings come with the page, and answer once their own island is live: what is typed before is lost.
      await page.waitForFunction(
        () =>
          !document
            .querySelector('input[name="color-source-hex"]')
            ?.closest('astro-island')
            .hasAttribute('ssr'),
      );
      return { page, errors };
    };

    await t.test(
      'the page opens on every setting, and on no theme to pick',
      async () => {
        const context = await browser.newContext({ viewport: desktop });
        const { page, errors } = await open(context);
        for (const name of SETTINGS) {
          const box = await setting(page, name).boundingBox();
          assert.ok(
            box.y + box.height <= desktop.height,
            `${name} is below the first screen`,
          );
        }
        assert.ok(await hexField(page).isVisible());
        const text = await page.locator('main').innerText();
        assert.doesNotMatch(
          text,
          /ready-made|tonal spot|vibrant|fidelity|monochrome/i,
        );
        assert.deepEqual(errors, []);
        await context.close();
      },
    );

    await t.test('a source color changes the page and the code', async () => {
      const context = await browser.newContext({ viewport: desktop });
      const { page, errors } = await open(context);
      const site = await primary(page);
      await hexField(page).fill('#ff5a1f');
      await untilPrimaryLeaves(page, site);

      await action(page, 'Get the code').click();
      const code = page.getByRole('dialog').getByLabel('theme.config.ts');
      assert.match(await code.innerText(), /sourceColor: '#ff5a1f'/);
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.getByRole('button', { name: 'Download' }).click(),
      ]);
      assert.equal(download.suggestedFilename(), 'theme.config.ts');
      assert.deepEqual(errors, []);
      await context.close();
    });

    await t.test(
      'a color of one’s own is added, named and removed',
      async () => {
        const context = await browser.newContext({ viewport: desktop });
        const { page, errors } = await open(context);
        await openSetting(page, 'Palettes');
        await page.getByRole('button', { name: 'Add your own color' }).click();
        const field = page.getByLabel('Name', { exact: true });
        await field.fill('primary');
        await page.getByText(/no name of the engine/).waitFor();
        await field.fill('sunset');
        await field.press('Enter');
        await untilDraft(page, /own=sunset/);
        const tile = page
          .getByRole('group', { name: /^Preview/ })
          .getByText('sunset', { exact: true });
        await tile.waitFor();

        await page.getByRole('button', { name: 'Remove sunset' }).click();
        await tile.waitFor({ state: 'detached' });
        await action(page, 'Undo').click();
        await tile.waitFor();
        assert.deepEqual(errors, []);
        await context.close();
      },
    );

    await t.test('a role takes a tone in one mode only', async () => {
      const context = await browser.newContext({ viewport: desktop });
      const { page, errors } = await open(context);
      await page
        .getByRole('group', { name: 'Preview mode' })
        .getByRole('button', { name: 'Both' })
        .click();
      const container = (mode) =>
        page
          .getByRole('group', { name: `Preview in ${mode} mode` })
          .evaluate((scene) => {
            const probe = document.createElement('span');
            probe.style.color = 'var(--color-primary-container)';
            scene.append(probe);
            const { color } = getComputedStyle(probe);
            probe.remove();
            return color;
          });
      const before = {
        light: await container('light'),
        dark: await container('dark'),
      };
      await openSetting(page, 'Roles');
      await page
        .getByRole('button', { name: 'Primary container', exact: true })
        .click();
      await page.getByRole('slider', { name: 'Tone in light mode' }).focus();
      await page.keyboard.press('ArrowLeft');
      await untilDraft(page, /roles=primaryContainer%3Al\d+(?!\d*d)/);
      for (
        let tries = 0;
        (await container('light')) === before.light;
        tries++
      ) {
        assert.ok(tries < 50, 'the light preview keeps the tone of the engine');
        await page.waitForTimeout(100);
      }
      assert.equal(await container('dark'), before.dark);

      await page.getByRole('button', { name: 'Reset this role' }).click();
      await untilDraft(page, /^(?!.*roles)/);
      assert.deepEqual(errors, []);
      await context.close();
    });

    await t.test('a font changes the preview, not the site', async () => {
      const context = await browser.newContext({ viewport: desktop });
      const { page, errors } = await open(context);
      await openSetting(page, 'Fonts');
      await page.getByRole('combobox', { name: 'Large texts' }).click();
      await page.getByRole('option', { name: 'Lora' }).click();
      await untilDraft(page, /font-expressive=lora/);
      const family = (locator) =>
        locator.evaluate((element) => getComputedStyle(element).fontFamily);
      assert.match(
        await family(page.getByText('Lisbon', { exact: true })),
        /lora/i,
      );
      assert.doesNotMatch(
        await family(page.getByRole('heading', { level: 1 })),
        /lora/i,
      );
      await action(page, 'Get the code').click();
      assert.match(
        await page.getByLabel('theme.config.ts').innerText(),
        /expressive: \['Lora', 'serif'\]/,
      );
      assert.deepEqual(errors, []);
      await context.close();
    });

    await t.test('undo, redo and start over', async () => {
      const context = await browser.newContext({ viewport: desktop });
      const { page, errors } = await open(context);
      const site = await hexField(page).inputValue();
      assert.ok(await action(page, 'Undo').isDisabled());
      await compose(page, '#ff5a1f');
      await compose(page, '#0b5fff');
      await action(page, 'Undo').click();
      await untilHex(page, '#ff5a1f');
      await action(page, 'Redo').click();
      await untilHex(page, '#0b5fff');
      await action(page, 'Start over').click();
      await untilHex(page, site);
      await action(page, 'Undo').click();
      await untilHex(page, '#0b5fff');
      assert.deepEqual(errors, []);
      await context.close();
    });

    await t.test('a reload keeps the theme, contrast included', async () => {
      const context = await browser.newContext({ viewport: desktop });
      const { page, errors } = await open(context);
      await hexField(page).fill('#06F');
      await openSetting(page, 'Contrast');
      await page.getByRole('slider', { name: 'Contrast', exact: true }).focus();
      await page.keyboard.press('ArrowRight');
      await untilDraft(page, /source=0066ff&contrast=0\.1/);
      await page.reload();
      await action(page, 'Get the code').waitFor();
      await untilHex(page, '#0066ff');
      await action(page, 'Get the code').click();
      assert.match(
        await page.getByLabel('theme.config.ts').innerText(),
        /contrastLevel: 0\.1/,
      );
      assert.deepEqual(errors, []);
      await context.close();
    });

    await t.test(
      'a link opens its theme, and undoing it brings the visitor’s back',
      async () => {
        const context = await browser.newContext({ viewport: desktop });
        const { page, errors } = await open(context);
        await compose(page, '#ff5a1f');
        await page.close();

        const visit = await open(
          context,
          `${url}#source=2e7d32&level=3&secondary=h120&own=brand:h20c60`,
        );
        await untilHex(visit.page, '#2e7d32');
        assert.equal(new URL(visit.page.url()).hash, '');
        await setting(visit.page, 'Palettes').click();
        await visit.page
          .getByRole('button', { name: /^brand Yours/ })
          .waitFor();
        await action(visit.page, 'Undo').click();
        await untilHex(visit.page, '#ff5a1f');
        assert.deepEqual([...errors, ...visit.errors], []);
        await context.close();
      },
    );

    await t.test(
      'the preview shows both modes, whatever the mode of the page',
      async () => {
        const context = await browser.newContext({ viewport: desktop });
        const { page } = await open(context);
        const modes = page.getByRole('group', { name: 'Preview mode' });
        await modes.getByRole('button', { name: 'Both' }).click();
        const background = (mode) =>
          page
            .getByRole('group', { name: `Preview in ${mode} mode` })
            .evaluate((scene) => getComputedStyle(scene).backgroundColor);
        assert.notEqual(await background('light'), await background('dark'));
        await context.close();
      },
    );

    await t.test(
      'pointing at the preview names its colors, in both modes',
      async () => {
        const context = await browser.newContext({ viewport: desktop });
        const { page, errors } = await open(
          context,
          `${url}#source=2e7d32&own=deepSea:h250c40`,
        );
        await page
          .getByRole('group', { name: 'Preview mode' })
          .getByRole('button', { name: 'Both' })
          .click();

        for (const mode of ['light', 'dark']) {
          const button = scene(page, mode).getByRole('button', {
            name: 'Book the trip',
          });
          const drawn = await button.evaluate((element) => {
            const { backgroundColor, color } = getComputedStyle(element);
            return [backgroundColor, color];
          });
          const swatches = [];
          for (const [across, ...lines] of [
            [0.05, 'Primary', 'Button'],
            [0.5, 'On primary', 'Label large'],
          ]) {
            await pointAt(page, button, across, 0.5);
            const card = await untilTooltip(page, ...lines);
            swatches.push(
              await card
                .locator('span:empty')
                .evaluate((swatch) => getComputedStyle(swatch).backgroundColor),
            );
          }
          assert.deepEqual(swatches, drawn, `the button in ${mode} mode`);
          await page.mouse.move(1, 1);
          await untilNoTooltip(page);
        }

        const own = scene(page, 'light').getByRole('group', {
          name: 'Card in deepSea',
        });
        await own.evaluate((element) =>
          element.scrollIntoView({ block: 'center' }),
        );
        await pointAt(page, own, 0.5, 0.05);
        await untilTooltip(page, 'Deep sea container', 'Card');
        await pointAt(page, own.getByText('deepSea'), 0.1, 0.5);
        await untilTooltip(page, 'On deep sea container', 'Title medium');
        assert.deepEqual(errors, []);
        await context.close();
      },
    );

    await t.test(
      'the card names a ground, a drawing, a text, an icon and a line',
      async () => {
        const context = await browser.newContext({ viewport: desktop });
        const { page } = await open(context);
        const preview = page.getByRole('group', { name: /^Preview in/ });
        const trip = preview.getByRole('group', { name: 'Trip' });
        const text = (words) => preview.getByText(words, { exact: true });

        await pointAt(page, preview, 0.5, 0.01);
        await untilTooltip(page, 'Surface');
        await pointAt(page, trip, 0.62, 0.16);
        await untilTooltip(page, 'Primary', 'Card');
        // In the box of the drawing, beside its rounded shape.
        await pointAt(page, trip, 0.55, 0.03);
        await untilTooltip(page, 'Primary container', 'Card');
        await pointAt(page, trip.locator('[data-preview-part=Icon]'), 0.5, 0.5);
        await untilTooltip(page, 'On primary', 'Icon');
        await pointAt(page, text('Four days, three friends'), 0.2, 0.5);
        await untilTooltip(page, 'On primary container', 'Body large');

        const title = text('Lisbon');
        const { width, height } = await title.evaluate((element) => {
          const range = document.createRange();
          range.selectNodeContents(element);
          return range.getBoundingClientRect().toJSON();
        });
        const box = await title.boundingBox();
        for (let x = 2; x < width; x += 4) {
          await page.mouse.move(box.x + x, box.y + box.height / 2);
          await untilTooltip(page, 'On primary container', 'Display medium');
        }

        // The outline goes around what the second line names.
        const outline = preview.locator('> span[aria-hidden=true]');
        const isAround = async (width, height) => {
          const drawn = await outline.boundingBox();
          assert.ok(
            Math.abs(drawn.width - width) < 1 &&
              Math.abs(drawn.height - height) < 1,
            `${drawn.width} × ${drawn.height}, not ${width} × ${height}`,
          );
        };
        await isAround(width, height);
        const button = preview.getByRole('button', { name: 'Book the trip' });
        await pointAt(page, button, 0.05, 0.5);
        await untilTooltip(page, 'Primary', 'Button');
        const around = await button.boundingBox();
        await isAround(around.width, around.height);

        const field = preview.locator('fieldset');
        await pointAt(page, field, 0.7, 0.98);
        await untilTooltip(page, 'Outline', 'Text field');
        const slider = preview.getByRole('slider');
        await pointAt(page, slider, 0.1, 0.5);
        await untilTooltip(page, 'Primary', 'Slider');
        await pointAt(page, slider, 0.8, 0.5);
        await untilTooltip(page, 'Primary container', 'Slider');
        await context.close();
      },
    );

    await t.test(
      'one card follows the mouse over the preview, and leaves it the components',
      async () => {
        const context = await browser.newContext({ viewport: desktop });
        const { page } = await open(context);
        const card = page.getByRole('tooltip');
        const moveOn = async (locator, across = 0.5) => {
          const box = await locator.boundingBox();
          const x = box.x + box.width * across;
          const y = box.y + box.height / 2;
          await page.mouse.move(x, y, { steps: 5 });
          return { x, y };
        };
        const button = page.getByRole('button', { name: 'Book the trip' });

        for (const across of [0.2, 0.8]) {
          const { x, y } = await moveOn(button, across);
          await card.filter({ hasText: /\S/ }).waitFor();
          const box = await card.boundingBox();
          assert.ok(box.x > x && box.x < x + 30, 'beside the mouse');
          assert.ok(box.y > y && box.y < y + 30, 'under the mouse');
        }

        // By the right edge of a window, whose width the preview nearly takes.
        const slider = page.getByRole('slider', { name: 'A day’s budget' });
        await moveOn(slider, 0.95);
        await card.filter({ hasText: 'Primary' }).waitFor();
        assert.equal(await card.count(), 1);
        const box = await card.boundingBox();
        assert.ok(box.x + box.width <= desktop.width);

        await page.mouse.down();
        await moveOn(slider, 0.05);
        await card.filter({ hasText: 'Primary' }).waitFor();
        await page.mouse.up();
        assert.ok(Number(await slider.getAttribute('aria-valuenow')) < 60);

        await page.mouse.move(1, 1);
        await untilNoTooltip(page);
        await context.close();
      },
    );

    await t.test(
      'the color follows the state of a component the visitor uses',
      async () => {
        const context = await browser.newContext({ viewport: desktop });
        const { page } = await open(context);
        const chip = page.getByRole('button', { name: 'Museums' });
        await pointAt(page, chip, 0.12, 0.5);
        await untilTooltip(page, 'Surface container low', 'Chip');
        await page.mouse.down();
        await page.mouse.up();
        await pointAt(page, chip, 0.06, 0.5);
        assert.equal(await chip.getAttribute('aria-pressed'), 'true');
        await untilTooltip(page, 'Secondary container', 'Chip');
        await page.mouse.move(1, 1);
        await untilNoTooltip(page);
        await context.close();
      },
    );

    await t.test('the keyboard reaches every part of the preview', async () => {
      const context = await browser.newContext({ viewport: desktop });
      const { page } = await open(context);
      await page
        .getByRole('group', { name: 'Preview mode' })
        .getByRole('button', { name: 'Both' })
        .focus();
      await page.keyboard.press('Tab');
      await untilTooltip(page, 'Primary container', 'Card');
      await page.keyboard.press('Tab');
      await untilTooltip(page, 'Primary', 'Button');
      const button = page
        .getByRole('button', { name: 'Book the trip' })
        .first();
      const [part, card] = await Promise.all([
        button.boundingBox(),
        page.getByRole('tooltip').boundingBox(),
      ]);
      const gap = Math.max(
        part.y - (card.y + card.height),
        card.y - (part.y + part.height),
      );
      assert.ok(gap >= 0 && gap < 20, `the card is ${gap}px from the button`);
      assert.equal(
        await button.getAttribute('aria-describedby'),
        await page.getByRole('tooltip').getAttribute('id'),
      );
      await page.keyboard.press('Escape');
      await untilNoTooltip(page);
      await page.keyboard.press('Tab');
      await untilTooltip(page, 'Secondary', 'Icon button');
      await context.close();
    });

    await t.test(
      'on a phone, holding a component names it and a tap uses it',
      { skip: name !== 'chromium' && 'touches are sent through CDP' },
      async () => {
        const context = await browser.newContext({
          viewport: phone,
          hasTouch: true,
          isMobile: true,
        });
        const { page } = await open(context);
        const session = await context.newCDPSession(page);
        const toggle = page.getByRole('switch', { name: 'Price alerts' });
        const checked = () => toggle.getAttribute('aria-checked');

        await toggle.tap();
        assert.equal(await checked(), 'false');
        await page.waitForTimeout(600);
        await untilNoTooltip(page);

        await toggle.evaluate((element) =>
          element.scrollIntoView({ block: 'center' }),
        );
        const { x, y, width, height } = await toggle.boundingBox();
        await session.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [{ x: x + width / 2, y: y + height / 2 }],
        });
        await untilTooltip(page, 'Surface container', 'Switch');
        await session.send('Input.dispatchTouchEvent', {
          type: 'touchEnd',
          touchPoints: [],
        });
        await untilNoTooltip(page);
        assert.equal(await checked(), 'false', 'the release used the switch');

        // The switch has the focus from its tap: that it loses it does not close the card of another part.
        const trip = page.getByRole('group', { name: 'Trip', exact: true });
        await trip.evaluate((element) =>
          element.scrollIntoView({ block: 'center' }),
        );
        const place = await trip.boundingBox();
        await session.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [{ x: place.x + 40, y: place.y + 60 }],
        });
        const said = ['Primary container', 'Card'];
        await untilTooltip(page, ...said);
        await session.send('Input.dispatchTouchEvent', {
          type: 'touchEnd',
          touchPoints: [],
        });
        await page.waitForTimeout(500);
        await untilTooltip(page, ...said);
        await untilNoTooltip(page);

        await page.getByLabel('Search in Lisbon').tap();
        await page.waitForTimeout(600);
        await untilNoTooltip(page);
        await context.close();
      },
    );

    await t.test(
      'the first change downloads the theme worker, and shows without waiting for it, or even without it',
      async () => {
        for (const arrives of [true, false]) {
          const context = await browser.newContext({ viewport: desktop });
          let release;
          const held = new Promise((resolve) => (release = resolve));
          let asked = 0;
          await context.route(/dynamic-theme-worker/, async (route) => {
            asked++;
            if (!arrives) return route.abort();
            await held;
            return route.continue();
          });
          const { page } = await open(context);
          await page.waitForLoadState('networkidle');
          assert.equal(
            asked,
            0,
            'a page that keeps its theme has no use for it',
          );

          const own = await primary(page);
          await compose(page, '#339900');
          const green = await untilPrimaryLeaves(page, own);
          assert.equal(asked, 1);

          if (arrives) {
            const worker = page.waitForEvent('worker');
            release();
            await worker;
          }
          await compose(page, '#b3261e');
          await untilPrimaryLeaves(page, green);
          assert.equal(asked, 1);
          await context.close();
        }
      },
    );

    await t.test(
      'the theme and the mode follow the visitor to the other pages',
      async () => {
        const context = await browser.newContext({ viewport: desktop });
        const { page } = await open(context, `${url}#source=2e7d32`);
        const isDark = () =>
          page.evaluate(() => document.body.classList.contains('dark'));
        const visit = async (address) => {
          await page.evaluate((href) => {
            const link = document.createElement('a');
            link.href = href;
            document.querySelector('main').append(link);
            link.click();
          }, address);
          await page.waitForURL(`**${address}`);
        };
        await page
          .getByRole('button', { name: 'Switch to light mode' })
          .click();
        await page.waitForFunction(
          () => !document.body.classList.contains('dark'),
        );
        await visit('/get-started/introduction');
        assert.equal(await primary(page), 'rgb(46, 125, 50)');
        assert.equal(await isDark(), false);
        await context.close();

        // A page that has not loaded the engine has a mode too, which the builder takes.
        const other = await browser.newContext({ viewport: desktop });
        const reading = await other.newPage();
        await reading.goto(`${base}/get-started/introduction`);
        await reading
          .getByRole('button', { name: 'Switch to light mode' })
          .click();
        await reading
          .getByRole('button', { name: 'Switch to dark mode' })
          .waitFor();
        await reading.evaluate(() => {
          const link = document.createElement('a');
          link.href = '/theme/builder';
          document.querySelector('main').append(link);
          link.click();
        });
        await action(reading, 'Get the code').waitFor();
        assert.equal(
          await reading.evaluate(() =>
            document.body.classList.contains('dark'),
          ),
          false,
        );
        await other.close();
      },
    );

    await t.test(
      'a phone gets one column, with the actions in reach',
      async () => {
        const context = await browser.newContext({ viewport: phone });
        const { page } = await open(context);
        const { width, isCut } = await page.evaluate(() => {
          const field = document.querySelector(
            'input[name="color-source-hex"]',
          );
          return {
            width: document.documentElement.scrollWidth,
            isCut: field.scrollWidth > field.clientWidth,
          };
        });
        assert.equal(width, phone.width);
        assert.ok(!isCut, 'the hex field is too narrow for its value');
        const box = await action(page, 'Get the code').boundingBox();
        assert.ok(box.y + box.height <= phone.height && box.y > 0);
        assert.ok(box.x + box.width <= phone.width);
        await context.close();
      },
    );
  });
}
