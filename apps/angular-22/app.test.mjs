import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { after, afterEach, before, beforeEach, describe, it } from 'node:test';
import { chromium } from 'playwright';
import { serve } from './server.mjs';

const UI_ANGULAR = 'node_modules/@udixio/ui-angular/package.json';

/** What the user reads in the components, one text at least for each. */
const TEXTS = [
  'Save',
  'Photos',
  'Videos',
  'Card content',
  'Profile panel',
  'Country',
  'June 2024',
  'Compact',
  'More layouts',
  'Document',
  'Download',
  'New message',
  'Inbox',
  'Labels',
  'Slide 1',
  'Message sent',
];

describe('@udixio/ui-angular in an Angular 22 app', () => {
  let server;
  let browser;
  let page;
  let problems;

  before(async () => {
    server = await serve(join(import.meta.dirname, 'dist/angular-22/browser'));
    browser = await chromium.launch();
  });
  after(() => Promise.all([server?.stop(), browser?.close()]));

  beforeEach(async () => {
    page = await browser.newPage();
    problems = [];
    page.on('pageerror', (error) => problems.push(error.message));
    page.on('console', (message) => {
      if (['error', 'warning'].includes(message.type()))
        problems.push(message.text());
    });
    await page.goto(server.url, { waitUntil: 'networkidle' });
  });
  afterEach(async () => {
    await page.close();
    assert.deepEqual(problems, []);
  });

  it('runs on Angular 22, which the package accepts as a peer', async () => {
    const running = await page.locator('app-root').getAttribute('ng-version');
    assert.match(running, /^22\./);
    const { peerDependencies } = JSON.parse(
      await readFile(join(import.meta.dirname, UI_ANGULAR), 'utf8'),
    );
    for (const name of ['common', 'core', 'platform-browser'])
      assert.match(peerDependencies[`@angular/${name}`], /\^22\./);
  });

  it('renders the components', async () => {
    for (const text of TEXTS)
      await page.getByText(text).first().waitFor({ state: 'visible' });
  });

  it('updates the components when they are used', async () => {
    await page.getByRole('tab', { name: 'Security' }).click();
    await page.getByText('Security panel').waitFor({ state: 'visible' });
    await page.getByText('Profile panel').waitFor({ state: 'hidden' });

    await page.getByRole('switch', { name: 'Notifications' }).click();
    // Angular renders the new state shortly after the click.
    await page
      .getByRole('switch', { name: 'Notifications', checked: true })
      .waitFor({ state: 'visible' });

    const name = page.getByLabel('Name', { exact: true });
    await name.fill('Ada');
    assert.equal(await name.inputValue(), 'Ada');

    await page.getByRole('button', { name: 'Copy' }).hover();
    await page.getByText('Copy to clipboard').waitFor({ state: 'visible' });
  });

  it('opens the menus', async () => {
    await page
      .getByRole('button', { name: 'Document', exact: true })
      .click({ button: 'right' });
    await page
      .getByRole('menuitem', { name: 'Rename' })
      .waitFor({ state: 'visible' });
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: 'More formats' }).click();
    await page
      .getByRole('menuitem', { name: 'Download as CSV' })
      .waitFor({ state: 'visible' });
  });

  /** Clicks a button that removes an element, and returns what the text in it went through, frame by frame, until it was gone. */
  async function exitOf(button, text) {
    const target = await page.getByText(text).elementHandle();
    await target.evaluate((element) => {
      window.exit = new Promise((resolve) => {
        const opacities = [];
        const read = () => {
          if (!element.isConnected) return resolve(opacities);
          opacities.push(Number(getComputedStyle(element).opacity));
          requestAnimationFrame(read);
        };
        read();
      });
    });
    await page.getByRole('button', { name: button }).click();
    return page.evaluate(() => window.exit);
  }

  const fades = (opacities) =>
    opacities.some((opacity) => opacity > 0 && opacity < 1);

  it('plays the exit of an element before it is removed', async () => {
    assert.ok(fades(await exitOf('Toggle the notice', 'Your changes')));
  });

  it('plays the exit of an element inside the one that is removed', async () => {
    assert.ok(fades(await exitOf('Toggle the panel', 'Three files')));
  });
});
