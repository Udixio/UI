// The first screen checks in a real browser, on small pages served by the browser itself (no dev server).
import { afterAll, beforeAll, it } from 'vitest';
import assert from 'node:assert/strict';
import type { Browser, Page } from 'playwright-core';
import { TOP_LEVEL_SELECTOR } from './page-checks';
import { installProbe } from './probe-page';
import {
  FIRST_SCREEN_OPTIONS,
  firstScreenFindings,
  inspectFirstScreen,
} from './first-screen-checks';
import { launchBrowser } from './test-support/browser';

const PROBE_OPTIONS = {
  intervalMs: 50,
  maxSampleMs: 12000,
  trackLimit: 60,
  sectionSelector: TOP_LEVEL_SELECTOR,
};

let browser: Browser;

beforeAll(async () => {
  browser = await launchBrowser();
});

afterAll(async () => {
  await browser.close();
});

// Opens html in a page with the probe installed and calls callback(page); the context is closed after.
async function withHtml<T>(
  html: string,
  callback: (page: Page) => Promise<T>,
  viewport = { width: 1024, height: 768 },
): Promise<T> {
  const context = await browser.newContext({ viewport });
  try {
    const page = await context.newPage();
    await page.addInitScript(installProbe, PROBE_OPTIONS);
    await page.route('**/*', (route) =>
      route.fulfill({ contentType: 'text/html', body: html }),
    );
    await page.goto('http://probe.test/');
    return await callback(page);
  } finally {
    await context.close();
  }
}

const STYLE = `<style>
  body { margin: 0; font: 16px/24px sans-serif }
  header { position: absolute; top: 0; left: 0; right: 0; height: 60px }
  section { position: relative; height: 1200px }
  button, a { box-sizing: border-box }
</style>`;

// A header with a button (not an action of the first section), a section whose first actions are a filled button
// ending at 140px, an outlined link ending at 740px and a filled button ending at 820px, and the controls that are not
// primary actions: a text link, a navigation, an icon-only button and a button in a dialog. A footer after it.
const PAGE = `<header><a href="#top" style="display:inline-block;background:#222;color:#fff;padding:8px">Header action</a></header>
<section>
  <nav style="position:absolute;top:0;left:0"><a href="#n" style="display:inline-block;background:#eee;padding:8px">Nav styled</a></nav>
  <a href="#t" style="position:absolute;top:20px;left:0">A text link</a>
  <button style="position:absolute;top:100px;left:0;height:40px;padding:0 16px;background:#55f;color:#fff">Start</button>
  <a href="#o" style="position:absolute;top:700px;left:0;display:inline-block;height:40px;padding:0 16px;border:1px solid #333">Outlined</a>
  <button aria-label="Pause" style="position:absolute;top:700px;left:200px;width:40px;height:40px;background:#eee"></button>
  <div role="dialog" style="position:absolute;top:0;left:400px;width:200px;height:60px;background:#fff">
    <button style="height:40px;background:#333;color:#fff">In a dialog</button>
  </div>
  <button style="position:absolute;top:780px;left:0;height:40px;padding:0 16px;background:#333;color:#fff">Below</button>
</section>
<footer><button style="height:40px;background:#333;color:#fff">Footer</button></footer>`;

const screenOf = (html: string, viewport?: { width: number; height: number }) =>
  withHtml(
    STYLE + html,
    (page) => page.evaluate(inspectFirstScreen, FIRST_SCREEN_OPTIONS),
    viewport,
  );

it('the primary actions of the first section are its styled controls with a text, outside its header and navigation', async () => {
  const screen = await screenOf(PAGE);
  assert.ok(screen !== null);
  assert.equal(screen.section, 2);
  assert.equal(screen.viewportHeight, 768);
  assert.deepEqual(
    screen.actions.map((action) => [action.label, action.bottom]),
    [
      ['Start', 140],
      ['Outlined', 740],
      ['Below', 820],
    ],
  );
});

it('an action that ends below the usual height of its width is a finding, at a width with a usual height only', async () => {
  const screen = await screenOf(PAGE);
  assert.deepEqual(
    firstScreenFindings(screen, 1024).map((finding) => [
      finding.level,
      finding.kind,
      finding.message,
    ]),
    [
      [
        'WARN',
        'first-screen-action',
        '"Below" (section 2): ends at y 820, below the first screen (768px high)',
      ],
    ],
  );
  // 820px is in the first screen of a 1440x900 desktop; a width with no usual height has no first screen to judge.
  assert.deepEqual(firstScreenFindings(screen, 1440), []);
  assert.deepEqual(firstScreenFindings(screen, 1023), []);
  assert.deepEqual(firstScreenFindings(null, 1024), []);
});

it('a page with no section but its header and footer has no first screen to read', async () => {
  const screen = await screenOf(
    '<header><button style="height:40px;background:#333">Only</button></header><footer>Legal</footer>',
  );
  assert.equal(screen, null);
});
