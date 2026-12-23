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
      return { page, errors };
    };

    await t.test(
      'a finished theme and another style change the page and the code',
      async () => {
        const context = await browser.newContext({ viewport: desktop });
        const { page, errors } = await open(context);
        const site = await primary(page);
        await page.getByRole('button', { name: 'Ember' }).click();
        await untilHex(page, '#ff5a1f');
        const ember = await untilPrimaryLeaves(page, site);
        await page.getByText('Vibrant', { exact: true }).click();
        await untilPrimaryLeaves(page, ember);

        await action(page, 'Get the code').click();
        const code = page.getByRole('dialog').getByLabel('theme.config.ts');
        assert.match(await code.innerText(), /sourceColor: '#ff5a1f'/);
        assert.match(await code.innerText(), /variant: Variants\.Vibrant/);
        const [download] = await Promise.all([
          page.waitForEvent('download'),
          page.getByRole('button', { name: 'Download' }).click(),
        ]);
        assert.equal(download.suggestedFilename(), 'theme.config.ts');
        assert.deepEqual(errors, []);
        await context.close();
      },
    );

    await t.test('undo, redo and start over', async () => {
      const context = await browser.newContext({ viewport: desktop });
      const { page, errors } = await open(context);
      const site = await hexField(page).inputValue();
      assert.ok(await action(page, 'Undo').isDisabled());
      await page.getByRole('button', { name: 'Ember' }).click();
      await untilHex(page, '#ff5a1f');
      await page.getByRole('button', { name: 'Cobalt' }).click();
      await untilHex(page, '#0b5fff');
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
      await page
        .getByRole('button', { name: /Backgrounds and contrast/ })
        .click();
      await page.getByRole('slider', { name: 'Contrast', exact: true }).focus();
      await page.keyboard.press('ArrowRight');
      await page.waitForFunction(() =>
        /source=0066ff&contrast=0\.1/.test(
          localStorage.getItem('udixio:docs:theme-draft') ?? '',
        ),
      );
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
        await page.getByRole('button', { name: 'Ember' }).click();
        await untilHex(page, '#ff5a1f');
        await page.close();

        const visit = await open(
          context,
          `${url}#source=2e7d32&variant=tonalSpot&level=3&secondary=h120`,
        );
        await untilHex(visit.page, '#2e7d32');
        assert.equal(new URL(visit.page.url()).hash, '');
        assert.ok(
          await visit.page
            .getByRole('radio', { name: /Tonal spot/ })
            .isChecked(),
        );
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
      'a phone gets one column, with the actions in reach',
      async () => {
        const context = await browser.newContext({ viewport: phone });
        const { page } = await open(context);
        const { page: width, field } = await page.evaluate(() => ({
          page: document.documentElement.scrollWidth,
          field: document
            .querySelector('input[name="color-source-hex"]')
            .getBoundingClientRect().width,
        }));
        assert.equal(width, phone.width);
        assert.ok(field > phone.width / 2, `the hex field is ${field}px wide`);
        const box = await action(page, 'Get the code').boundingBox();
        assert.ok(box.y + box.height <= phone.height && box.y > 0);
        assert.ok(box.x + box.width <= phone.width);
        await context.close();
      },
    );
  });
}
