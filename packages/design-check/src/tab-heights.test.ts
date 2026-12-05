// The height of a section across its tabs: the judgement without a browser, then the reading on small pages served by
// the browser itself (no dev server).
import { afterAll, beforeAll, it } from 'vitest';
import assert from 'node:assert/strict';
import type { Browser, Page } from 'playwright-core';
import { TOP_LEVEL_SELECTOR } from './page-checks';
import { installProbe } from './probe-page';
import { launchBrowser } from './test-support/browser';
import {
  analyzeTabHeights,
  measureTabHeights,
  TAB_HEIGHT_JUMP,
  type TabHeightRecord,
} from './tab-heights';

it('a section whose height changes by more than 24px between its tabs is a WARN, with the height of each tab', () => {
  assert.equal(TAB_HEIGHT_JUMP, 24);
  const findings = analyzeTabHeights([
    { section: 4, height: 913, tab: 'Payments' },
    { section: 4, height: 1015, tab: 'Links' },
    { section: 4, height: 829, tab: 'Payouts' },
  ]);
  assert.deepEqual(findings, [
    {
      level: 'WARN',
      kind: 'tab-height-jump',
      message:
        'section 4: section 4 height changes by 186px between tabs (Payments 913px, Links 1015px, Payouts 829px): the page jumps',
    },
  ]);
});

it('a change of 24px or less, a section with one tab and no tab at all are not findings', () => {
  assert.deepEqual(
    analyzeTabHeights([
      { section: 2, height: 500, tab: 'One' },
      { section: 2, height: 524, tab: 'Two' },
      { section: 3, height: 100, tab: 'Only' },
    ]),
    [],
  );
  assert.deepEqual(analyzeTabHeights([]), []);
});

it('a change of 25px is a WARN, and so are the 33px and 38px that a 768px and a 390px page showed', () => {
  const changes: readonly [number, number, number][] = [
    [1, 500, 525],
    [2, 500, 533],
    [3, 500, 538],
  ];
  assert.deepEqual(
    analyzeTabHeights(
      changes.flatMap(([section, first, second]) => [
        { section, height: first, tab: 'One' },
        { section, height: second, tab: 'Two' },
      ]),
    ).map((finding) => finding.message.split(': ')[0]),
    ['section 1', 'section 2', 'section 3'],
  );
});

it('each section is judged on its own tabs', () => {
  const findings = analyzeTabHeights([
    { section: 2, height: 500, tab: 'A' },
    { section: 2, height: 700, tab: 'B' },
    { section: 3, height: 300, tab: 'C' },
    { section: 3, height: 310, tab: 'D' },
  ]);
  // The where part of each finding's message is the section, before the first ': '.
  assert.deepEqual(
    findings.map((finding) => finding.message.split(': ')[0]),
    ['section 2'],
  );
});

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
): Promise<T> {
  const context = await browser.newContext({
    viewport: { width: 1000, height: 800 },
  });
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

// A main with a section of tabs whose panels are 100px, 300px and 120px tall, and a second one whose panels are
// of the same height. A disclosure above the tabs adds 500px when it is open.
const TABS = `<style>body { margin: 0 } [role=tabpanel][hidden] { display: none }</style>
<main>
<section id="jump">
  <button aria-expanded="false" id="more" onclick="this.setAttribute('aria-expanded','true');document.getElementById('extra').style.display='block'">More</button>
  <div id="extra" style="display:none;height:500px"></div>
  <div role="tablist">
    <button role="tab" id="t0" aria-selected="true" aria-controls="p0">Short</button>
    <button role="tab" id="t1" aria-selected="false" aria-controls="p1">Tall</button>
    <button role="tab" id="t2" aria-selected="false" aria-controls="p2">Medium</button>
  </div>
  <div role="tabpanel" id="p0" style="height:100px">a</div>
  <div role="tabpanel" id="p1" style="height:300px" hidden>b</div>
  <div role="tabpanel" id="p2" style="height:120px" hidden>c</div>
</section>
<section id="steady">
  <div role="tablist">
    <button role="tab" id="s0" aria-selected="true" aria-controls="q0">First</button>
    <button role="tab" id="s1" aria-selected="false" aria-controls="q1">Second</button>
  </div>
  <div role="tabpanel" id="q0" style="height:200px">d</div>
  <div role="tabpanel" id="q1" style="height:200px" hidden>e</div>
</section>
</main>
<script>
  for (const tab of document.querySelectorAll('[role=tab]')) tab.addEventListener('click', () => {
    const list = tab.closest('[role=tablist]');
    for (const other of list.querySelectorAll('[role=tab]')) {
      const selected = other === tab;
      other.setAttribute('aria-selected', String(selected));
      document.getElementById(other.getAttribute('aria-controls')).hidden = !selected;
    }
  });
</script>`;

it('the height of a section is read with each of its tabs selected, the one selected at the load included', async () => {
  const records = await withHtml(TABS, (page) =>
    measureTabHeights(page, { reload: () => page.reload() }),
  );
  const heights = (section: number): Record<string, number> =>
    Object.fromEntries(
      records
        .filter((record) => record.section === section)
        .map((record): [string, number] => [record.tab, record.height]),
    );
  const jump = heights(1);
  assert.deepEqual(Object.keys(jump), ['Short', 'Tall', 'Medium']);
  assert.equal(jump.Tall - jump.Short, 200);
  assert.equal(jump.Medium - jump.Short, 20);
  const steady = heights(2);
  assert.deepEqual(Object.keys(steady), ['First', 'Second']);
  assert.equal(steady.First, steady.Second);
  assert.deepEqual(
    analyzeTabHeights(records).map((finding) => finding.message.split(': ')[0]),
    ['section 1'],
  );
});

it('a page without a tab is not reloaded and has no record', async () => {
  const records: TabHeightRecord[] = await withHtml(
    '<section><p>No tab.</p></section>',
    (page) =>
      measureTabHeights(page, {
        reload: () => {
          throw new Error('reloaded');
        },
      }),
  );
  assert.deepEqual(records, []);
});
