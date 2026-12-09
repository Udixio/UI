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
import { waitForImages } from './capture';
import { firstScreenViewFinding } from './first-screen-view';
import { TOP_LEVEL_SELECTOR } from './page-checks';
import { installProbe } from './probe-page';
import { launchBrowser } from './test-support/browser';
import { viewsAlikeFinding } from './views-alike';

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
  withHtml(STYLE + body, async (page) => {
    // As the page pass does: the images are complete before the page is read.
    await waitForImages(page);
    return page.evaluate(inspectComposition, {
      ...COMPOSITION_OPTIONS,
      scope: null,
      emptyZones: true,
      viewsAlike: false,
      firstScreenShapes: false,
      ...options,
    });
  });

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
      firstScreenShapes: false,
    }),
    one: await page.evaluate(inspectComposition, {
      ...COMPOSITION_OPTIONS,
      scope: 1,
      emptyZones: false,
      viewsAlike: false,
      firstScreenShapes: false,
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
// A 1 by 1 GIF: the picture's size is the one its CSS gives it.
const GIF =
  'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const PICTURE_STYLE = 'display:block;width:200px;height:120px';
const PICTURE = '<img alt="" src="' + GIF + '" style="' + PICTURE_STYLE + '">';
const IMAGE = (width: number, height: number, alt = '') =>
  '<img alt="' +
  alt +
  '" src="' +
  GIF +
  '" style="display:block;width:' +
  width +
  'px;height:' +
  height +
  'px">';
// An icon of 24 CSS pixels, and one of 48: both smaller than a picture.
const ICON =
  '<svg width="24" height="24" role="img" aria-label="Icon"><rect width="24" height="24"/></svg>';
const ICON_48 =
  '<svg width="48" height="48" role="img" aria-label="Icon"><rect width="48" height="48"/></svg>';
const BIG_SVG =
  '<svg width="200" height="120" role="img" aria-label="Figure"><rect width="200" height="120" fill="#99f"/></svg>';
const FIELD =
  '<input type="text" style="display:block;width:200px;height:120px">';
// A broken image: the file is not a picture, and the page shows nothing.
const BROKEN =
  '<img alt="" src="data:image/png;base64,AAAA" style="display:block;width:200px;height:120px">';
// A decorative box of the given size with a CSS gradient, and one with a url() background image of that size.
const GRADIENT_SWATCH = (size: number) =>
  '<div style="width:' +
  size +
  'px;height:' +
  size +
  'px;background:linear-gradient(#99f,#f99)"></div>';
const URL_SWATCH = (size: number) =>
  '<div style="width:' +
  size +
  'px;height:' +
  size +
  "px;background:url('" +
  GIF +
  '\')"></div>';
const viewsOf = (body: string) =>
  compositionOf(body, { emptyZones: false, viewsAlike: true }).then(
    ({ views }) => views,
  );
const pictures = (views: { picture: boolean }[]) =>
  views.map((view) => view.picture);

it('the views of the page are read in document order, each with its label, its section and whether it holds a picture', async () => {
  const views = await viewsOf(CARD() + CARD() + CARD() + CARD() + CARD());
  assert.equal(views.length, 5);
  assert.deepEqual(views[0], {
    selector: 'div.view',
    section: 1,
    picture: false,
  });
  assert.deepEqual(
    views.map((view) => view.section),
    [1, 2, 3, 4, 5],
  );
});

it('of five views, two holding an image or a large svg hold a picture, and a view holding only an icon is a panel of text', async () => {
  const views = await viewsOf(
    CARD() + CARD(ICON) + CARD() + CARD(PICTURE) + CARD(BIG_SVG),
  );
  assert.deepEqual(pictures(views), [false, false, false, true, true]);
});

it('a view holding an svg of 48 CSS pixels, or a form field, is a panel of text', async () => {
  const views = await viewsOf(CARD(ICON_48) + CARD(FIELD));
  assert.deepEqual(pictures(views), [false, false]);
});

it('a picture hidden with opacity or with visibility, or placed outside its view, does not count', async () => {
  const views = await viewsOf(
    CARD(PICTURE.replace('style="', 'style="opacity:0;')) +
      CARD(PICTURE.replace('style="', 'style="visibility:hidden;')) +
      CARD(
        PICTURE.replace(
          'style="',
          'style="position:absolute;left:-9999px;top:0;',
        ),
        'position:relative',
      ),
  );
  assert.deepEqual(pictures(views), [false, false, false]);
});

it('a broken image does not count, and an image that loads does', async () => {
  const views = await viewsOf(CARD(BROKEN) + CARD(PICTURE));
  assert.deepEqual(pictures(views), [false, true]);
});

it('a CSS gradient is not a picture, and a url() background image of the media size is one', async () => {
  const views = await viewsOf(
    CARD(GRADIENT_SWATCH(200)) + CARD(URL_SWATCH(200)),
  );
  assert.deepEqual(pictures(views), [false, true]);
});

it('an object, an embed or a url() background on the ::before of a view makes the view a picture of it', async () => {
  const views = await viewsOf(
    CARD(
      `<object data="${GIF}" type="image/gif" style="display:block;width:200px;height:120px"></object>`,
    ) +
      CARD(
        `<embed src="${GIF}" type="image/gif" style="display:block;width:200px;height:120px">`,
      ) +
      `<style>.decorated { position: relative } .decorated::before { content: ''; position: absolute; inset: 0; background: url('${GIF}') }</style>` +
      `<section><div class="view decorated" style="width:260px">${CARD_LABELS}</div></section>` +
      CARD(),
  );
  assert.deepEqual(pictures(views), [true, true, true, false]);
});

it("the view's own url() background counts as its descendants' do, and its own gradient does not", async () => {
  const views = await viewsOf(
    CARD('', "background-image:url('" + GIF + "')") +
      CARD('', 'background:linear-gradient(#99f,#f99)'),
  );
  assert.deepEqual(pictures(views), [true, false]);
});

it('a picture smaller than a quarter of its view does not count, and one of the share does', async () => {
  // A view of 400 by 400 CSS pixels: a picture of 100 by 100 covers 6 % of it, one of 200 by 150 covers 19 %.
  const big = 'width:400px;height:400px';
  const small = await viewsOf(CARD(IMAGE(100, 100), big));
  const large = await viewsOf(CARD(IMAGE(200, 150), big));
  assert.deepEqual(pictures(small), [false]);
  assert.deepEqual(pictures(large), [true]);
});

it('a picture under the side of 64 CSS pixels does not count, however large its area', async () => {
  const views = await viewsOf(CARD(IMAGE(40, 400), 'width:400px;height:400px'));
  assert.deepEqual(pictures(views), [false]);
});

it('three panels of text in four views raise views-alike, and two do not', async () => {
  const three = await viewsOf(CARD() + CARD() + CARD() + CARD(PICTURE));
  assert.match(
    viewsAlikeFinding(three)?.message ?? '',
    /^page: 3 of the 4 views are panels of text/,
  );
  const two = await viewsOf(CARD() + CARD() + CARD(PICTURE) + CARD(PICTURE));
  assert.equal(viewsAlikeFinding(two), null);
});

// A tile holding a photograph and, beside it, a bordered callout of four texts: the tile is a view, and so is the callout.
const TILE_WITH_CALLOUT_BESIDE =
  '<section><div class="view" style="width:520px;display:flex;align-items:flex-start;gap:8px;padding:8px">' +
  PICTURE +
  '<div class="inner" style="width:260px;border:1px solid #888;border-radius:12px;padding:4px">' +
  CARD_LABELS +
  '</div></div></section>';
// The same callout, with the photograph behind it as a backdrop that its box overlaps.
const TILE_WITH_CALLOUT_OVER =
  '<section><div class="view" style="width:260px;position:relative">' +
  '<img alt="" src="' +
  GIF +
  '" style="position:absolute;left:0;top:0;width:260px;height:150px">' +
  '<div class="inner" style="position:relative;border:1px solid #888;border-radius:12px;padding:4px">' +
  CARD_LABELS +
  '</div></div></section>';

it('a card holding a picture beside an inner card is counted once, as a picture view, and the inner card is not', async () => {
  const views = await viewsOf(TILE_WITH_CALLOUT_BESIDE);
  assert.deepEqual(views, [
    { selector: 'div.view', section: 1, picture: true },
  ]);
});

it('a picture behind an inner card does not make it a picture view: the inner card is the panel of text counted', async () => {
  const views = await viewsOf(TILE_WITH_CALLOUT_OVER);
  assert.deepEqual(views, [
    { selector: 'div.inner', section: 1, picture: false },
  ]);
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
    { selector: 'div.inner', section: 1, picture: false },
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

// The page pass waits for the images before it reads the views: a picture that loads late is counted once it has loaded.
const LATE_MS = 300;
const LATE_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="120"><rect width="200" height="120" fill="#99f"/></svg>';
it('a picture still loading when the page is read counts once it has loaded: the read waits for the images', async () => {
  const context = await browser.newContext({
    viewport: { width: 1200, height: 800 },
  });
  try {
    const page = await context.newPage();
    await page.addInitScript(installProbe, PROBE_OPTIONS);
    // The picture has no size of its own: its box is its file's, once it has loaded.
    await page.route('**/*', (route) => {
      if (route.request().url().endsWith('/late.svg'))
        setTimeout(
          () => route.fulfill({ contentType: 'image/svg+xml', body: LATE_SVG }),
          LATE_MS,
        );
      else
        route.fulfill({
          contentType: 'text/html',
          body: STYLE + CARD('<img alt="" src="http://probe.test/late.svg">'),
        });
    });
    await page.goto('http://probe.test/', { waitUntil: 'domcontentloaded' });
    assert.equal(await waitForImages(page), true);
    const { views } = await page.evaluate(inspectComposition, {
      ...COMPOSITION_OPTIONS,
      scope: null,
      emptyZones: false,
      viewsAlike: true,
      firstScreenShapes: false,
    });
    assert.deepEqual(pictures(views), [true]);
  } finally {
    await context.close();
  }
});

it('the wait for the images gives up at its bound, and says so', async () => {
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    // An image that never answers is still loading at the bound.
    await page.route('**/*', (route) => {
      if (route.request().url().endsWith('/stuck.svg')) return;
      route.fulfill({
        contentType: 'text/html',
        body: '<img alt="" src="http://probe.test/stuck.svg">',
      });
    });
    await page.goto('http://probe.test/', { waitUntil: 'domcontentloaded' });
    assert.equal(await waitForImages(page, 200), false);
  } finally {
    await context.close();
  }
});

// The first screen of a page is judged by its largest view or picture. The page of these tests is 1200 by 800 CSS pixels, so
// its first screen is all of it.
const FIRST_SCREEN = { width: 1200, height: 800 };
const firstScreenViewOf = (body: string) =>
  compositionOf(body, { emptyZones: false, firstScreenShapes: true }).then(
    ({ shapes }) => firstScreenViewFinding(shapes, FIRST_SCREEN),
  );

it('a small card alone is the largest view of the first screen, and takes less than 15% of it', async () => {
  const finding = await firstScreenViewOf(CARD());
  assert.match(
    finding?.message ?? '',
    /^first screen: the largest view or picture \(div\.view, section 1\) takes \d+% of it, under 15%$/,
  );
});

it('a picture of 600 by 500 pixels is the largest of the first screen, and takes more than 15% of it', async () => {
  assert.equal(
    await firstScreenViewOf(IMAGE(600, 500, 'a photograph of a valley')),
    null,
  );
});

it('a url() background image that covers two thirds of the first screen is a picture of it', async () => {
  assert.equal(await firstScreenViewOf(URL_SWATCH(800)), null);
});

it('a gradient band is neither a view nor a picture: the small card under it is the largest view of the first screen', async () => {
  const finding = await firstScreenViewOf(
    '<div style="height:400px;background:linear-gradient(#99f,#f99)"></div>' +
      CARD(),
  );
  assert.match(
    finding?.message ?? '',
    /^first screen: the largest view or picture \(div\.view(, section \d+)?\) takes \d+% of it, under 15%$/,
  );
});

it('a card inside a large framed panel is part of the panel, which is the largest view of the first screen', async () => {
  assert.equal(
    await firstScreenViewOf(
      '<div style="width:1000px;height:600px;border:1px solid #888;border-radius:16px">' +
        CARD() +
        '</div>',
    ),
    null,
  );
});

// The line of the small card that these tests place under a decoration: the first section's view, a card of 260 pixels.
const SMALL_CARD_LINE =
  /^first screen: the largest view or picture \(div\.view, section 1\) takes \d+% of it, under 15%$/;
// A band of decoration across the first screen: an svg of the page's width and 500 pixels high, at its top.
const BAND_SVG = (attributes: string) =>
  '<svg' +
  attributes +
  ' width="1200" height="500" style="position:absolute;left:0;top:0"><rect width="1200" height="500" fill="#dde"/></svg>';

it('an aria-hidden band is decorative: it is no picture of the first screen, and the small card under it is the largest view', async () => {
  const finding = await firstScreenViewOf(
    '<div aria-hidden="true">' + BAND_SVG('') + '</div>' + CARD(),
  );
  assert.match(finding?.message ?? '', SMALL_CARD_LINE);
});

it('a picture with a text alternative is no decoration: a large one is the largest picture of the first screen, and no card is named', async () => {
  assert.equal(
    await firstScreenViewOf(
      IMAGE(600, 500, 'a photograph of a valley') + CARD(),
    ),
    null,
  );
});

it('an img with an empty alt is decorative: it is no candidate, and the small card under it is the largest view', async () => {
  const finding = await firstScreenViewOf(IMAGE(600, 500) + CARD());
  assert.match(finding?.message ?? '', SMALL_CARD_LINE);
});

it('a picture with a presentation or a none role is decorative too', async () => {
  for (const role of ['presentation', 'none']) {
    const finding = await firstScreenViewOf(
      BAND_SVG(' role="' + role + '"') + CARD(),
    );
    assert.match(finding?.message ?? '', SMALL_CARD_LINE);
  }
});

it('a view is read whatever its ARIA: a card hidden from assistive technology is still the largest view', async () => {
  const finding = await firstScreenViewOf(
    '<section><div class="view" aria-hidden="true" style="width:260px">' +
      CARD_LABELS +
      '</div></section>',
  );
  assert.match(finding?.message ?? '', SMALL_CARD_LINE);
});

it('nothing that begins below the first screen is in it', async () => {
  assert.equal(
    await firstScreenViewOf('<div style="height:900px"></div>' + CARD()),
    null,
  );
});

// A box of 300 by 100 CSS pixels, with a url() background drawn on its ::before or ::after over it: the picture is measured on
// the box, and is the largest of the first screen, with 3% of it.
const PSEUDO_HERO = (pseudo: string, declarations: string) =>
  '<section><div class="hero" style="position:relative;width:300px;height:100px"></div></section>' +
  `<style>.hero${pseudo} { ${declarations} }</style>`;
const DRAWN = `content: ''; position: absolute; inset: 0; background: url('${GIF}')`;

it('a url() background on the ::before or the ::after of a small element is its picture, measured on the element', async () => {
  for (const pseudo of ['::before', '::after']) {
    const finding = await firstScreenViewOf(PSEUDO_HERO(pseudo, DRAWN));
    assert.match(
      finding?.message ?? '',
      /^first screen: the largest view or picture \(div\.hero, section 1\) takes 3% of it, under 15%$/,
    );
  }
});

it('a url() background on a ::before that generates no box is no picture of the first screen', async () => {
  assert.equal(
    await firstScreenViewOf(
      PSEUDO_HERO(
        '::before',
        `position: absolute; inset: 0; background: url('${GIF}')`,
      ),
    ),
    null,
  );
});

// The overlays over the first screen: a dialog, an element that assistive technology takes for a modal one, a fixed element
// with a url() background, and a picture inside a fixed element. None of them is what the page shows.
const OVERLAYS = [
  `<dialog open style="width:1000px;height:600px"><img alt="a photograph of a valley" src="${GIF}" style="display:block;width:1000px;height:600px"></dialog>`,
  `<div aria-modal="true" style="position:absolute;left:0;top:0;width:1000px;height:600px"><img alt="a photograph of a valley" src="${GIF}" style="display:block;width:1000px;height:600px"></div>`,
  `<div style="position:fixed;inset:0;background:url('${GIF}')"></div>`,
  `<div style="position:fixed;left:0;top:0;width:1000px;height:600px"><img alt="a photograph of a valley" src="${GIF}" style="display:block;width:1000px;height:600px"></div>`,
];

it('a dialog, an aria-modal element and a position: fixed overlay are no candidates of the first screen: the card under them is its largest view', async () => {
  for (const overlay of OVERLAYS) {
    const finding = await firstScreenViewOf(overlay + CARD());
    assert.match(finding?.message ?? '', SMALL_CARD_LINE);
  }
});

it('an object or an embed is a picture of the first screen, as an img is', async () => {
  const pictures = {
    object: `<object data="${GIF}" type="image/gif" style="display:block;width:300px;height:200px"></object>`,
    embed: `<embed src="${GIF}" type="image/gif" style="display:block;width:300px;height:200px">`,
  };
  for (const [tag, html] of Object.entries(pictures)) {
    const finding = await firstScreenViewOf(
      '<section>' + html + '</section>' + CARD(),
    );
    assert.match(
      finding?.message ?? '',
      new RegExp(
        `^first screen: the largest view or picture \\(${tag}, section 1\\) takes \\d+% of it, under 15%$`,
      ),
    );
  }
});
