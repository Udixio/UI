// The composition checks in a real browser, on small pages served by the browser itself (no dev server).
import assert from 'node:assert/strict';
import type { Browser, Page } from 'playwright-core';
import { afterAll, beforeAll, it } from 'vitest';
import {
  COMPOSITION_OPTIONS,
  compositionFindings,
  inspectComposition,
  type InspectCompositionOptions,
} from './composition-checks';
import { TOP_LEVEL_SELECTOR } from './page-checks';
import { installProbe } from './probe-page';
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
  viewport = { width: 1200, height: 800 },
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
  section { box-sizing: border-box }
  .columns { display: flex; align-items: flex-start }
  .left { width: 500px }
  .art { width: 600px; height: 700px; display: block }
  .view { border: 1px solid #888; border-radius: 16px; width: 90px; padding: 8px }
</style>`;

const compositionOf = (
  body: string,
  options: Partial<InspectCompositionOptions> = {},
) =>
  withHtml(STYLE + body, (page) =>
    page.evaluate(inspectComposition, {
      ...COMPOSITION_OPTIONS,
      scope: null,
      emptyZones: true,
      viewsAlike: false,
      ...options,
    }),
  );

const HERO =
  '<section><div class="columns"><div class="left"><h1>Title</h1><p>Short text.</p><button>Go</button></div>' +
  '<svg class="art" role="img" aria-label="Art"><rect width="600" height="700" fill="#99f"/></svg></div></section>';

it('the empty zone beside a short column of text next to a tall image is reported with its size, place and nearest content', async () => {
  const { emptyZones } = await compositionOf(HERO);
  assert.equal(emptyZones.length, 1);
  const [zone] = emptyZones;
  assert.equal(zone.section, 1);
  // Inside the 500px column, to the right of its ragged short lines, over the whole 700px of the section.
  assert.ok(zone.x < 100 && zone.width >= 400, JSON.stringify(zone));
  assert.ok(zone.height >= 540, JSON.stringify(zone));
  assert.equal(zone.nearest, 'svg.art');
  const [finding] = compositionFindings({ emptyZones });
  assert.equal(finding.level + ' ' + finding.kind, 'WARN empty-zone');
  assert.match(
    finding.message,
    /^section 1: empty zone \d+x\d+ at \d+,\d+ beside svg\.art$/,
  );
});

it('the zone under a text as wide as its column is reported, as the page has no ragged text to leave it in', async () => {
  // Texts as wide as their column: the empty zone is what is under them.
  const { emptyZones } = await compositionOf(
    '<section><div class="columns"><div class="left"><p style="text-align:justify">' +
      'A paragraph that is long enough to fill the width of its column on every line it takes, so that nothing is empty beside it. '.repeat(
        2,
      ) +
      '</p></div><svg class="art" role="img" aria-label="Art"><rect width="600" height="700"/></svg></div></section>',
  );
  assert.equal(emptyZones.length, 1);
  assert.ok(emptyZones[0].width >= 480, JSON.stringify(emptyZones[0]));
  assert.ok(emptyZones[0].height >= 500, JSON.stringify(emptyZones[0]));
  assert.ok(emptyZones[0].nearest?.startsWith('"A paragraph'));
});

it('no zone is reported under 121px tall, under a quarter of the content area, or with the zones off', async () => {
  // A section 100px tall: its zones are 100px tall at most.
  const flat = await compositionOf(
    '<section><div class="columns"><div class="left"></div>' +
      '<svg class="art" style="height:100px" role="img" aria-label="Art"><rect width="600" height="100"/></svg></div></section>',
  );
  assert.deepEqual(flat.emptyZones, []);
  // 100 x 700 empty in 1200 x 700: 8%.
  const narrow = await compositionOf(
    '<section><div class="columns"><div style="width:100px;height:700px"></div>' +
      '<svg width="1100" height="700" role="img" aria-label="Art"><rect width="1100" height="700"/></svg></div></section>',
  );
  assert.deepEqual(narrow.emptyZones, []);
  const off = await compositionOf(HERO, { emptyZones: false });
  assert.deepEqual(off.emptyZones, []);
});

it('the padding of a section is not part of its content area', async () => {
  // 400px of padding on each side: a third of the section each, empty, and none of it counts.
  const padded = await compositionOf(
    '<section style="padding:0 400px"><svg width="400" height="300" role="img" aria-label="Art" style="display:block"><rect width="400" height="300"/></svg></section>',
  );
  assert.deepEqual(padded.emptyZones, []);
});

it('an element with a background gradient or image is content, however empty it looks', async () => {
  const field = await compositionOf(
    '<section><div class="columns"><div class="left"><h1>Title</h1></div>' +
      '<div style="width:600px;height:700px;background:linear-gradient(#99f,#f99)"></div></div>' +
      '<div style="position:absolute;left:0;top:140px;width:500px;height:560px;background:linear-gradient(#eee,#fff)"></div></section>',
  );
  assert.deepEqual(field.emptyZones, []);
  const plain = await compositionOf(
    '<section><div class="columns"><div class="left"><h1>Title</h1></div>' +
      '<div style="width:600px;height:700px;background:#ddd"></div></div></section>',
  );
  // A flat colour is not content: the panel is empty and so is under the title.
  assert.equal(plain.emptyZones.length, 1);
});

it('a decoration drawn under a section by an element outside it counts as content', async () => {
  const outside = await compositionOf(
    '<svg style="position:absolute;left:0;top:0;width:1200px;height:900px" aria-hidden="true"><rect width="1200" height="900" fill="#eef"/></svg>' +
      HERO.replace('<section>', '<section style="position:relative">'),
  );
  assert.deepEqual(outside.emptyZones, []);
});

it('a header, a footer and a nav are not looked at', async () => {
  const { emptyZones } = await compositionOf(
    '<header><div class="columns"><div class="left"><b>Logo</b></div><svg class="art" role="img" aria-label="Art"><rect width="600" height="700"/></svg></div></header>' +
      '<footer><div class="columns"><div class="left"><b>Legal</b></div><svg class="art" role="img" aria-label="Art"><rect width="600" height="700"/></svg></div></footer>' +
      '<section><p>Fine.</p></section>',
  );
  assert.deepEqual(emptyZones, []);
});

const VIEW = (labels: string[], style = '') =>
  '<section><div class="view" style="' +
  style +
  '">' +
  labels.map((label) => '<div>' + label + '</div>').join('') +
  '</div></section>';

it('a view whose labels wrap is too narrow, and says how many wrap', async () => {
  const { compressedViews } = await compositionOf(
    VIEW([
      'Net revenue today',
      'Gross sales total',
      'Unique visitors',
      'Refunds',
      'Chargebacks',
    ]),
    { emptyZones: false },
  );
  assert.equal(compressedViews.length, 1);
  const [view] = compressedViews;
  assert.equal(view.selector, 'div.view');
  assert.equal(view.section, 1);
  assert.ok('labels' in view);
  assert.equal(view.labels, 5);
  assert.equal(view.wrapped, 3);
  const [finding] = compositionFindings({ compressedViews });
  assert.equal(finding.level, 'WARN');
  assert.equal(finding.kind, 'compressed-view');
  assert.match(
    finding.message,
    /^div\.view \(section 1\): view div\.view is too narrow: 3 of 5 labels wrap \("Net revenue today", "Gross sales total", "Unique visitors"\)$/,
  );
});

it('a view that is wide enough, with too few texts, a small radius, no border or shadow, or few wrapped labels is not reported', async () => {
  const labels = [
    'Net revenue today',
    'Gross sales total',
    'Unique visitors',
    'Refunds',
    'Chargebacks',
  ];
  const wide = await compositionOf(VIEW(labels, 'width:400px'), {
    emptyZones: false,
  });
  assert.deepEqual(wide.compressedViews, []);
  const few = await compositionOf(VIEW(labels.slice(0, 3)), {
    emptyZones: false,
  });
  assert.deepEqual(few.compressedViews, []);
  const square = await compositionOf(VIEW(labels, 'border-radius:8px'), {
    emptyZones: false,
  });
  assert.deepEqual(square.compressedViews, []);
  const bare = await compositionOf(VIEW(labels, 'border:0'), {
    emptyZones: false,
  });
  assert.deepEqual(bare.compressedViews, []);
  // One label in six wraps: 17%, not more than 20%.
  const one = await compositionOf(
    VIEW(['Net revenue today', 'A', 'B', 'C', 'D', 'E']),
    { emptyZones: false },
  );
  assert.deepEqual(one.compressedViews, []);
  // Long texts are not labels, and a label of four words is not short.
  const prose = await compositionOf(
    VIEW([
      'A long sentence that has to wrap in a card',
      'Another sentence that wraps over lines',
      'And a third one that wraps as well',
      'Four words wrap here',
    ]),
    { emptyZones: false },
  );
  assert.deepEqual(prose.compressedViews, []);
});

it('a shadow makes a view, a transparent one does not, and a view inside a reported view is part of it', async () => {
  const labels = [
    'Net revenue today',
    'Gross sales total',
    'Unique visitors',
    'Refunds',
  ];
  const shadow = await compositionOf(
    VIEW(labels, 'border:0;box-shadow:0 4px 12px rgba(0,0,0,.2)'),
    { emptyZones: false },
  );
  assert.equal(shadow.compressedViews.length, 1);
  const transparent = await compositionOf(
    VIEW(labels, 'border:0;box-shadow:0 4px 12px rgba(0,0,0,0)'),
    { emptyZones: false },
  );
  assert.deepEqual(transparent.compressedViews, []);
  const nested = await compositionOf(
    '<section><div class="view" style="width:170px"><div class="view" style="width:120px">' +
      labels.map((label) => '<div>' + label + '</div>').join('') +
      '</div></div></section>',
    { emptyZones: false },
  );
  assert.equal(nested.compressedViews.length, 1);
});

it('with a scope only what is inside it is read', async () => {
  const labels = [
    'Net revenue today',
    'Gross sales total',
    'Unique visitors',
    'Refunds',
  ];
  const html = VIEW(labels) + '<section><p>Fine.</p></section>';
  const { two, one } = await withHtml(STYLE + html, async (page) => ({
    two: await page.evaluate(inspectComposition, {
      ...COMPOSITION_OPTIONS,
      scope: 2,
      emptyZones: false,
      viewsAlike: false,
    }),
    one: await page.evaluate(inspectComposition, {
      ...COMPOSITION_OPTIONS,
      scope: 1,
      emptyZones: false,
      viewsAlike: false,
    }),
  }));
  assert.deepEqual(two.compressedViews, []);
  assert.equal(one.compressedViews.length, 1);
});

// A framed view: 500 x 360 with a border and a radius, in a section; the left column holds a title and a short line, the
// right one is a chart (an svg) of a different height.
const DASHBOARD = (inner: string, style = '') =>
  '<section><div class="card" style="' +
  style +
  '">' +
  inner +
  '</div></section>';
const CARD_STYLE =
  '<style>.card { border: 1px solid #888; border-radius: 16px; width: 520px; height: 360px; box-sizing: border-box; padding: 8px }' +
  ' .row { display: flex; align-items: flex-start } .col { width: 100px }</style>';
const CHART =
  '<svg width="400" height="340" role="img" aria-label="Chart"><rect width="400" height="340"/></svg>';
const withCard = (
  body: string,
  options: Partial<InspectCompositionOptions> = {},
) => compositionOf(CARD_STYLE + body, options);

it('the empty zone inside a framed view is reported with the view, relative to its content box', async () => {
  // A 100px column holding one short label next to a chart: 100 wide, 300 tall, 100*300 / (502*342) = 17%... so make the column wider.
  const { viewZones } = await withCard(
    DASHBOARD(
      '<div class="row"><div style="width:200px"><b>Hi</b></div>' +
        CHART +
        '</div>',
    ).replace('width: 520px', 'width: 620px'),
    {},
  ).then((found) => found);
  assert.equal(viewZones.length, 1, JSON.stringify(viewZones));
  const [zone] = viewZones;
  assert.equal(zone.view, 'div.card');
  assert.equal(zone.section, 1);
  assert.ok(zone.height > 100 && zone.width >= 150, JSON.stringify(zone));
  assert.equal(zone.nearest, '"Hi"');
  const [finding] = compositionFindings({ viewZones });
  assert.equal(finding.level + ' ' + finding.kind, 'WARN empty-zone');
  assert.match(
    finding.message,
    /^section 1: empty zone \d+x\d+ inside div\.card \(section 1\) at \d+,\d+ beside "Hi"$/,
  );
});

it('a framed view that is full, small, or without a frame has no zone, nor does one when the zones are off', async () => {
  const filled = await withCard(
    DASHBOARD(
      '<div class="row"><div class="col"><b>Hi</b><svg width="80" height="300"><rect width="80" height="300"/></svg></div>' +
        CHART.replace('width="400"', 'width="380"') +
        '</div>',
    ),
  );
  assert.deepEqual(filled.viewZones, []);
  const small = await withCard(
    DASHBOARD('<b>Hi</b>', 'width:200px;height:150px'),
  );
  assert.deepEqual(small.viewZones, []);
  const plain = await withCard(DASHBOARD('<b>Hi</b>', 'border:0'));
  assert.deepEqual(plain.viewZones, []);
  const square = await withCard(DASHBOARD('<b>Hi</b>', 'border-radius:4px'));
  assert.deepEqual(square.viewZones, []);
  const off = await withCard(DASHBOARD('<b>Hi</b>'), { emptyZones: false });
  assert.deepEqual(off.viewZones, []);
  // The same card, empty but for one label: reported.
  const empty = await withCard(DASHBOARD('<b>Hi</b>'));
  assert.equal(empty.viewZones.length, 1);
});

it('a background different from the parent, or a shadow, makes a framed view; the parent colour does not', async () => {
  const filled = await withCard(
    DASHBOARD('<b>Hi</b>', 'border:0;background:#eef'),
  );
  assert.equal(filled.viewZones.length, 1);
  const shadow = await withCard(
    DASHBOARD('<b>Hi</b>', 'border:0;box-shadow:0 4px 12px rgba(0,0,0,.2)'),
  );
  assert.equal(shadow.viewZones.length, 1);
  const same = await withCard(
    '<style>section { background: #eef }</style>' +
      DASHBOARD('<b>Hi</b>', 'border:0;background:#eef'),
  );
  assert.deepEqual(same.viewZones, []);
});

it('a decorative fill inside a framed view counts as content', async () => {
  const gradient = await withCard(
    DASHBOARD(
      '<b>Hi</b><div style="position:absolute;left:8px;top:40px;width:480px;height:300px;background:linear-gradient(#99f,#f99)"></div>',
      'position:relative',
    ),
  );
  assert.deepEqual(gradient.viewZones, []);
});

const TITLE_STYLE =
  '<style>.card { border: 1px solid #888; border-radius: 16px; width: 260px; height: 220px; box-sizing: border-box; padding: 8px; font-size: 16px }</style>';
const withTitle = (
  inner: string,
  options: Partial<InspectCompositionOptions> = {},
) =>
  compositionOf(TITLE_STYLE + DASHBOARD(inner), {
    emptyZones: false,
    ...options,
  });

it('a heading of at most eight words that wraps in a framed view is a too narrow view', async () => {
  const { compressedViews } = await withTitle(
    '<h3 style="margin:0;font-size:34px">Quarterly revenue</h3><p>Body.</p>',
  );
  assert.equal(compressedViews.length, 1);
  const [view] = compressedViews;
  assert.equal(view.selector, 'div.card');
  assert.ok('title' in view);
  assert.equal(view.title, 'Quarterly revenue');
  const [finding] = compositionFindings({ compressedViews });
  assert.equal(finding.level + ' ' + finding.kind, 'WARN compressed-view');
  assert.equal(
    finding.message,
    'div.card (section 1): view div.card is too narrow: its title wraps ("Quarterly revenue")',
  );
});

it('the largest text of the top bar is the title when the view has no heading', async () => {
  const { compressedViews } = await withTitle(
    '<div><span style="font-size:34px">Net revenue today</span><span> ok</span></div><p>Body.</p>',
  );
  assert.equal(compressedViews.length, 1);
  const [view] = compressedViews;
  assert.ok('title' in view);
  assert.equal(view.title, 'Net revenue today');
});

it('a title that fits, a long heading, or a heading in a view that is too small is not reported', async () => {
  const fits = await withTitle('<h3 style="margin:0">Revenue</h3><p>Body.</p>');
  assert.deepEqual(fits.compressedViews, []);
  const long = await withTitle(
    '<h3 style="margin:0;font-size:20px">A heading of far more than eight words that wraps over lines</h3><p>Body.</p>',
  );
  assert.deepEqual(long.compressedViews, []);
  const small = await compositionOf(
    TITLE_STYLE.replace(
      'width: 260px; height: 220px',
      'width: 160px; height: 120px',
    ) + DASHBOARD('<h3 style="margin:0;font-size:34px">Quarterly revenue</h3>'),
    { emptyZones: false },
  );
  assert.deepEqual(small.compressedViews, []);
});

it('the title of a view inside a framed view belongs to the inner view', async () => {
  const { compressedViews } = await withTitle(
    '<p>Outer.</p><div class="card" style="width:200px;height:200px"><h3 style="margin:0;font-size:34px">Quarterly revenue</h3></div>',
    {},
  );
  assert.equal(compressedViews.length, 1);
  assert.equal(compressedViews[0].selector, 'div.card');
});

// Two columns side by side in a section 1200px wide: a column of `count` full-width lines (24px each, drawn as decorated
// blocks, so that they are content the zones see) and a figure of `height` pixels. Their ends are what the column rule compares.
const COLUMN = (count: number, width = 400) =>
  '<div class="left" style="width:' +
  width +
  'px">' +
  '<div class="line" style="height:24px;background:linear-gradient(#ccc,#ccc)"></div>'.repeat(
    count,
  ) +
  '</div>';
const FIGURE = (height: number, width = 800) =>
  '<svg class="art" style="width:' +
  width +
  'px;height:' +
  height +
  'px" role="img" aria-label="Art">' +
  '<rect width="' +
  width +
  '" height="' +
  height +
  '"/></svg>';
const ROW = (children: string) =>
  '<section><div class="columns">' + children + '</div></section>';

it('the column of a two-column layout that ends well above the other one is an empty zone, though no zone of the section reaches its share', async () => {
  // 21 lines end at about 501px, the figure at 800px: a 400px column under 299px of nothing, 12% of the section.
  const { emptyZones, columnZones } = await compositionOf(
    ROW(COLUMN(21) + FIGURE(800)),
  );
  assert.deepEqual(emptyZones, []);
  assert.equal(columnZones.length, 1, JSON.stringify(columnZones));
  const [zone] = columnZones;
  assert.equal(zone.section, 1);
  assert.equal(zone.width, 400);
  assert.equal(zone.x, 0);
  assert.equal(zone.nearest, 'div.line');
  assert.ok(zone.height >= 280 && zone.height <= 320, JSON.stringify(zone));
  const [finding] = compositionFindings({ columnZones });
  assert.equal(finding.level + ' ' + finding.kind, 'WARN empty-zone');
  assert.match(
    finding.message,
    /^section 1: empty zone 400x\d+ at 0,\d+ beside div\.line: the other column of its two-column row ends \d+px lower$/,
  );
  // With the zones off (a phone, a tablet), a column is not read.
  const off = await compositionOf(ROW(COLUMN(21) + FIGURE(800)), {
    emptyZones: false,
  });
  assert.deepEqual(off.columnZones, []);
});

it('a void the section reports already is not reported again as a column', async () => {
  // 11 lines end at about 261px: the void under them is 22% of the section, which reports it.
  const { emptyZones, columnZones } = await compositionOf(
    ROW(COLUMN(11) + FIGURE(800)),
  );
  assert.equal(emptyZones.length, 1);
  assert.deepEqual(columnZones, []);
});

it('balanced two-column layouts are silent: equal ends, a gap under the minimum, and a gap under a share of a tall row', async () => {
  // Both columns end together (501px and 504px).
  const equal = await compositionOf(ROW(COLUMN(21) + FIGURE(504)), {
    minShare: 1,
  });
  assert.deepEqual(equal.columnZones, []);
  // A gap of about 139px in a 400px row: over 30% of the row, under the 160px minimum.
  const short = await compositionOf(ROW(COLUMN(11) + FIGURE(400)), {
    minShare: 1,
  });
  assert.deepEqual(short.columnZones, []);
  // A gap of about 219px in a 1200px row: over the 160px minimum, under 30% of the row (360px).
  const tall = await compositionOf(ROW(COLUMN(41) + FIGURE(1200)), {
    minShare: 1,
  });
  assert.deepEqual(tall.columnZones, []);
});

it('a row of three, a column with no content and a box out of the flow are not two-column layouts', async () => {
  const three = await compositionOf(
    ROW(COLUMN(21) + FIGURE(800, 400) + FIGURE(800, 400)),
    { minShare: 1 },
  );
  assert.deepEqual(three.columnZones, []);
  const spacer = await compositionOf(
    ROW('<div class="left" style="width:400px"></div>' + FIGURE(800)),
    { minShare: 1 },
  );
  assert.deepEqual(spacer.columnZones, []);
  const overlay = await compositionOf(
    '<section style="position:relative;height:800px">' +
      COLUMN(21) +
      '<div style="position:absolute;left:420px;top:0;width:300px;height:800px;background:#333"></div></section>',
    { minShare: 1 },
  );
  assert.deepEqual(overlay.columnZones, []);
});

// The views of the page, read for views-alike: a card of four labels that fit on one line, with a border and a radius,
// holding what is given after them.
const CARD_LABELS =
  '<div>Net revenue</div><div>Gross sales</div><div>Unique visitors</div><div>Refunds</div>';
const CARD = (inner = '', style = '') =>
  '<section><div class="view" style="width:260px;' +
  style +
  '">' +
  CARD_LABELS +
  inner +
  '</div></section>';
const PICTURE =
  '<img alt="" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" style="display:block;width:200px;height:120px">';
const ICON =
  '<svg width="24" height="24" role="img" aria-label="Icon"><rect width="24" height="24"/></svg>';
const BIG_SVG =
  '<svg width="200" height="120" role="img" aria-label="Figure"><rect width="200" height="120" fill="#99f"/></svg>';
// A decorative box of the given size with a gradient, which is a background image as the other checks read it.
const SWATCH = (size: number) =>
  '<div style="width:' +
  size +
  'px;height:' +
  size +
  'px;background:linear-gradient(#99f,#f99)"></div>';
const viewsOf = (body: string) =>
  compositionOf(body, { emptyZones: false, viewsAlike: true }).then(
    ({ views }) => views,
  );

it('the views of the page are read in document order, each with its label, its section and whether it holds media', async () => {
  const views = await viewsOf(CARD() + CARD() + CARD() + CARD() + CARD());
  assert.equal(views.length, 5);
  assert.deepEqual(views[0], {
    selector: 'div.view',
    section: 1,
    media: false,
  });
  assert.deepEqual(
    views.map((view) => view.section),
    [1, 2, 3, 4, 5],
  );
});

it('of five views, two holding an image or a large svg hold media, and a view holding only an icon is a panel of text', async () => {
  const views = await viewsOf(
    CARD() + CARD(ICON) + CARD() + CARD(PICTURE) + CARD(BIG_SVG),
  );
  assert.deepEqual(
    views.map((view) => view.media),
    [false, false, false, true, true],
  );
});

it('a descendant with a background image of the media size holds media, a smaller one does not, and the own background of a view is not read', async () => {
  const views = await viewsOf(
    CARD(SWATCH(200)) +
      CARD(SWATCH(20)) +
      '<section><div class="view" style="width:260px;background:linear-gradient(#99f,#f99)">' +
      CARD_LABELS +
      '</div></section>',
  );
  assert.deepEqual(
    views.map((view) => view.media),
    [true, false, false],
  );
});

it('a view that holds another view is not counted: the one inside it is', async () => {
  const views = await viewsOf(
    '<section><div class="view" style="width:260px">' +
      CARD_LABELS +
      '<div class="inner" style="border:1px solid #888;border-radius:12px;padding:4px">' +
      CARD_LABELS +
      '</div></div></section>',
  );
  assert.deepEqual(views, [
    { selector: 'div.inner', section: 1, media: false },
  ]);
});

it('a box with fewer than four texts is not a view, and the views are read only when asked', async () => {
  const few = await viewsOf(
    '<section><div class="view" style="width:260px"><div>Net revenue</div><div>Refunds</div></div></section>',
  );
  assert.deepEqual(few, []);
  const off = await compositionOf(CARD(), { emptyZones: false });
  assert.deepEqual(off.views, []);
});
