// The outline of a reference page: the rule (selectTopBlocks, blocksToCrop) on plain data, then the reading of a page in the
// browser (readOutline). Ported from the lab's reference-outline.test.mjs.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Browser } from 'playwright-core';
import { launchBrowser } from '../test-support/browser';
import {
  blocksToCrop,
  MAX_CLASS_LENGTH,
  MAX_HEADING_LENGTH,
  MIN_BLOCK_HEIGHT,
  readOutline,
  selectTopBlocks,
  type OutlineNode,
} from './outline';

// A node of the plain data read from a page: visible, with the fields the rule reads.
const element = (overrides: Partial<OutlineNode> = {}): OutlineNode => ({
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

const headerNode = (overrides: Partial<OutlineNode> = {}): OutlineNode =>
  element({
    tag: 'header',
    id: 'site',
    height: 64,
    hasNav: true,
    isHeader: true,
    ...overrides,
  });

const idsOf = (
  outline: readonly { index: number; header: boolean; id: string }[],
) => outline.map((entry) => [entry.index, entry.header, entry.id]);

describe('selectTopBlocks', () => {
  it('puts the header first, then the top blocks of the container in order', () => {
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
      regions: main.children,
      header: headerNode({ top: 0 }),
      documentHeight: 1164,
    });
    expect(idsOf(outline)).toEqual([
      [0, true, 'site'],
      [1, false, 'hero'],
      [2, false, 'features'],
    ]);
    expect(outline[2]).toEqual({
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

  it('takes a block marked as the header for the header when the page has no header element', () => {
    const body = element({
      tag: 'body',
      children: [
        headerNode({ height: 64 }),
        element({ id: 'main', height: 800 }),
      ],
    });
    const outline = selectTopBlocks({
      regions: body.children,
      header: null,
      documentHeight: 864,
    });
    expect(idsOf(outline)).toEqual([
      [0, true, 'site'],
      [1, false, 'main'],
    ]);
  });

  it('takes the first block holding a navigation for the header when there is none marked', () => {
    const main = element({
      tag: 'main',
      children: [
        element({ id: 'bar', height: 70, hasNav: true }),
        element({ id: 'hero', height: 500 }),
      ],
    });
    const outline = selectTopBlocks({
      regions: main.children,
      header: null,
      documentHeight: 570,
    });
    expect(idsOf(outline)).toEqual([
      [0, true, 'bar'],
      [1, false, 'hero'],
    ]);
  });

  it('starts at the first block when there is no header and no navigation', () => {
    const main = element({
      tag: 'main',
      children: [
        element({ id: 'a', height: 300 }),
        element({ id: 'b', height: 300 }),
      ],
    });
    const outline = selectTopBlocks({
      regions: main.children,
      header: null,
      documentHeight: 600,
    });
    expect(idsOf(outline)).toEqual([
      [0, false, 'a'],
      [1, false, 'b'],
    ]);
  });

  it('reads the blocks down into a lone child that spans the page', () => {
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
      regions: main.children,
      header: headerNode(),
      documentHeight: 1064,
    });
    expect(idsOf(outline)).toEqual([
      [0, true, 'site'],
      [1, false, 'a'],
      [2, false, 'b'],
    ]);
  });

  it('keeps a lone child that does not span the page as a block', () => {
    const main = element({
      tag: 'main',
      children: [element({ id: 'small', height: 300 })],
    });
    const outline = selectTopBlocks({
      regions: main.children,
      header: headerNode(),
      documentHeight: 1064,
    });
    expect(idsOf(outline)).toEqual([
      [0, true, 'site'],
      [1, false, 'small'],
    ]);
  });

  it(`skips the blocks under ${MIN_BLOCK_HEIGHT} px and keeps one of exactly that height`, () => {
    const main = element({
      tag: 'main',
      children: [
        element({ id: 'tiny', height: 20 }),
        element({ id: 'exact', height: MIN_BLOCK_HEIGHT }),
        element({ id: 'short', height: MIN_BLOCK_HEIGHT - 1 }),
      ],
    });
    const outline = selectTopBlocks({
      regions: main.children,
      header: null,
      documentHeight: 99,
    });
    expect(idsOf(outline)).toEqual([[0, false, 'exact']]);
  });

  it('cuts the class and the heading at their maximum lengths', () => {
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
      regions: main.children,
      header: null,
      documentHeight: 400,
    });
    expect(entry.class).toBe('c'.repeat(MAX_CLASS_LENGTH));
    expect(entry.heading).toBe('h'.repeat(MAX_HEADING_LENGTH));
  });

  it('never takes a footer for the header, though the footer holds a navigation', () => {
    const outline = selectTopBlocks({
      regions: [
        element({ id: 'hero', height: 500 }),
        element({ tag: 'footer', id: 'foot', height: 120, hasNav: true }),
      ],
      header: null,
      documentHeight: 620,
    });
    expect(idsOf(outline)).toEqual([
      [0, false, 'hero'],
      [1, false, 'foot'],
    ]);
  });
});

describe('selectTopBlocks past the wrappers', () => {
  it('reads the sections down through nested wrappers, and keeps a block beside them in order', () => {
    const main = element({
      tag: 'main',
      children: [
        element({
          id: 'outer',
          height: 1900,
          children: [
            element({
              id: 'inner',
              height: 1850,
              children: [
                element({ id: 'hero', height: 600 }),
                element({ id: 'features', height: 600 }),
                element({ id: 'pricing', height: 600 }),
              ],
            }),
          ],
        }),
        element({ id: 'footer', height: 100 }),
      ],
    });
    const outline = selectTopBlocks({
      regions: main.children,
      header: null,
      documentHeight: 2000,
    });
    expect(idsOf(outline)).toEqual([
      [0, false, 'hero'],
      [1, false, 'features'],
      [2, false, 'pricing'],
      [3, false, 'footer'],
    ]);
  });

  it('keeps a wrapper as a block when none of its children is tall', () => {
    const main = element({
      tag: 'main',
      children: [
        element({
          id: 'empty',
          height: 1000,
          children: [
            element({ id: 'dot', height: 10 }),
            element({ id: 'bar', height: 20 }),
          ],
        }),
      ],
    });
    const outline = selectTopBlocks({
      regions: main.children,
      header: null,
      documentHeight: 1000,
    });
    expect(idsOf(outline)).toEqual([[0, false, 'empty']]);
  });
});

describe('blocksToCrop', () => {
  const main = element({
    tag: 'main',
    children: [
      element({ id: 'a', height: 200 }),
      element({ id: 'b', height: 200 }),
      element({ id: 'c', height: 200 }),
    ],
  });
  const outline = selectTopBlocks({
    regions: main.children,
    header: headerNode(),
    documentHeight: 664,
  });

  it('keeps the header and the first blocks after it', () => {
    expect(blocksToCrop(outline, 1).map((entry) => entry.index)).toEqual([
      0, 1,
    ]);
    expect(blocksToCrop(outline, 0).map((entry) => entry.index)).toEqual([0]);
  });

  it('keeps every block for an infinite count', () => {
    expect(
      blocksToCrop(outline, Number.POSITIVE_INFINITY).map(
        (entry) => entry.index,
      ),
    ).toEqual([0, 1, 2, 3]);
  });

  it('takes the first blocks without a header', () => {
    const bare = selectTopBlocks({
      regions: [
        element({ id: 'a', height: 200 }),
        element({ id: 'b', height: 200 }),
      ],
      header: null,
      documentHeight: 400,
    });
    expect(blocksToCrop(bare, 1).map((entry) => entry.id)).toEqual(['a']);
  });
});

describe('readOutline', () => {
  let browser: Browser;
  beforeEach(async () => {
    browser = await launchBrowser();
  });
  afterEach(async () => {
    await browser.close();
  });

  it('reads the visible header and top blocks of a page in the browser', async () => {
    const page = await browser.newPage({
      viewport: { width: 1000, height: 800 },
    });
    try {
      await page.setContent(`<!doctype html><style>h1, h2, p { margin: 0 }</style>
<body style="margin:0">
  <header id="top" style="height:64px"><nav><a href="#">Home</a></nav></header>
  <main>
    <section id="hero" style="height:500px"><h1>Build <em>fast</em></h1><p>Intro text.</p></section>
    <section id="hidden" style="display:none;height:300px"><h2>Hidden</h2></section>
    <div id="tiny" style="height:20px"></div>
    <section id="features" style="height:600px"><h2>Features</h2></section>
  </main>
  <footer style="height:50px">Footer</footer>
</body>`);
      const outline = await readOutline(page);
      expect(
        outline.map((entry) => [
          entry.index,
          entry.header,
          entry.tag,
          entry.id,
        ]),
      ).toEqual([
        [0, true, 'header', 'top'],
        [1, false, 'section', 'hero'],
        [2, false, 'section', 'features'],
        [3, false, 'footer', ''],
      ]);
      expect(outline[1]).toMatchObject({
        heading: 'Build fast',
        height: 500,
        top: 64,
      });
      // The header (64 px), the hero (500 px) and the spacer (20 px, a block too short to be one) come before it.
      expect(outline[2]).toMatchObject({ heading: 'Features', top: 584 });
    } finally {
      await page.close();
    }
  });

  it('reads the sections of a page wrapped in nested divs, and leaves out a fixed dialog and an empty element', async () => {
    const page = await browser.newPage({
      viewport: { width: 1000, height: 800 },
    });
    try {
      await page.setContent(`<!doctype html><style>h2 { margin: 0 }</style>
<body style="margin:0">
  <header id="top" style="height:64px"><nav><a href="#">Home</a></nav></header>
  <div id="app"><div><div>
    <section id="hero" style="height:600px"><h2>Hero heading</h2></section>
    <section id="features" style="height:600px"><h2>Features heading</h2></section>
    <section id="pricing" style="height:600px"><h2>Pricing heading</h2></section>
  </div></div></div>
  <div id="empty" style="height:0"></div>
  <div id="cookies" role="dialog" style="position:fixed;left:0;right:0;bottom:0;height:200px">Cookies</div>
</body>`);
      const outline = await readOutline(page);
      expect(outline.map((entry) => [entry.header, entry.id])).toEqual([
        [true, 'top'],
        [false, 'hero'],
        [false, 'features'],
        [false, 'pricing'],
      ]);
      expect(outline[3]).toMatchObject({
        heading: 'Pricing heading',
        height: 600,
        top: 1264,
      });
    } finally {
      await page.close();
    }
  });

  it('outlines the sections outside main and the footer after the sections of main, in the page order', async () => {
    const page = await browser.newPage({
      viewport: { width: 1000, height: 800 },
    });
    try {
      await page.setContent(`<!doctype html><style>h2 { margin: 0 }</style>
<body style="margin:0">
  <header id="top" style="height:64px"><nav><a href="#">Home</a></nav></header>
  <main>
    <section id="hero" style="height:400px"><h2>Hero heading</h2></section>
    <section id="features" style="height:300px"><h2>Features heading</h2></section>
  </main>
  <section id="partners" style="height:200px"><h2>Partners heading</h2></section>
  <footer id="foot" style="height:120px">Footer text</footer>
</body>`);
      const outline = await readOutline(page);
      expect(
        outline.map((entry) => [entry.index, entry.header, entry.id]),
      ).toEqual([
        [0, true, 'top'],
        [1, false, 'hero'],
        [2, false, 'features'],
        [3, false, 'partners'],
        [4, false, 'foot'],
      ]);
      expect(outline[4]).toMatchObject({
        tag: 'footer',
        top: 964,
        height: 120,
      });
    } finally {
      await page.close();
    }
  });

  it('leaves out a fixed element and a short sticky bar, and keeps a tall sticky section', async () => {
    const page = await browser.newPage({
      viewport: { width: 1000, height: 800 },
    });
    try {
      await page.setContent(`<!doctype html><style>h2 { margin: 0 }</style>
<body style="margin:0">
  <header id="top" style="height:64px"><nav><a href="#">Home</a></nav></header>
  <main>
    <div id="bar" style="position:sticky;top:0;height:60px">Bar</div>
    <section id="pinned" style="position:sticky;top:0;height:600px"><h2>Pinned heading</h2></section>
    <section id="hero" style="height:300px"><h2>Hero heading</h2></section>
    <div id="toast" style="position:fixed;left:0;bottom:0;height:80px">Toast</div>
  </main>
</body>`);
      const outline = await readOutline(page);
      expect(outline.map((entry) => [entry.header, entry.id])).toEqual([
        [true, 'top'],
        [false, 'pinned'],
        [false, 'hero'],
      ]);
    } finally {
      await page.close();
    }
  });

  it('takes the header of the page, not a header inside a section of the main', async () => {
    const page = await browser.newPage({
      viewport: { width: 1000, height: 800 },
    });
    try {
      await page.setContent(`<!doctype html><style>h2 { margin: 0 }</style>
<body style="margin:0">
  <main>
    <section id="article" style="height:300px"><header id="nested" style="height:50px"><h2>Nested heading</h2></header></section>
    <section id="hero" style="height:500px"><h2>Hero heading</h2></section>
  </main>
  <header id="site" style="height:64px"><nav><a href="#">Home</a></nav></header>
</body>`);
      const outline = await readOutline(page);
      expect(
        outline.map((entry) => [
          entry.index,
          entry.header,
          entry.tag,
          entry.id,
        ]),
      ).toEqual([
        [0, true, 'header', 'site'],
        [1, false, 'section', 'article'],
        [2, false, 'section', 'hero'],
      ]);
    } finally {
      await page.close();
    }
  });
});
