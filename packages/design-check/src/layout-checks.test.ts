// The layout checks in a real browser, on small pages served by the browser itself (no dev server).
import { afterAll, beforeAll, it } from 'vitest';
import assert from 'node:assert/strict';
import type { Browser, Page } from 'playwright-core';
import {
  inspectLayout,
  LAYOUT_OPTIONS,
  MAX_HEADING_LINES,
} from './layout-checks';
import { TOP_LEVEL_SELECTOR } from './page-checks';
import { installProbe, type ScopeSpec } from './probe-page';
import { launchBrowser } from './test-support/browser';

const PROBE_OPTIONS = {
  intervalMs: 50,
  maxSampleMs: 12000,
  trackLimit: 60,
  sectionSelector: TOP_LEVEL_SELECTOR,
};

// One browser for the whole file: every page opens in a context of its own.
let browser: Browser;

beforeAll(async () => {
  browser = await launchBrowser();
});

afterAll(async () => {
  await browser.close();
});

// Opens html in a page with the probe installed and calls callback(page); the page's context is closed after.
async function withHtml<T>(
  html: string,
  callback: (page: Page) => Promise<T>,
  viewport = { width: 800, height: 600 },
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
  .chip { display: inline-block; border-radius: 12px; background: #ddd; padding: 4px 8px }
  .row { display: flex }
  .scroll { width: 200px; overflow-x: auto }
  .scroll > div { width: 600px }
</style>`;

const layoutOf = (body: string, scope: ScopeSpec = null) =>
  withHtml(STYLE + '<section>' + body + '</section>', (page) =>
    page.evaluate(inspectLayout, { ...LAYOUT_OPTIONS, scope }),
  );

it('a horizontal scroll area whose content is wider than its box is reported', async () => {
  const layout = await layoutOf(
    '<div class="scroll"><div>wide</div></div>' +
      '<div class="scroll"><div style="width:100px">fits</div></div>' +
      '<div style="overflow-x:hidden;width:100px"><div style="width:300px">clipped</div></div>',
  );
  assert.deepEqual(layout.innerScroll, [
    { selector: 'div.scroll', section: 1, scrollWidth: 600, clientWidth: 200 },
  ]);
});

it('a rounded chip whose text wraps is reported, one on a single line is not', async () => {
  const layout = await layoutOf(
    '<span class="chip" style="width:60px">Place de marche</span> ' +
      '<span class="chip">Single line</span> ' +
      '<span style="width:60px;display:inline-block">Plain text that wraps</span>' +
      '<span style="display:inline-block;width:60px;border-radius:2px;background:#ddd">Square wraps</span>',
  );
  assert.deepEqual(
    layout.wrappedChips.map((chip) => chip.text),
    ['Place de marche'],
  );
});

it('a chip that is a flex item is a chip too', async () => {
  const layout = await layoutOf(
    '<div class="row" style="width:300px"><span class="chip" style="width:70px;border:1px solid #888;background:none">Mise en place</span></div>',
  );
  assert.deepEqual(
    layout.wrappedChips.map((chip) => chip.text),
    ['Mise en place'],
  );
});

it('a short text broken over two lines is reported, a long one that wraps is not', async () => {
  const layout = await layoutOf(
    '<div style="width:40px">14 nov.</div>' +
      '<div style="width:80px">A sentence that wraps over lines</div>' +
      '<div style="width:200px">14 nov.</div>',
  );
  assert.deepEqual(
    layout.shortTokens.map((token) => token.text),
    ['14 nov.'],
  );
});

it('texts of different boxes on a line with no gap touch, texts of one sentence or with a gap do not', async () => {
  const layout = await layoutOf(
    '<div class="row"><span>$12</span><span>/mo</span></div>' +
      '<div class="row" style="gap:8px"><span>one</span><span>two</span></div>' +
      '<p>Press <kbd style="display:inline-block">Enter</kbd> now</p>' +
      '<p>A <b>bold</b>word and <i>italic</i> text</p>',
  );
  assert.deepEqual(
    layout.touching.map((entry) => [entry.first, entry.second, entry.gap]),
    [['$12', '/mo', 0]],
  );
});

it('a text that touches the edge of a painted or bordered box it is not in is a touch with that box, by the gap TOUCH_GAP bounds', async () => {
  const layout = await layoutOf(
    '<div class="row"><div class="card" style="width:100px;height:40px;background:#ccc"></div><span>Caption</span></div>' +
      '<div class="row"><div class="card" style="width:100px;height:40px;background:#ccc"></div><span style="margin-left:3px">Three</span></div>' +
      '<div class="row"><div class="card" style="width:100px;height:40px;background:#ccc"></div><span style="margin-left:8px">Eight</span></div>' +
      '<div class="row"><div class="card" style="width:100px;height:40px;border:1px solid #333"></div><span>Bordered</span></div>' +
      '<div class="row"><div class="card" style="width:100px;height:40px"></div><span>Unpainted</span></div>' +
      '<div class="card" style="background:#ccc;padding:0 4px;display:inline-block">Inside</div>',
  );
  assert.deepEqual(
    layout.touchingBox.map((entry) => [entry.text, entry.box, entry.gap]),
    [
      ['Caption', 'div.card', 0],
      ['Three', 'div.card', 3],
      ['Bordered', 'div.card', 0],
    ],
  );
});

it('a text right under a painted box touches it: its gap, read on the glyphs, is under TOUCH_GAP', async () => {
  const layout = await layoutOf(
    '<div class="card" style="height:30px;width:200px;background:#ccc"></div><p style="margin:0">Under the box</p>',
  );
  assert.deepEqual(
    layout.touchingBox.map((entry) => [entry.text, entry.box]),
    [['Under the box', 'div.card']],
  );
  assert.ok(layout.touchingBox[0].gap < LAYOUT_OPTIONS.touchGap);
});

it('texts hidden by an overflow clip or aria-hidden are not compared', async () => {
  const layout = await layoutOf(
    '<div class="row" style="width:100px;overflow:hidden"><span style="width:120px;flex:none">visible</span><span>clipped</span></div>' +
      '<div class="row"><span>a</span><span aria-hidden="true">b</span></div>',
  );
  assert.deepEqual(layout.touching, []);
});

it('with a scope only what is inside it is read', async () => {
  const layout = await withHtml(
    STYLE +
      '<section id="a"><div class="scroll"><div>wide</div></div></section><section id="b"><p>fine</p></section>',
    async (page) => ({
      b: await page.evaluate(inspectLayout, { ...LAYOUT_OPTIONS, scope: 2 }),
      a: await page.evaluate(inspectLayout, { ...LAYOUT_OPTIONS, scope: '#a' }),
    }),
  );
  assert.deepEqual(layout.b.innerScroll, []);
  assert.equal(layout.a.innerScroll.length, 1);
});

it('content an ancestor with overflow hidden cuts off is reported with the ancestor, the amount and the side', async () => {
  const layout = await layoutOf(
    '<div class="card" style="width:100px;overflow:hidden"><p style="white-space:nowrap;margin:0">A long dashboard label</p></div>' +
      '<div class="card" style="width:100px;overflow:hidden"><button style="width:160px">Wide button</button></div>' +
      '<div class="card" style="width:100px;overflow:hidden"><img alt="Chart" width="160" height="20" src="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=="></div>' +
      '<div class="card" style="width:100px;overflow:hidden"><p style="margin:0">Fits</p></div>',
  );
  assert.deepEqual(
    layout.clipped.map((entry) => [entry.excerpt, entry.selector, entry.side]),
    [
      ['A long dashboard label', 'div.card', 'right'],
      ['Wide button', 'div.card', 'right'],
      ['Chart', 'div.card', 'right'],
    ],
  );
  assert.ok(layout.clipped[1].by >= 55 && layout.clipped[1].by <= 65);
  assert.equal(layout.clipped[0].section, 1);
  assert.deepEqual(layout.truncated, []);
});

it('clipped content is read from the cut axis: vertical clips, and the page horizontally, not a scroll area', async () => {
  const layout = await layoutOf(
    '<div style="height:20px;overflow:hidden"><p style="margin:0">One</p><p style="margin:0">Two</p><p style="margin:0">Three lost below</p></div>' +
      '<div class="scroll"><div style="white-space:nowrap">Reachable by scrolling, wider than its box</div></div>',
  );
  assert.deepEqual(
    layout.clipped.map((entry) => [entry.excerpt, entry.side]),
    [
      ['Two', 'bottom'],
      ['Three lost below', 'bottom'],
    ],
  );
});

it('decorative, screen-reader-only, collapsed and escaping content is not clipped content', async () => {
  const layout = await layoutOf(
    '<div class="card" style="width:100px;overflow:hidden"><p aria-hidden="true" style="white-space:nowrap;margin:0">Hidden from assistive technology and wide</p></div>' +
      '<div class="card" style="width:100px;overflow:hidden"><img alt="" width="200" height="10" src="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=="></div>' +
      '<div style="position:relative;width:100px;height:20px;overflow:hidden"><span style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)">Screen reader text that is long</span></div>' +
      '<div style="height:0;overflow:hidden"><p style="margin:0">Collapsed panel</p></div>' +
      '<div style="width:100px;overflow:hidden"><div style="position:absolute;left:300px;top:200px;white-space:nowrap">Popover out of the card</div></div>' +
      '<div style="position:fixed;top:0;right:0;width:100px;overflow:hidden"><span style="position:fixed;left:50px;top:300px">Fixed</span></div>',
  );
  assert.deepEqual(layout.clipped, []);
  assert.deepEqual(layout.truncated, []);
});

it('a table wider than the box that clips it is clipped content even when no text line is cut', async () => {
  const table = (width: number, extra = '') =>
    '<div class="card" style="width:' +
    width +
    'px;overflow:hidden">' +
    '<table style="width:100%;border-collapse:collapse"><caption style="position:absolute;width:1px;height:1px;overflow:hidden">Payments</caption>' +
    '<tr><td style="white-space:nowrap;padding:0 16px">Client name</td>' +
    '<td style="white-space:nowrap;padding:0 16px;text-align:right"><span style="display:inline-block;width:60px">Paid</span></td>' +
    extra +
    '</tr></table></div>';
  const layout = await layoutOf(
    // The cells need about 210px: the right-aligned chip ends inside the 200px box, its padding does not.
    table(200) +
      // A table that fits, and one in a scroll area, are not clipped.
      table(400) +
      '<div class="scroll"><table style="width:100%"><tr><td style="white-space:nowrap;padding:0 16px">A long cell that needs room to read</td></tr></table></div>',
  );
  assert.deepEqual(
    layout.clipped.map((entry) => [entry.excerpt, entry.selector, entry.side]),
    [['Payments', 'div.card', 'right']],
  );
  assert.ok(
    layout.clipped[0].by >= 5 && layout.clipped[0].by <= 15,
    String(layout.clipped[0].by),
  );
});

it('a text cut with an ellipsis or a line clamp is a truncated text, not clipped content', async () => {
  const layout = await layoutOf(
    '<p style="width:100px;margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">A long single line that ends with an ellipsis</p>' +
      '<p style="width:100px;margin:0;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden">Many words that wrap over several lines and so are clamped to two lines</p>',
  );
  assert.deepEqual(layout.clipped, []);
  assert.deepEqual(
    layout.truncated.map((entry) => [
      entry.excerpt.slice(0, 12),
      entry.selector,
    ]),
    [
      ['A long singl', 'p'],
      ['Many words t', 'p'],
    ],
  );
});

const PAUSE =
  '<button aria-label="Pause" style="position:absolute;right:0;top:0;width:40px;height:40px;border:0;border-radius:20px;background:rgba(0,0,0,.25)"></button>';
const CARD = (inner: string) =>
  '<div style="position:relative;width:220px;height:80px;background:#eee;margin-bottom:4px">' +
  inner +
  '</div>';
const PNG =
  'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

it('a painted control over a text, an image or another control it does not belong to covers it, named with what it covers', async () => {
  const layout = await layoutOf(
    CARD(
      '<p style="position:absolute;right:8px;top:8px;margin:0;white-space:nowrap">Rembours&eacute; en partie</p>' +
        PAUSE,
    ) +
      CARD(
        '<img alt="Chart" width="200" height="60" style="display:block" src="' +
          PNG +
          '">' +
          PAUSE,
      ) +
      CARD(
        '<a href="#" aria-label="Target" style="position:absolute;left:150px;top:20px;width:80px;height:40px"></a>' +
          PAUSE,
      ),
  );
  assert.deepEqual(
    layout.overlappingControls.map((entry) => [entry.label, entry.covers]),
    [
      ['Pause', 'text "Remboursé en partie"'],
      ['Pause', 'image "Chart"'],
      ['Pause', 'control "Target"'],
    ],
  );
  assert.equal(layout.overlappingControls[0].section, 1);
  assert.equal(layout.overlappingControls[0].selector, 'button');
});

it('two painted controls over each other are one overlap, reported once', async () => {
  const layout = await layoutOf(
    '<div style="position:relative;width:200px;height:60px">' +
      '<button aria-label="First" style="position:absolute;left:0;top:0;width:100px;height:40px;border:0;background:#333"></button>' +
      '<button aria-label="Second" style="position:absolute;left:50px;top:0;width:100px;height:40px;border:0;background:#777"></button>' +
      '</div>',
  );
  assert.deepEqual(
    layout.overlappingControls.map((entry) => [entry.label, entry.covers]),
    [['First', 'control "Second"']],
  );
});

it('an overlap of TOUCH_GAP or less, a transparent control and a control holding its own text are not overlapping controls', async () => {
  const layout = await layoutOf(
    // 3px over an image: within TOUCH_GAP.
    '<div style="position:relative;width:200px;height:60px"><img alt="Chart" width="100" height="60" style="display:block" src="' +
      PNG +
      '"><button aria-label="Near" style="position:absolute;left:97px;top:0;width:60px;height:20px;border:0;background:#333"></button></div>' +
      // A transparent link stretched over a card: it paints nothing.
      '<div style="position:relative;width:200px;height:50px"><p style="margin:0">Card text</p><a href="#" aria-label="Whole card" style="position:absolute;inset:0"></a></div>' +
      // A control with its own label: the label is inside it.
      '<button style="background:#333;color:#fff">Own label</button>',
  );
  assert.deepEqual(layout.overlappingControls, []);
});

it('decoration is visible content too: a control over a decorative image or an aria-hidden graphic covers it', async () => {
  const layout = await layoutOf(
    '<div style="position:relative;width:200px;height:60px"><img alt="" width="200" height="60" style="display:block" src="' +
      PNG +
      '"><button aria-label="On a photo" style="position:absolute;left:150px;top:0;width:60px;height:60px;border:0;background:#333"></button></div>' +
      '<div style="position:relative;width:200px;height:60px"><svg aria-hidden="true" width="200" height="60" style="display:block"><rect width="200" height="60" fill="#888"/></svg><button aria-label="On a chart" style="position:absolute;left:150px;top:0;width:60px;height:60px;border:0;background:#333"></button></div>',
  );
  assert.deepEqual(
    layout.overlappingControls.map((entry) => [entry.label, entry.covers]),
    [
      ['On a photo', 'image "img"'],
      ['On a chart', 'image "svg"'],
    ],
  );
});

it('a control that sits entirely on a graphic is on its backdrop, not over content', async () => {
  const layout = await layoutOf(
    '<div style="position:relative;width:220px;height:80px">' +
      '<svg aria-hidden="true" width="220" height="80" style="position:absolute;left:-10px;top:-10px;width:240px;height:100px"><rect width="240" height="100" fill="#888"/></svg>' +
      '<button aria-label="On the field" style="position:absolute;left:150px;top:20px;width:60px;height:40px;border:0;background:#333"></button>' +
      '</div>',
  );
  assert.deepEqual(layout.overlappingControls, []);
});

it('a control fixed to the viewport floats over the page by design and is not an overlapping control', async () => {
  const layout = await layoutOf(
    '<p style="margin:0;white-space:nowrap">Text under the fixed header</p>' +
      '<button aria-label="Fixed" style="position:fixed;left:0;top:0;width:60px;height:24px;border:0;background:#333"></button>',
  );
  assert.deepEqual(layout.overlappingControls, []);
});

it('a button or a link styled as a button whose label wraps over two lines is a wrapped label, a plain link or a label on one line is not', async () => {
  const layout = await layoutOf(
    '<button style="width:90px;background:#333;color:#fff;padding:4px 8px">Ouvrir un compte</button> ' +
      '<a href="#" style="display:inline-block;width:90px;background:#333;color:#fff;padding:4px 8px">Contacter l&rsquo;&eacute;quipe</a> ' +
      '<p style="width:90px;margin:0"><a href="#">A plain link that wraps over lines</a></p>' +
      '<button style="background:#333;color:#fff">One line</button>',
  );
  assert.deepEqual(
    layout.wrappedLabels.map((entry) => [entry.text, entry.lines]),
    [
      ['Ouvrir un compte', 2],
      ['Contacter l’équipe', 2],
    ],
  );
});

it('a rounded chip whose label wraps is a wrapped chip, and not a wrapped label as well', async () => {
  const layout = await layoutOf(
    '<a href="#" class="chip" style="display:inline-block;width:60px;border-radius:12px;background:#ddd;padding:4px 8px">Place de marche</a>',
  );
  assert.deepEqual(
    layout.wrappedChips.map((chip) => chip.text),
    ['Place de marche'],
  );
  assert.deepEqual(layout.wrappedLabels, []);
});

it('a heading over MAX_HEADING_LINES lines is a long heading, counted in lines; one of at most that many is not', async () => {
  const layout = await layoutOf(
    '<h2>One<br>Two<br>Three<br>Four</h2>' +
      '<h2>One<br>Two<br>Three<br>Four<br>Five</h2>' +
      '<h1 role="heading" aria-level="1">One<br>Two<br>Three<br>Four<br>Five<br>Six</h1>',
  );
  assert.equal(MAX_HEADING_LINES, 4);
  assert.deepEqual(
    layout.longHeadings.map((entry) => [entry.selector, entry.lines]),
    [
      ['h2', 5],
      ['h1', 6],
    ],
  );
});

it('a tab outside its tablist or the viewport is reported unless the tablist scrolls', async () => {
  const tabs = (names: string[]) =>
    names
      .map(
        (name) =>
          '<button role="tab" style="flex:none;width:100px">' +
          name +
          '</button>',
      )
      .join('');
  const layout = await layoutOf(
    '<div role="tablist" style="display:flex;width:150px;overflow:hidden">' +
      tabs(['Alpha', 'Beta', 'Gamma']) +
      '</div>' +
      '<div role="tablist" style="display:flex;width:150px;overflow-x:auto">' +
      tabs(['Scroll one', 'Scroll two']) +
      '</div>' +
      '<div role="tablist" style="display:flex;width:1200px">' +
      tabs([
        'Left',
        'Mid',
        'Far',
        'Farther',
        'Farthest',
        'Gone',
        'Wide',
        'More',
        'Even more',
        'Last',
      ]) +
      '</div>',
  );
  const by = (name: string) =>
    layout.offscreenTabs.find((tab) => tab.text === name);
  assert.equal(by('Alpha'), undefined);
  assert.equal(by('Beta')?.outside, 'tablist');
  assert.equal(by('Beta')?.side, 'right');
  assert.equal(by('Gamma')?.outside, 'tablist');
  assert.equal(by('Scroll two'), undefined);
  assert.equal(by('Left'), undefined);
  assert.equal(by('More'), undefined);
  assert.equal(by('Even more')?.outside, 'viewport');
  assert.equal(by('Last')?.outside, 'viewport');
  assert.equal(by('Last')?.side, 'right');
  assert.equal(by('Last')?.section, 1);
});

// The markup of a Udixio scrollable tab row: the row carries data-overflow-* while tabs are hidden on a side, the scrolling
// tab list is inside it.
const udixioRow = ({ attribute = 'data-overflow-end', selected = 0 } = {}) =>
  '<div ' +
  attribute +
  ' style="display:flex;width:300px">' +
  '<div role="tablist" style="display:flex;flex:1;min-width:0;overflow-x:auto">' +
  ['Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon']
    .map(
      (name, index) =>
        '<button role="tab" aria-selected="' +
        (index === selected) +
        '" style="flex:none;width:120px">' +
        name +
        '</button>',
    )
    .join('') +
  '</div></div>';

it('a Udixio tab row that shows its affordance is not a hidden scroll area nor an offscreen tab while its selected tab is in view', async () => {
  const layout = await layoutOf(udixioRow());
  assert.deepEqual(layout.innerScroll, []);
  assert.deepEqual(layout.offscreenTabs, []);
});

it('the affordance on the start side counts too, and so does a scrolling wrapper around a tab list', async () => {
  const start = await layoutOf(udixioRow({ attribute: 'data-overflow-start' }));
  assert.deepEqual(start.innerScroll, []);
  assert.deepEqual(start.offscreenTabs, []);
  const wrapped = await layoutOf(
    '<div data-overflow-end style="width:300px"><div style="overflow-x:auto">' +
      '<div role="tablist" style="display:flex;width:700px">' +
      '<button role="tab" aria-selected="true" style="flex:none;width:200px">One</button>' +
      '<button role="tab" aria-selected="false" style="flex:none;width:250px">Two</button>' +
      '<button role="tab" aria-selected="false" style="flex:none;width:250px">Three</button>' +
      '</div></div></div>',
  );
  assert.deepEqual(wrapped.innerScroll, []);
  assert.deepEqual(wrapped.offscreenTabs, []);
});

it('a scrolling tab row with no affordance is still a hidden scroll area when it is not a tab list', async () => {
  const layout = await layoutOf(
    '<div style="width:300px"><div style="overflow-x:auto"><div style="width:700px">wide</div></div></div>',
  );
  assert.equal(layout.innerScroll.length, 1);
});

it('a tab row with its affordance still fails when the selected tab is cut off', async () => {
  const layout = await layoutOf(udixioRow({ selected: 4 }));
  assert.equal(layout.innerScroll.length, 1);
  assert.equal(layout.offscreenTabs.length, 1);
  assert.equal(layout.offscreenTabs[0].text, 'Epsilon');
  assert.equal(layout.offscreenTabs[0].outside, 'tablist');
});

it('a wrapper that scrolls a tab list without the affordance keeps its findings', async () => {
  const layout = await layoutOf(
    '<div style="width:300px;overflow-x:auto"><div role="tablist" style="display:flex;width:700px">' +
      '<button role="tab" aria-selected="true" style="flex:none;width:200px">One</button>' +
      '<button role="tab" aria-selected="false" style="flex:none;width:250px">Two</button>' +
      '<button role="tab" aria-selected="false" style="flex:none;width:250px">Three</button>' +
      '</div></div>',
  );
  assert.equal(layout.innerScroll.length, 1);
});

// A field 800px wide and 300px tall, its polygon clip-path cutting from its left side at 60% of its height to its
// bottom right corner: the cut edge runs from (0, 180px) to (800px, 300px).
const CUT_FIELD =
  '<div class="field" style="position:absolute;left:0;top:0;width:800px;height:300px;background:#99f;' +
  'clip-path:polygon(0 0, 100% 0, 100% 100%, 0 60%)"></div>';
// The page of the clip tests: a section with a box (absolutely positioned content alone would leave it empty).
const clipOf = (body: string, options = LAYOUT_OPTIONS) =>
  withHtml(
    STYLE +
      '<section style="position:relative;height:400px">' +
      body +
      '</section>',
    (page) => page.evaluate(inspectLayout, { ...options, scope: null }),
  );
const titleAt = (left: number, top: number, text = 'Crossing title') =>
  '<p style="position:absolute;left:' +
  left +
  'px;top:' +
  top +
  'px;margin:0">' +
  text +
  '</p>';

it('a text line that crosses the cut edge of a polygon clip-path is a touch with a gap of 0', async () => {
  const layout = await clipOf(CUT_FIELD + titleAt(40, 170));
  assert.deepEqual(layout.clipTouching, [
    { text: 'Crossing title', clipper: 'div.field', section: 1, gap: 0 },
  ]);
});

it('the gap to the cut edge is measured with the spacing threshold of the texts, and a farther text is no touch', async () => {
  // The text sits about 35px above the edge: no touch at the 4px threshold, a touch once the threshold is 50px.
  const above = CUT_FIELD + titleAt(40, 130, 'Above the edge');
  const layout = await clipOf(above);
  assert.deepEqual(layout.clipTouching, []);
  const wide = await withHtml(
    STYLE + '<section>' + above + '</section>',
    (page) =>
      page.evaluate(inspectLayout, {
        ...LAYOUT_OPTIONS,
        touchGap: 50,
        scope: null,
      }),
  );
  assert.equal(wide.clipTouching.length, 1);
  assert.equal(wide.clipTouching[0].text, 'Above the edge');
  assert.ok(
    wide.clipTouching[0].gap >= 30 && wide.clipTouching[0].gap < 40,
    JSON.stringify(wide.clipTouching),
  );
});

it('an edge that a card painted over the field hides is not a touch', async () => {
  const card =
    '<div style="position:absolute;left:100px;top:150px;width:300px;height:100px;background:#fff"></div>';
  // The text lies on the card, and the edge under it is not seen.
  const layout = await clipOf(CUT_FIELD + card + titleAt(120, 170));
  assert.deepEqual(layout.clipTouching, []);
});

it('the sides of a polygon along its own box are not cut edges, and a shape that is not a polygon is not read', async () => {
  // A polygon that is a rectangle has no cut: its bottom side is the box's, and a text on it is no touch.
  const rectangle =
    '<div style="position:absolute;left:0;top:0;width:800px;height:300px;background:#99f;' +
    'clip-path:polygon(0 0, 100% 0, 100% 100%, 0 100%)"></div>';
  const flat = await clipOf(rectangle + titleAt(40, 290, 'On the box side'));
  assert.deepEqual(flat.clipTouching, []);
  // A circle is not read: its edge is not a polygon's.
  const circle =
    '<div style="position:absolute;left:0;top:0;width:800px;height:300px;background:#99f;clip-path:circle(50% at 50% 50%)"></div>';
  const round = await clipOf(circle + titleAt(240, 140, 'On the circle'));
  assert.deepEqual(round.clipTouching, []);
});

it('a calc() coordinate of the polygon is read, so its edge is where the calc puts it', async () => {
  const calc =
    '<div style="position:absolute;left:0;top:0;width:800px;height:300px;background:#99f;' +
    'clip-path:polygon(0 0, calc(100% - 0px) 0, 100% 100%, 0 calc(50% + 30px))"></div>';
  const layout = await clipOf(calc + titleAt(40, 170, 'Calc title'));
  assert.deepEqual(
    layout.clipTouching.map((entry) => [entry.text, entry.gap]),
    [['Calc title', 0]],
  );
});
