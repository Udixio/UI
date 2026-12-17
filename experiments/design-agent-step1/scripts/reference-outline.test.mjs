// The outline of the top blocks: the pure rule (selectTopBlocks, blocksToCrop) on plain data, then the
// in-page reading (readOutline) of local pages in the browser the other captures use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from '../../design-agent-step0/scripts/capture.mjs';
import {
  blocksToCrop,
  readOutline,
  selectTopBlocks,
} from './reference-outline.mjs';

// A node of the plain data read from a page: visible, with the fields the rule reads.
const element = (overrides = {}) => ({
  tag: 'section',
  id: '',
  className: '',
  top: 0,
  height: 100,
  headingText: '',
  textLength: 0,
  hasNav: false,
  isHeader: false,
  children: [],
  ...overrides,
});
const headerNode = (overrides = {}) =>
  element({
    tag: 'header',
    id: 'site',
    height: 64,
    hasNav: true,
    isHeader: true,
    ...overrides,
  });
const idsOf = (outline) =>
  outline.map((entry) => [entry.index, entry.header, entry.id]);

test('the header comes first, then the top blocks of the container in order', () => {
  const main = element({
    tag: 'main',
    children: [
      element({ id: 'hero', top: 64, height: 500, headingText: 'Hero' }),
      element({
        id: 'features',
        top: 564,
        height: 600,
        headingText: 'Features',
        textLength: 120,
      }),
    ],
  });
  const outline = selectTopBlocks({
    container: main,
    header: headerNode({ top: 0 }),
    documentHeight: 1164,
  });
  assert.deepEqual(idsOf(outline), [
    [0, true, 'site'],
    [1, false, 'hero'],
    [2, false, 'features'],
  ]);
  assert.deepEqual(outline[2], {
    index: 2,
    header: false,
    tag: 'section',
    id: 'features',
    class: '',
    top: 564,
    height: 600,
    heading: 'Features',
    textLength: 120,
  });
});

test('without a header element, a header found among the body blocks is block 0', () => {
  const body = element({
    tag: 'body',
    children: [
      headerNode({ height: 64 }),
      element({ id: 'main', height: 800 }),
    ],
  });
  const outline = selectTopBlocks({
    container: body,
    header: null,
    documentHeight: 864,
  });
  assert.deepEqual(idsOf(outline), [
    [0, true, 'site'],
    [1, false, 'main'],
  ]);
});

test('with no header at all, the first block holding the navigation is block 0', () => {
  const main = element({
    tag: 'main',
    children: [
      element({ id: 'bar', height: 70, hasNav: true }),
      element({ id: 'hero', height: 500 }),
    ],
  });
  const outline = selectTopBlocks({
    container: main,
    header: null,
    documentHeight: 570,
  });
  assert.deepEqual(idsOf(outline), [
    [0, true, 'bar'],
    [1, false, 'hero'],
  ]);
});

test('with no header and no navigation, the outline starts at the first block', () => {
  const main = element({
    tag: 'main',
    children: [
      element({ id: 'a', height: 300 }),
      element({ id: 'b', height: 300 }),
    ],
  });
  const outline = selectTopBlocks({
    container: main,
    header: null,
    documentHeight: 600,
  });
  assert.deepEqual(idsOf(outline), [
    [0, false, 'a'],
    [1, false, 'b'],
  ]);
});

test('a lone child that spans the page is a wrapper: its children are the blocks', () => {
  const wrapper = element({
    id: 'wrap',
    height: 1000,
    children: [
      element({ id: 'a', height: 400 }),
      element({ id: 'b', height: 600 }),
    ],
  });
  const main = element({ tag: 'main', children: [wrapper] });
  const outline = selectTopBlocks({
    container: main,
    header: headerNode(),
    documentHeight: 1064,
  });
  assert.deepEqual(idsOf(outline), [
    [0, true, 'site'],
    [1, false, 'a'],
    [2, false, 'b'],
  ]);
});

test('a lone child that does not span the page is a block', () => {
  const main = element({
    tag: 'main',
    children: [element({ id: 'small', height: 300 })],
  });
  const outline = selectTopBlocks({
    container: main,
    header: headerNode(),
    documentHeight: 1064,
  });
  assert.deepEqual(idsOf(outline), [
    [0, true, 'site'],
    [1, false, 'small'],
  ]);
});

test('blocks under 40 px are skipped, a block of exactly 40 px is kept', () => {
  const main = element({
    tag: 'main',
    children: [
      element({ id: 'tiny', height: 20 }),
      element({ id: 'exact', height: 40 }),
      element({ id: 'short', height: 39 }),
    ],
  });
  const outline = selectTopBlocks({
    container: main,
    header: null,
    documentHeight: 99,
  });
  assert.deepEqual(idsOf(outline), [[0, false, 'exact']]);
});

test('the class and the heading are cut at 80 characters', () => {
  const main = element({
    tag: 'main',
    children: [
      element({
        className: 'c'.repeat(120),
        headingText: 'h'.repeat(100),
        height: 200,
      }),
      element({ height: 200 }),
    ],
  });
  const [entry] = selectTopBlocks({
    container: main,
    header: null,
    documentHeight: 400,
  });
  assert.equal(entry.class, 'c'.repeat(80));
  assert.equal(entry.heading, 'h'.repeat(80));
});

test('blocksToCrop keeps the header and the first n blocks', () => {
  const main = element({
    tag: 'main',
    children: [
      element({ id: 'a', height: 200 }),
      element({ id: 'b', height: 200 }),
      element({ id: 'c', height: 200 }),
    ],
  });
  const outline = selectTopBlocks({
    container: main,
    header: headerNode(),
    documentHeight: 664,
  });
  assert.deepEqual(
    blocksToCrop(outline, 1).map((entry) => entry.index),
    [0, 1],
  );
  assert.deepEqual(
    blocksToCrop(outline, 0).map((entry) => entry.index),
    [0],
  );
  assert.deepEqual(
    blocksToCrop(outline, 9).map((entry) => entry.index),
    [0, 1, 2, 3],
  );
});

test('without a header, blocksToCrop takes the first n blocks', () => {
  const main = element({
    tag: 'main',
    children: [
      element({ id: 'a', height: 200 }),
      element({ id: 'b', height: 200 }),
    ],
  });
  const outline = selectTopBlocks({
    container: main,
    header: null,
    documentHeight: 400,
  });
  assert.deepEqual(
    blocksToCrop(outline, 1).map((entry) => entry.id),
    ['a'],
  );
});

async function withPage(html, run) {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.setContent(html);
    return await run(page);
  } finally {
    await browser.close();
  }
}

test('readOutline reads the visible top blocks of a page in the browser', async () => {
  const html = `<!doctype html><style>h1, h2, p { margin: 0 }</style><body style="margin:0">
    <header style="height:64px"><nav><a href="#">Home</a></nav></header>
    <main>
      <section id="hero" style="height:500px"><h1>Build <em>fast</em></h1><p>Intro text here.</p></section>
      <section id="hidden" style="display:none;height:300px"><h2>Hidden</h2></section>
      <div id="tiny" style="height:20px"></div>
      <section id="features" class="${'c'.repeat(100)}" style="height:600px"><h2>Features</h2></section>
    </main>
    <footer style="height:50px">Footer</footer>`;
  const outline = await withPage(html, (page) => readOutline(page));
  assert.deepEqual(
    outline.map((entry) => [entry.index, entry.header, entry.tag, entry.id]),
    [
      [0, true, 'header', ''],
      [1, false, 'section', 'hero'],
      [2, false, 'section', 'features'],
    ],
  );
  const hero = outline[1];
  assert.equal(hero.top, 64);
  assert.equal(hero.height, 500);
  assert.equal(hero.heading, 'Build fast');
  assert.equal(hero.textLength, 'Build fast Intro text here.'.length);
  // The 20 px spacer between hero and features is in the page, not a block: 64 + 500 + 20.
  assert.equal(outline[2].top, 584);
  assert.equal(outline[2].class, 'c'.repeat(80));
});

test('a chain of lone spanning wrappers of any depth is descended to its blocks', () => {
  let node = element({
    id: 'leaf',
    height: 1200,
    children: [
      element({ id: 'a', height: 400 }),
      element({ id: 'b', height: 400 }),
      element({ id: 'c', height: 400 }),
    ],
  });
  for (let depth = 0; depth < 6; depth++)
    node = element({ tag: 'div', height: 1200, children: [node] });
  const outline = selectTopBlocks({
    container: element({ tag: 'main', children: [node] }),
    header: headerNode(),
    documentHeight: 1264,
  });
  assert.deepEqual(idsOf(outline), [
    [0, true, 'site'],
    [1, false, 'a'],
    [2, false, 'b'],
    [3, false, 'c'],
  ]);
});

test('readOutline finds the blocks under four nested wrappers, with a main and without one', async () => {
  const wrappers = (inner) =>
    '<div class="w">'.repeat(4) + inner + '</div>'.repeat(4);
  const sections =
    '<section id="a" style="height:400px"><h2>A</h2></section>' +
    '<section id="b" style="height:400px"><h2>B</h2></section>' +
    '<section id="c" style="height:400px"><h2>C</h2></section>';
  const header =
    '<header style="height:64px"><nav><a href="#">Home</a></nav></header>';
  const style =
    '<!doctype html><style>h1, h2, p { margin: 0 }</style><body style="margin:0">';
  const withMain = await withPage(
    style + header + '<main>' + wrappers(sections) + '</main>',
    (page) => readOutline(page),
  );
  assert.deepEqual(
    withMain.map((entry) => [entry.index, entry.header, entry.id]),
    [
      [0, true, ''],
      [1, false, 'a'],
      [2, false, 'b'],
      [3, false, 'c'],
    ],
  );
  const withoutMain = await withPage(style + wrappers(sections), (page) =>
    readOutline(page),
  );
  assert.deepEqual(
    withoutMain.map((entry) => [entry.index, entry.header, entry.id]),
    [
      [0, false, 'a'],
      [1, false, 'b'],
      [2, false, 'c'],
    ],
  );
});
