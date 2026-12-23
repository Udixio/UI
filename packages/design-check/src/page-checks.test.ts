// The page checks of look, on small pages set directly in a browser (no dev server).
import { afterAll, beforeAll, it } from 'vitest';
import assert from 'node:assert/strict';
import type { Browser } from 'playwright-core';
import { launchBrowser } from './test-support/browser';
import { createFinding, formatFinding, type Finding } from './finding';
import {
  mergeFindings,
  runPageChecks,
  sectionFileName,
  type PageChecksOptions,
} from './page-checks';

let browser: Browser;
beforeAll(async () => {
  browser = await launchBrowser();
});
afterAll(async () => {
  await browser.close();
});

// The checks of a page made of html, in a viewport of the given width.
async function checksOf(
  html: string,
  width = 800,
  options: PageChecksOptions = {},
) {
  const page = await browser.newPage({ viewport: { width, height: 600 } });
  try {
    await page.setContent(
      '<!doctype html><html><body style="margin:0;font:16px/24px sans-serif">' +
        html +
        '</body></html>',
    );
    return await runPageChecks(page, options);
  } finally {
    await page.close();
  }
}

const kinds = (findings: readonly Finding[]) =>
  findings.map((finding) => finding.kind);

it('a page with enough contrast, no overflow and a one-line header has no finding', async () => {
  const { failures, warnings } = await checksOf(
    '<header style="padding:16px"><a href="#">Home</a> <a href="#">Pricing</a></header>' +
      '<main style="padding:16px;color:#111;background:#fff"><p>Readable text</p></main>',
  );
  assert.deepEqual(failures, []);
  assert.deepEqual(warnings, []);
});

it('text under 4.5:1 is a failure, with its colours and its ratio', async () => {
  const { failures } = await checksOf(
    '<p id="weak" style="color:#999;background:#fff;margin:16px">Pale grey text</p>',
  );
  assert.deepEqual(kinds(failures), ['contrast']);
  assert.match(
    failures[0].message,
    /2\.85:1 \(needs 4\.5\) #999999 on #ffffff, "Pale grey text" in p#weak/,
  );
});

it('large text needs 3:1 and passes at 3.5:1, small text of the same colours fails', async () => {
  const large = await checksOf(
    '<p style="color:#8a8a8a;background:#fff;font-size:24px">Big enough</p>',
  );
  assert.deepEqual(large.failures, []);
  const small = await checksOf(
    '<p style="color:#8a8a8a;background:#fff;font-size:16px">Small</p>',
  );
  assert.deepEqual(kinds(small.failures), ['contrast']);
});

it('the background is the first opaque one above, and a translucent one is composited', async () => {
  const dark = await checksOf(
    '<div style="background:#000"><div><p style="color:#fff;margin:8px">On black</p></div></div>',
  );
  assert.deepEqual(dark.failures, []);
  const translucent = await checksOf(
    '<div style="background:#fff"><div style="background:rgba(0,0,0,.1)"><p style="color:#aaa;margin:8px">Grey on pale grey</p></div></div>',
  );
  assert.deepEqual(kinds(translucent.failures), ['contrast']);
});

it('modern colour syntaxes are read', async () => {
  const { failures } = await checksOf(
    '<p style="color:oklch(0.9 0 0);background:oklch(1 0 0);margin:16px">Pale oklch</p>',
  );
  assert.deepEqual(kinds(failures), ['contrast']);
});

const SHEET =
  '<div style="position:relative"><div style="position:absolute;inset:0;pointer-events:none;background:linear-gradient(90deg,#f00,#00f)"></div>';

it('a heading over a gradient is measured on the pixels and passes when the worst of them is readable enough', async () => {
  const { failures, warnings } = await checksOf(
    SHEET +
      '<h2 id="over" style="position:relative;color:#fff;margin:0;padding:16px">Over the sheet</h2></div>',
  );
  assert.deepEqual(failures, []);
  assert.deepEqual(warnings, []);
});

it('a heading whose colour is lost in the gradient fails with the pixel it is worst on', async () => {
  const { failures } = await checksOf(
    '<div style="background:linear-gradient(180deg,#000,#fff);padding:60px 0">' +
      '<h2 id="lost" style="color:#808080;margin:0;font-size:32px;text-align:center">Lost in the grey</h2></div>',
  );
  assert.deepEqual(kinds(failures), ['pixel-contrast']);
  assert.match(
    failures[0].message,
    /^page: 1\.\d+:1 \(needs 3\) #808080 against the worst 10% of the pixels behind it \(#[0-9a-f]{6}\), "Lost in the grey" in h2#lost/,
  );
});

it('a paragraph of 16px over a gradient needs 4.5:1, a small one is not measured', async () => {
  const gradient = 'background:linear-gradient(90deg,#fff,#ddd);padding:16px;';
  const medium = await checksOf(
    '<div style="' +
      gradient +
      '"><p style="margin:0;color:#bbb;font-size:16px">Pale on pale</p></div>',
  );
  assert.deepEqual(kinds(medium.failures), ['pixel-contrast']);
  assert.match(medium.failures[0].message, /\(needs 4\.5\)/);
  const small = await checksOf(
    '<div style="' +
      gradient +
      '"><p style="margin:0;color:#bbb;font-size:13px">Small print</p></div>',
  );
  assert.deepEqual(small.failures, []);
});

it('a background that is not a flat colour is measured whatever draws it, an SVG shape included', async () => {
  const svg = await checksOf(
    '<div style="position:relative;height:80px"><svg width="400" height="80" style="position:absolute;inset:0"><rect width="400" height="80" fill="#cccccc"/></svg>' +
      '<h2 style="position:relative;margin:0;color:#d0d0d0;font-size:32px">Over a shape</h2></div>',
  );
  assert.deepEqual(kinds(svg.failures), ['pixel-contrast']);
});

it('a heading that is over a gradient on only the end of its line is measured too', async () => {
  const { failures } = await checksOf(
    '<div style="position:relative;height:120px">' +
      '<div style="position:absolute;right:0;top:0;width:300px;height:120px;pointer-events:none;background:linear-gradient(90deg,#fff,#5a50ff 30%)"></div>' +
      '<h2 style="position:relative;margin:0;color:#3a30a0;font-size:28px;white-space:nowrap">Heading across the gradient</h2></div>',
    500,
  );
  assert.deepEqual(kinds(failures), ['pixel-contrast']);
  assert.match(failures[0].message, /"Heading across the gradient"/);
});

it('the measure leaves the text as it was', async () => {
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  try {
    await page.setContent(
      '<body style="margin:0"><div style="background:linear-gradient(90deg,#fff,#ddd)"><h2 id="h" style="color:rgb(1, 2, 3)">Back again</h2></div></body>',
    );
    await runPageChecks(page);
    assert.equal(
      await page.evaluate(() => {
        const element = document.getElementById('h');
        return element ? getComputedStyle(element).color : null;
      }),
      'rgb(1, 2, 3)',
    );
    assert.equal(
      await page.evaluate(
        () => document.querySelectorAll('[data-pixel-hide]').length,
      ),
      0,
    );
  } finally {
    await page.close();
  }
});

it('with a scope only the texts inside it are measured', async () => {
  const html =
    '<div style="background:linear-gradient(180deg,#000,#fff);padding:60px 0">' +
    '<h2 style="color:#808080;margin:0;font-size:32px">Outside</h2></div>' +
    '<section id="panel" style="background:linear-gradient(90deg,#fff,#eee)"><h2 style="margin:0;color:#111">Inside</h2></section>';
  assert.deepEqual(
    (await checksOf(html, 800, { scope: '#panel' })).failures,
    [],
  );
  assert.deepEqual(kinds((await checksOf(html)).failures), ['pixel-contrast']);
});

it('an opaque layer above the gradient hides it from the text', async () => {
  const { failures, warnings } = await checksOf(
    '<div style="background:linear-gradient(90deg,#f00,#00f)"><p style="background:#fff;color:#111;margin:8px">On a card</p></div>',
  );
  assert.deepEqual(failures, []);
  assert.deepEqual(warnings, []);
});

it('a page wider than the viewport is an overflow failure naming the culprit', async () => {
  const { failures } = await checksOf(
    '<div id="wide" style="width:1200px;height:20px;background:#ccc"></div>',
    600,
  );
  assert.deepEqual(kinds(failures), ['overflow']);
  assert.match(
    failures[0].message,
    /1200px wide in a 600px viewport \(div#wide by 600px\)/,
  );
});

it('overflow clipped by an ancestor is not a failure', async () => {
  const { failures } = await checksOf(
    '<div style="overflow:hidden"><div style="width:1200px;height:20px;background:#ccc"></div></div>',
    600,
  );
  assert.deepEqual(failures, []);
});

it('a header whose links wrap their text is a failure', async () => {
  const { failures } = await checksOf(
    '<header style="display:flex;gap:8px;padding:16px"><a href="#" style="width:60px">Places de marche</a><a href="#" style="width:60px">Se connecter</a></header>',
  );
  assert.deepEqual(kinds(failures), ['header-wraps']);
  assert.match(
    failures[0].message,
    /text wraps in "Places de marche", "Se connecter"/,
  );
});

it('a link with absolutely positioned decoration and one line of text does not wrap', async () => {
  const { failures } = await checksOf(
    '<header style="padding:16px"><a href="#" style="position:relative;display:inline-flex;padding:8px 16px">' +
      '<span style="position:absolute;left:0;top:40px;width:10px;height:10px"></span>' +
      '<span style="position:absolute;left:0;top:-20px;width:10px;height:10px"></span>' +
      '<span>Ouvrir un compte</span></a></header>',
  );
  assert.deepEqual(failures, []);
});

it('a header whose items wrap onto two rows is a failure', async () => {
  const { failures } = await checksOf(
    '<header style="display:flex;flex-wrap:wrap;gap:8px;padding:16px"><a href="#" style="width:300px">One</a><a href="#" style="width:300px">Two</a><a href="#" style="width:300px">Three</a></header>',
  );
  assert.deepEqual(kinds(failures), ['header-wraps']);
  assert.match(failures[0].message, /on 2 rows/);
});

const CARD = (colour: string, extra = '') =>
  '<div style="background:' +
  colour +
  ';border-radius:12px;width:120px;height:80px;' +
  extra +
  '">Card</div>';
const SURFACE = (colour: string, inner: string) =>
  '<main style="padding:16px;background:' +
  colour +
  ';color:#eee">' +
  inner +
  '</main>';

it('in the dark scheme a pure black card on a lighter surface is a warning naming its surface', async () => {
  const { failures, warnings } = await checksOf(
    SURFACE('#30343a', CARD('#000') + CARD('rgb(0,0,0)')),
    800,
    { dark: true },
  );
  assert.deepEqual(failures, []);
  assert.deepEqual(kinds(warnings), ['pure-black-card']);
  assert.match(warnings[0].message, /\(#000000\) on #30343a/);
  assert.match(warnings[0].message, /\+1 like it/);
  assert.match(warnings[0].message, /surface-container/);
});

it('a black card on a near-black surface, a surface role, a small radius or a translucent black is not a pure-black card', async () => {
  const { warnings } = await checksOf(
    SURFACE('#050505', CARD('#000')) +
      SURFACE('#30343a', CARD('#2b2f35')) +
      SURFACE('#30343a', CARD('#000', 'border-radius:4px')) +
      SURFACE('#30343a', CARD('rgb(0 0 0 / 0.5)')) +
      SURFACE('#30343a', CARD('#000', 'width:12px;height:12px')) +
      SURFACE(
        '#30343a',
        CARD('#000', 'background-image:linear-gradient(#000,#111)'),
      ),
    800,
    { dark: true },
  );
  assert.deepEqual(warnings, []);
});

it('a pure-black card is not looked for outside the dark scheme', async () => {
  const { warnings } = await checksOf(SURFACE('#30343a', CARD('#000')));
  assert.deepEqual(warnings, []);
});

it('findings are merged across captures, naming the captures', () => {
  assert.deepEqual(
    mergeFindings([
      {
        label: 'a',
        finding: createFinding('FAIL', 'contrast', 'page', 'x'),
      },
      {
        label: 'b',
        finding: createFinding('FAIL', 'contrast', 'page', 'x'),
      },
      {
        label: 'b',
        finding: createFinding('FAIL', 'overflow', 'page', 'y'),
      },
    ]).map(formatFinding),
    ['FAIL contrast page: x (a, b)', 'FAIL overflow page: y (b)'],
  );
});

it('a section file is named by its number and its id, or its tag', () => {
  assert.equal(sectionFileName(1, { tag: 'header', id: '' }), '01-header.png');
  assert.equal(
    sectionFileName(12, { tag: 'section', id: 'Final Call' }),
    '12-final-call.png',
  );
});
