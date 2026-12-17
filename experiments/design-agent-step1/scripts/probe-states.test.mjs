// The states of a page (tab panels, disclosures) in a real browser, on small pages served by the browser itself.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  listStateTriggers,
  SCOPE_ATTRIBUTE,
  SCOPE_SELECTOR,
  stateLabel,
  TRIGGER_ATTRIBUTE,
  visitStates,
} from './probe-states.mjs';
import { chromium } from '../../design-agent-step0/scripts/capture.mjs';
import { TOP_LEVEL_SELECTOR } from './page-checks.mjs';
import { installProbe } from './probe-page.mjs';

const PROBE_OPTIONS = {
  intervalMs: 50,
  maxSampleMs: 12000,
  trackLimit: 60,
  sectionSelector: TOP_LEVEL_SELECTOR,
};

// Opens html in a page with the probe installed and calls callback(page); the browser is closed after.
async function withHtml(
  html,
  callback,
  viewport = { width: 800, height: 600 },
) {
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ viewport });
    const page = await context.newPage();
    await page.addInitScript(installProbe, PROBE_OPTIONS);
    await page.route('**/*', (route) =>
      route.fulfill({ contentType: 'text/html', body: html }),
    );
    await page.goto('http://probe.test/');
    return await callback(page);
  } finally {
    await browser.close();
  }
}

const PAGE = `<!doctype html><style>body{margin:0;font:16px/24px sans-serif}[hidden]{display:none}</style>
<header>
  <button id="burger" aria-label="Open the menu" aria-expanded="false" aria-controls="drawer">Menu</button>
  <nav><button aria-expanded="false">Products</button></nav>
</header>
<main>
  <div role="tablist">
    <button role="tab" id="t1" aria-selected="true" aria-controls="p1">First</button>
    <button role="tab" id="t2" aria-selected="false" aria-controls="p2">Second</button>
    <button role="tab" id="t3" aria-selected="false" aria-controls="p3">Third</button>
  </div>
  <div role="tabpanel" id="p1" aria-labelledby="t1">Panel one</div>
  <div role="tabpanel" id="p2" aria-labelledby="t2" hidden>Panel two</div>
  <div role="tabpanel" id="p3" aria-labelledby="t3" hidden>Panel three</div>
  <ul>
    <li><button id="q1" aria-expanded="false" aria-controls="a1">Question one</button><div id="a1" hidden>Answer one</div></li>
    <li><button id="q2" aria-expanded="false">Question two</button><div>Answer two</div></li>
    <li><button id="pop" aria-expanded="false" aria-haspopup="menu">Options</button></li>
    <li><button id="dead" aria-expanded="false" disabled>Disabled</button></li>
  </ul>
</main>
<script>
  const show = (tab, panel) => { tab.addEventListener('click', () => {
    for (const t of document.querySelectorAll('[role=tab]')) t.setAttribute('aria-selected', String(t === tab));
    for (const p of document.querySelectorAll('[role=tabpanel]')) p.hidden = p !== panel;
  }); };
  show(t2, p2); show(t3, p3); show(t1, p1);
  q1.addEventListener('click', () => { q1.setAttribute('aria-expanded', 'true'); a1.hidden = false; });
  q2.addEventListener('click', () => q2.setAttribute('aria-expanded', 'true'));
</script>`;

test('the triggers are the unselected tabs and the collapsed disclosures of the main content, not the menu', async () => {
  const triggers = await withHtml(PAGE, (page) =>
    page.evaluate(listStateTriggers, {
      kinds: ['tab', 'expanded'],
      includeSelected: false,
      attribute: TRIGGER_ATTRIBUTE,
      limit: 24,
      within: null,
    }),
  );
  assert.deepEqual(
    triggers.map((trigger) => [trigger.kind, trigger.name]),
    [
      ['tab', 'Second'],
      ['tab', 'Third'],
      ['expanded', 'Question one'],
      ['expanded', 'Question two'],
    ],
  );
});

test('each state is visited with its region marked: the panel of a tab, what a disclosure shows', async () => {
  const visits = await withHtml(PAGE, async (page) => {
    const seen = [];
    const result = await visitStates(page, {}, async (state) => {
      seen.push({
        label: stateLabel(state),
        scope: await page.evaluate(
          (selector) => document.querySelector(selector)?.textContent.trim(),
          SCOPE_SELECTOR,
        ),
      });
    });
    const marks = await page.evaluate(
      (attributes) => document.querySelectorAll(attributes.join(',')).length,
      ['[' + TRIGGER_ATTRIBUTE + ']', '[' + SCOPE_ATTRIBUTE + ']'],
    );
    return { seen, result, marks };
  });
  assert.deepEqual(visits.seen, [
    { label: 'tab Second', scope: 'Panel two' },
    { label: 'tab Third', scope: 'Panel three' },
    { label: 'expanded Question one', scope: 'Answer one' },
    { label: 'expanded Question two', scope: 'Answer two' },
  ]);
  assert.deepEqual(visits.result.skipped, []);
  // The marks do not outlive the visit.
  assert.equal(visits.marks, 0);
});

test('with includeSelected every tab is visited, the selected one included, and the panel is the right one', async () => {
  const scopes = await withHtml(PAGE, async (page) => {
    const seen = [];
    await visitStates(
      page,
      { kinds: ['tab'], includeSelected: true },
      async (state) =>
        seen.push([
          state.name,
          await page.evaluate(
            (selector) => document.querySelector(selector)?.textContent.trim(),
            SCOPE_SELECTOR,
          ),
        ]),
    );
    return seen;
  });
  assert.deepEqual(scopes, [
    ['First', 'Panel one'],
    ['Second', 'Panel two'],
    ['Third', 'Panel three'],
  ]);
});

test('a control that cannot be clicked is skipped as unreachable, one that does not expand as not expanding', async () => {
  const html = `<!doctype html><style>body{margin:0}</style><main>
    <button id="covered" aria-expanded="false" style="position:absolute;left:0;top:0;width:80px;height:30px">Covered</button>
    <div style="position:absolute;left:0;top:0;width:200px;height:200px;background:#ccc"></div>
    <button id="inert" aria-expanded="false" style="position:absolute;left:300px;top:0">Inert</button></main>`;
  const { skipped, visited } = await withHtml(html, (page) =>
    visitStates(page, {}, async () => {}),
  );
  assert.deepEqual(visited, []);
  assert.deepEqual(
    skipped.map((entry) => [
      entry.name,
      entry.unreachable,
      entry.reason.length > 0,
    ]),
    [
      ['Covered', true, true],
      ['Inert', false, true],
    ],
  );
  assert.equal(skipped[1].reason, 'did not expand');
});

test('a region that is shown by a transition is waited for before the visit', async () => {
  const html = `<!doctype html><style>
    #p { width: 100px; height: 10px; transition: height 400ms linear }
    #p.open { height: 200px }</style><main>
    <button id="b" aria-expanded="false" aria-controls="p">Open</button><div id="p"></div></main>
    <script>b.addEventListener('click', () => { b.setAttribute('aria-expanded', 'true'); p.classList.add('open'); });</script>`;
  const height = await withHtml(html, async (page) => {
    let seen = 0;
    await visitStates(page, {}, async () => {
      seen = await page.evaluate(
        () => document.getElementById('p').getBoundingClientRect().height,
      );
    });
    return seen;
  });
  assert.equal(height, 200);
});
