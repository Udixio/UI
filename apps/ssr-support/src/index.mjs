import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { chromium } from 'playwright';
import {
  KEYBOARD_SCENARIOS,
  OPENED_STATES,
  expectNoViolation,
  expectVisibleInForcedColors,
} from './accessibility.mjs';
import { startServer } from './server.mjs';
import { TOUCH_SCENARIOS } from './touch.mjs';

/** What the page of each app holds, one text at least per component: the server HTML has them all. */
const SERVER_TEXTS = [
  'Save',
  'Photos',
  'Copy',
  'Videos',
  'Card content',
  'Profile',
  'Security',
  'Profile panel',
  'Name',
  'Country',
  'France',
  'Language',
  'English',
  'At home',
  'Pickup point',
  'Search documentation',
  'June 2024',
  'Compact',
  'More layouts',
  'Document',
  'Download',
  'Create',
  'New message',
  'Inbox',
  'Labels',
  'Preferences',
  'Slide 1',
  'Slide 2',
  'Side content',
  'Message sent',
  'Moving text',
];

/** The page as a reader without JavaScript gets it: a text in a script or a style is not rendered. */
const withoutScripts = (html) =>
  html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/g, '');

/**
 * The tests of an app that renders the components on the server, against its production build: the server HTML is complete,
 * the browser hydrates it as it is, and the components then respond, to the pointer, to a finger and to the keyboard alone, and
 * follow the rules of accessibility. The page of each app has the same components and labels.
 *
 * @param {object} app
 * @param {string} app.name
 * @param {{ command: string, args: string[], cwd: string }} app.server How to start its production server.
 * @param {string} [app.rewritten] A selector of the elements that the framework writes again as they are when it hydrates.
 */
export function testSsrApp({ name, server: command, rewritten }) {
  describe(`${name} server rendering`, () => {
    let server;
    let browser;
    before(async () => {
      [server, browser] = await Promise.all([
        startServer(command),
        chromium.launch(),
      ]);
    });
    after(() => Promise.all([server?.stop(), browser?.close()]));

    /**
     * Opens the page and waits for it to be interactive. `problems` are the errors and warnings of the browser.
     * @param {import('playwright').BrowserContextOptions} [options]
     */
    async function open(options) {
      const page = await browser.newPage(options);
      // What does not come soon does not come: a failure should not take half a minute to say so.
      page.setDefaultTimeout(10_000);
      const problems = [];
      page.on('pageerror', (error) => problems.push(error.message));
      page.on('console', (message) => {
        if (['error', 'warning'].includes(message.type()))
          problems.push(message.text());
      });
      // `interactive` comes once the HTML is parsed, before the module scripts that hydrate it run.
      await page.addInitScript(() => {
        document.addEventListener('readystatechange', () => {
          if (document.readyState === 'interactive')
            window.serverElements = [...document.querySelectorAll('main *')];
        });
      });
      await page.goto(server.url, { waitUntil: 'networkidle' });
      return { page, problems };
    }

    it('renders every component in the server HTML, without an error', async () => {
      const response = await fetch(server.url);
      assert.equal(response.status, 200);
      const html = withoutScripts(await response.text());
      const missing = SERVER_TEXTS.filter((text) => !html.includes(text));
      assert.deepEqual(missing, []);
      assert.equal(server.errors(), '');
    });

    it('hydrates the elements of the server, with nothing reported in the browser', async () => {
      const { page, problems } = await open();
      const { total, replaced } = await page.evaluate(
        (ignored) => ({
          total: window.serverElements.length,
          replaced: window.serverElements
            .filter((element) => !element.isConnected)
            .filter((element) => !ignored || !element.closest(ignored))
            .map((element) => element.outerHTML.slice(0, 200)),
        }),
        rewritten,
      );
      assert.ok(total > 100, `the server sent ${total} elements`);
      assert.deepEqual(replaced, []);
      assert.deepEqual(problems, []);
      await page.close();
    });

    it('responds once hydrated', async () => {
      const { page, problems } = await open();

      await page.getByRole('tab', { name: 'Security' }).click();
      await page.getByText('Security panel').waitFor({ state: 'visible' });
      await page.getByText('Profile panel').waitFor({ state: 'hidden' });

      await page.getByRole('switch', { name: 'Notifications' }).click();
      // A framework can render the new state shortly after the click.
      await page
        .getByRole('switch', { name: 'Notifications', checked: true })
        .waitFor({ state: 'visible' });

      await page.getByLabel('Pickup point').check();
      await page
        .getByRole('radio', { name: 'At home', checked: false })
        .waitFor({ state: 'attached' });

      await page.getByRole('combobox', { name: 'Language' }).click();
      await page.getByRole('option', { name: 'Spanish' }).click();
      await page
        .getByRole('combobox', { name: 'Language' })
        .filter({ hasText: 'Spanish' })
        .waitFor({ state: 'visible' });

      await page.getByRole('button', { name: 'Document', exact: true }).click({
        button: 'right',
      });
      await page
        .getByRole('menuitem', { name: 'Rename' })
        .waitFor({ state: 'visible' });

      assert.deepEqual(problems, []);
      await page.close();
    });

    // The states are what is checked here, not the way to them: nothing moves.
    const STILL = { reducedMotion: 'reduce' };

    describe('with the keyboard alone', { concurrency: 3 }, () => {
      for (const [scenario, play] of Object.entries(KEYBOARD_SCENARIOS)) {
        it(scenario, async () => {
          const { page, problems } = await open(STILL);
          await play(page);
          assert.deepEqual(problems, []);
          await page.close();
        });
      }
    });

    describe('with a finger', { concurrency: 3 }, () => {
      for (const [scenario, play] of Object.entries(TOUCH_SCENARIOS)) {
        it(scenario, async () => {
          const { page, problems } = await open({
            ...STILL,
            hasTouch: true,
            viewport: { width: 390, height: 844 },
          });
          await play(page);
          assert.deepEqual(problems, []);
          await page.close();
        });
      }
    });

    describe('follows the rules of accessibility', { concurrency: 3 }, () => {
      for (const theme of ['light', 'dark']) {
        it(`in the ${theme} theme`, async () => {
          const { page } = await open(STILL);
          await page.evaluate(
            (dark) => document.documentElement.classList.toggle('dark', dark),
            theme === 'dark',
          );
          await expectNoViolation(page);
          await page.close();
        });
      }
      for (const [state, show] of Object.entries(OPENED_STATES)) {
        it(`with ${state} shown`, async () => {
          const { page } = await open(STILL);
          await show(page);
          await expectNoViolation(page);
          await page.close();
        });
      }
      it('in forced colours', async () => {
        const { page } = await open({ ...STILL, forcedColors: 'active' });
        await expectVisibleInForcedColors(page);
        await page.close();
      });
    });
  });
}
