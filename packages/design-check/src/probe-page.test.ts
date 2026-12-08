// The in-page probe in a real browser, on small pages served by the browser itself (no dev server).
import { afterAll, beforeAll, expect, it } from 'vitest';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright-core';
import { launchBrowser } from './test-support/browser';
import { captureFilmstrip } from './filmstrip';
import { stripHtml } from './filmstrip-stitch';
import { TOP_LEVEL_SELECTOR } from './page-checks';
import {
  installProbe,
  type AnimationEntry,
  type ProbeOptions,
  type ProbeWindow,
} from './probe-page';
import { analyzeMotion } from './probe-motion';
import { inspectLayout, LAYOUT_OPTIONS } from './layout-checks';

const PROBE_OPTIONS: ProbeOptions = {
  intervalMs: 50,
  maxSampleMs: 12000,
  trackLimit: 60,
  sectionSelector: TOP_LEVEL_SELECTOR,
};
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47]);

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

const PAGE = `<!doctype html><style>
  body { margin: 0; font: 16px sans-serif }
  header { background: rgb(10, 20, 30); color: white; height: 60px }
  section { padding: 20px }
  #hero { background: oklch(0.9 0.05 200) }
  h1 { font-size: 48px; font-weight: 700; margin: 0 }
  h2 { font-size: 24px; font-weight: 500; margin: 0 }
  .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0) }
  .overlay { position: absolute; left: 0; top: 60px; width: 300px; height: 120px; background: rgba(0,0,0,.2) }
  .tiny { width: 10px; height: 10px; padding: 0 }
</style>
<header><a href="#a">Home</a></header>
<section id="hero"><h1>Big claim</h1><button id="covered" style="margin-top:20px;width:120px;height:40px">Covered</button></section>
<section><h2>Second</h2><p>Text with <a href="#x">an inline link</a>.</p>
  <button class="tiny" aria-label="Close"></button><a class="sr-only" href="#main">Skip</a></section>
<div class="overlay"></div>`;

it('sections list the top-level elements with box, background and headings', async () => {
  const sections = await withHtml(PAGE, (page) =>
    page.evaluate(() => (window as ProbeWindow).__probe!.sections(null)),
  );
  assert.deepEqual(
    sections.map((section) => section.index),
    [1, 2, 3],
  );
  assert.equal(sections[0].selector, 'header');
  assert.equal(sections[0].background.colour, '#0a141e');
  assert.equal(sections[1].selector, 'section#hero');
  assert.equal(sections[1].box.y, 60);
  assert.deepEqual(sections[1].headings, [
    { tag: 'h1', text: 'Big claim', fontSize: '48px', fontWeight: '700' },
  ]);
  // An oklch background is read through the canvas, not as a string.
  assert.match(sections[1].background.colour, /^#[0-9a-f]{6}$/);
  assert.equal(sections[2].headings[0].fontSize, '24px');
});

it('sections with a scope keep the one that holds it, by number or selector', async () => {
  await withHtml(PAGE, async (page) => {
    const byNumber = await page.evaluate(() =>
      (window as ProbeWindow).__probe!.sections(2),
    );
    assert.deepEqual(
      byNumber.map((section) => section.index),
      [2],
    );
    const bySelector = await page.evaluate(() =>
      (window as ProbeWindow).__probe!.sections('#covered'),
    );
    assert.deepEqual(
      bySelector.map((section) => section.index),
      [2],
    );
  });
});

it('controls report what covers a control and the ones that are too small', async () => {
  const found = await withHtml(PAGE, (page) =>
    page.evaluate(() => (window as ProbeWindow).__probe!.controls(null)),
  );
  assert.deepEqual(
    found.covered.map((entry) => [entry.label, entry.by, entry.section]),
    [['Covered', 'div.overlay', 2]],
  );
  const tiny = found.sizes.find((entry) => entry.label === 'Close');
  assert.deepEqual([tiny?.width, tiny?.height], [10, 10]);
  // The inline link has no size entry and the visually hidden skip link is not checked.
  assert.equal(
    found.sizes.some((entry) => entry.label === 'an inline link'),
    false,
  );
  assert.equal(
    found.sizes.some((entry) => entry.label === 'Skip'),
    false,
  );
  assert.ok(found.skipped >= 1);
});

// A page with a veil over the left part of a button: its centre is free, a point across the button is not.
const VEIL_PAGE = `<!doctype html><style>
  body { margin: 0; font: 16px sans-serif }
  section { position: relative; height: 200px }
  button { width: 200px; height: 60px }
  .veil { position: absolute; left: 0; top: 0; width: 60px; height: 200px; background: #000 }
  .through { pointer-events: none }
  .clip { overflow: clip; width: 70px }
</style>`;

it('a control with another element over part of it, its centre free, is partly covered by the element over most of its points', async () => {
  const found = await withHtml(
    VEIL_PAGE +
      '<section><button>Partly</button><div class="veil"></div></section>',
    (page) =>
      page.evaluate(() => (window as ProbeWindow).__probe!.controls(null)),
  );
  assert.deepEqual(found.covered, []);
  assert.deepEqual(
    found.partlyCovered.map((entry) => [entry.label, entry.by, entry.section]),
    [['Partly', 'div.veil', 1]],
  );
});

it('a control under an element that lets the pointer through, or cut off by an ancestor, is not covered', async () => {
  const found = await withHtml(
    VEIL_PAGE +
      '<section><button>Through</button><div class="veil through"></div></section>' +
      '<section><div class="clip"><button style="width:160px">Clipped</button></div></section>',
    (page) =>
      page.evaluate(() => (window as ProbeWindow).__probe!.controls(null)),
  );
  assert.deepEqual(found.covered, []);
  assert.deepEqual(found.partlyCovered, []);
});

it('controls in a scope are only those inside it', async () => {
  const found = await withHtml(PAGE, (page) =>
    page.evaluate(() => (window as ProbeWindow).__probe!.controls(3)),
  );
  assert.deepEqual(found.covered, []);
  assert.ok(found.sizes.every((entry) => entry.section === 3));
});

// A Udixio tab row on a phone: the row carries the affordance, its tab list scrolls, and the first of five wide tabs is selected.
const PHONE = { width: 390, height: 844 };
const TAB_NAMES = ['One', 'Two', 'Three', 'Four', 'Five'];
const tabsHtml = (width: number) =>
  TAB_NAMES.map(
    (name, index) =>
      `<button role="tab" aria-selected="${index === 0}" style="flex:none;width:${width}px;height:48px">${name}</button>`,
  ).join('');
const TAB_ROW_PAGE = `<!doctype html><style>body { margin: 0; font: 16px/24px sans-serif }</style>
<section><div data-overflow-end style="display:flex;width:100%">
<div role="tablist" style="display:flex;flex:1;min-width:0;overflow-x:auto">${tabsHtml(140)}</div></div></section>`;

// The same row without the affordance: a hidden row that controls() can only scroll, not bring into reach.
const HIDDEN_ROW_PAGE = `<!doctype html><style>body { margin: 0; font: 16px/24px sans-serif }</style>
<section><div role="tablist" style="display:flex;width:300px;overflow:hidden">${tabsHtml(90)}</div></section>`;

// What measure() does in turn: the controls, then the layout of the page as the controls left it.
const controlsThenLayout = (page: Page) =>
  page
    .evaluate(() => (window as ProbeWindow).__probe!.controls(null))
    .then(() =>
      page.evaluate(inspectLayout, { ...LAYOUT_OPTIONS, scope: null }),
    );

it('controls leave a Udixio tab row where it was: the selected first tab stays in view', async () => {
  const { layout, scrollLeft } = await withHtml(
    TAB_ROW_PAGE,
    async (page) => ({
      layout: await controlsThenLayout(page),
      scrollLeft: await page.evaluate(
        () => document.querySelector('[role="tablist"]')?.scrollLeft,
      ),
    }),
    PHONE,
  );
  assert.equal(scrollLeft, 0);
  assert.deepEqual(layout.innerScroll, []);
  assert.deepEqual(layout.offscreenTabs, []);
});

it('a tab that no scrolling can bring into view is still reported after controls', async () => {
  const layout = await withHtml(HIDDEN_ROW_PAGE, controlsThenLayout, PHONE);
  // Four is cut by the hidden row's right edge, where the user sees it; scrolling the row to Five does not move it.
  const four = layout.offscreenTabs.find((tab) => tab.text === 'Four');
  assert.equal(four?.outside, 'tablist');
  assert.equal(four?.side, 'right');
});

it('focus order names each stop and tells whether its focus shows', async () => {
  const html = `<!doctype html><style>a:focus-visible{outline:3px solid red} button{outline:none}</style>
    <a href="#a">First</a><button>Second</button>`;
  const stops = await withHtml(html, async (page) => {
    await page.evaluate(() =>
      (window as ProbeWindow).__probe!.freezeTransitions(true),
    );
    const result: { label: string | undefined; indicator: boolean }[] = [];
    for (let index = 0; index < 2; index++) {
      await page.keyboard.press('Tab');
      const info = await page.evaluate(() =>
        (window as ProbeWindow).__probe!.focusInfo(),
      );
      const indicator = await page.evaluate(() =>
        (window as ProbeWindow).__probe!.focusIndicatorShown(),
      );
      result.push({ label: info?.label, indicator });
    }
    return result;
  });
  assert.deepEqual(stops, [
    { label: 'First', indicator: true },
    { label: 'Second', indicator: false },
  ]);
});

// A table of rows under cards: one card over a row's text, one over a row's padding only, a card with its own
// text, and overlays that must not count.
const COVER_PAGE = `<!doctype html><style>
  body { margin: 0; font: 16px sans-serif }
  table { border-collapse: collapse; width: 700px; margin: 20px }
  tr { height: 60px }
  td { padding: 0 20px }
  .card { position: absolute; left: 20px; width: 300px; height: 60px; background: rgb(250, 250, 250) }
  /* Row n is 60px tall from y = 20 + 60 (n - 1). */
  #over-text { top: 20px; width: 200px }
  #over-padding { top: 80px; left: 600px; width: 100px }
  #glass { top: 140px; background: transparent; pointer-events: none }
  #glow { top: 200px; background: radial-gradient(red, transparent); pointer-events: none }
  #veil { top: 260px; background: rgb(0, 0, 0); pointer-events: none }
  #clip { position: absolute; top: 400px; width: 100px; height: 30px; overflow: hidden }
  #clip span { display: block; width: 200px; margin-left: 150px }
</style>
<table>
  <tr><td>First row</td></tr>
  <tr><td>Second row</td></tr>
  <tr><td>Third row</td></tr>
  <tr><td>Fourth row</td></tr>
  <tr><td>Fifth row</td></tr>
  <tr><td>Sixth row</td></tr>
</table>
<div class="card" id="over-text"><p style="margin:8px">Card's own words</p></div>
<div class="card" id="over-padding"></div>
<div class="card" id="glass"></div>
<div class="card" id="glow" aria-hidden="true"></div>
<div class="card" id="veil"></div>
<div id="clip"><span>Clipped away</span></div>
<p style="margin:20px;position:absolute;top:450px" aria-hidden="true">Hidden from readers</p>`;

it('coveredText reports text under a card, not text beside it, in it or under a see-through layer', async () => {
  const found = await withHtml(COVER_PAGE, (page) =>
    page.evaluate(() => (window as ProbeWindow).__probe!.coveredText(null)),
  );
  assert.deepEqual(
    found.covered.map((entry) => [entry.text, entry.by]),
    [
      ['First row', 'div#over-text.card'],
      ['Fifth row', 'div#veil.card'],
    ],
  );
  assert.equal(found.covered[0].section, 1);
  // The row whose padding only is under a card, the card's own text, a transparent layer that lets the pointer
  // through, a decorative glow, clipped text and aria-hidden text are all fine.
  assert.equal(found.checked, 8);
});

it('coveredText with a scope looks at the text inside it only', async () => {
  const found = await withHtml(COVER_PAGE, (page) =>
    page.evaluate(() => (window as ProbeWindow).__probe!.coveredText('#clip')),
  );
  assert.deepEqual(found.covered, []);
  assert.equal(found.checked, 1);
});

const MOTION_PAGE = `<!doctype html><style>
  body { margin: 0 }
  .box { position: absolute; width: 40px; height: 40px; background: #333 }
  @keyframes bounce { from { transform: translateX(0) } to { transform: translateX(300px) } }
  @keyframes fade { from { opacity: 0 } to { opacity: 1 } }
  #bounce { top: 0; animation: bounce 1000ms linear infinite alternate }
  #smooth { top: 100px; animation: bounce 1000ms ease-in-out infinite alternate }
  #fade { top: 200px; animation: fade 300ms ease-out both }
</style><div class="box" id="bounce"></div><div class="box" id="smooth"></div><div class="box" id="fade"></div>`;

it('the motion sampler lists the animations and finds the linear bounce, not the eased one', async () => {
  const motion = await withHtml(MOTION_PAGE, async (page) => {
    await page.waitForFunction(() => performance.now() >= 2600, null, {
      polling: 100,
    });
    return page.evaluate(() =>
      (window as ProbeWindow).__probe!.motionReport(null),
    );
  });
  const byTarget = Object.fromEntries(
    motion.animations.map((a): [string, AnimationEntry] => [a.selector, a]),
  );
  assert.equal(byTarget['div.box'], undefined);
  const bounce = motion.animations.find(
    (a) => a.duration === 1000 && a.easing === 'linear',
  );
  assert.equal(bounce?.iterations, 'infinite');
  assert.equal(bounce?.direction, 'alternate');
  assert.deepEqual(bounce?.keyframes, [
    'transform translateX(0px) -> translateX(300px)',
  ]);
  const fade = motion.animations.find((a) => a.properties.includes('opacity'));
  assert.equal(fade?.state, 'finished');
  assert.equal(fade?.fill, 'both');
  const findings = analyzeMotion(motion);
  const reversals = findings.filter(
    (finding) => finding.kind === 'abrupt-reversal',
  );
  // A finding's message is "where: detail": the place is what comes before the first ': '.
  assert.deepEqual(
    reversals.map((finding) => finding.message.split(': ')[0]),
    ['div#bounce.box (section 1)'],
  );
  assert.equal(
    findings.filter((finding) => finding.kind === 'fill-forwards').length,
    1,
  );
});

it('the motion report with a scope keeps what is inside it', async () => {
  const motion = await withHtml(MOTION_PAGE, async (page) => {
    const report = () =>
      page.evaluate(() =>
        (window as ProbeWindow).__probe!.motionReport('#fade'),
      );
    // The scope's element is read once the probe has sampled it: the sampler runs on an interval.
    await expect
      .poll(async () => (await report()).tracks.length, { timeout: 5000 })
      .toBeGreaterThan(0);
    return report();
  });
  assert.ok(motion.animations.length > 0);
  assert.ok(
    motion.animations.every((animation) =>
      animation.properties.includes('opacity'),
    ),
  );
  assert.deepEqual(
    motion.tracks.map((entry) => entry.selector),
    ['div#fade.box'],
  );
});

// A page with an animation of one keyframe (its other end is the element's own value) and one of no duration.
const KEYFRAME_PAGE = `<!doctype html><style>
  body { margin: 0 }
  @keyframes arrive { to { opacity: 1 } }
  @keyframes shift { from { transform: translateX(0) } to { transform: translateX(5px) } }
  #css { position: absolute; top: 0; opacity: 0.2; animation: arrive 600ms ease-out both }
  #api { position: absolute; top: 100px; opacity: 0.2 }
  #set { position: absolute; top: 200px; animation: shift 0ms linear both }
</style><div id="css">Title</div><div id="api">Other</div><div id="set">Set</div>`;

it('an animation with one keyframe changes something: its other end is the element own value', async () => {
  const motion = await withHtml(KEYFRAME_PAGE, async (page) => {
    await page.evaluate(() => {
      document
        .getElementById('api')
        ?.animate({ opacity: 1 }, { duration: 600, fill: 'both' });
    });
    await page.waitForFunction(() => performance.now() >= 1000, null, {
      polling: 100,
    });
    return page.evaluate(() =>
      (window as ProbeWindow).__probe!.motionReport(null),
    );
  });
  const changes = Object.fromEntries(
    motion.animations.map((animation): [string, boolean] => [
      animation.selector,
      animation.changes,
    ]),
  );
  assert.deepEqual(changes, {
    'div#css': true,
    'div#api': true,
    'div#set': false,
  });
});

it('a track says whether an animation on its element changes something', async () => {
  const motion = await withHtml(KEYFRAME_PAGE, async (page) => {
    await page.waitForFunction(() => performance.now() >= 1000, null, {
      polling: 100,
    });
    return page.evaluate(() =>
      (window as ProbeWindow).__probe!.motionReport(null),
    );
  });
  const changing = Object.fromEntries(
    motion.tracks.map((track): [string, boolean] => [
      track.selector,
      track.changing,
    ]),
  );
  assert.deepEqual(changing, { 'div#css': true, 'div#set': false });
});

// A loop that rests paused: the sampler keeps that it was seen running.
const PULSE_PAGE = `<!doctype html><style>
  body { margin: 0 }
  @keyframes pulse { 0%, 100% { opacity: 1 } 50% { opacity: 0.3 } }
  #dot { position: absolute; top: 0; width: 40px; height: 40px; background: #333; animation: pulse 1200ms ease-in-out infinite }
</style><div id="dot"></div>`;

it('the sampler keeps that an animation was seen running, once it rests paused', async () => {
  const motion = await withHtml(PULSE_PAGE, async (page) => {
    await page.waitForFunction(() => performance.now() >= 600, null, {
      polling: 50,
    });
    await page.evaluate(() => {
      for (const animation of document.getAnimations()) animation.pause();
    });
    await page.waitForFunction(() => performance.now() >= 1000, null, {
      polling: 50,
    });
    return page.evaluate(() =>
      (window as ProbeWindow).__probe!.motionReport(null),
    );
  });
  const dot = motion.animations.find(
    (animation) => animation.selector === 'div#dot',
  );
  assert.equal(dot?.state, 'paused');
  assert.equal(dot?.seenRunning, true);
});

it('filmstrip stitches frames of the first viewport into one PNG', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'probe-page-'));
  try {
    const out = join(dir, 'filmstrip.png');
    await withHtml(MOTION_PAGE, async (page) => {
      await captureFilmstrip(page, {
        url: 'http://probe.test/',
        outFile: out,
        frames: 4,
        durationMs: 800,
      });
    });
    const bytes = await readFile(out);
    assert.deepEqual(bytes.subarray(0, 4), PNG_SIGNATURE);
    // The IHDR chunk holds the width, then the height.
    assert.equal(bytes.readUInt32BE(16), 1920);
    assert.ok(bytes.readUInt32BE(20) > 100);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

it('stripHtml has one labelled tile per frame', () => {
  const html = stripHtml(
    [
      { label: '0 ms', png: Buffer.from('a') },
      { label: '510 ms', png: Buffer.from('b') },
    ],
    { columns: 4, tileWidth: 400 },
  );
  assert.equal(html.match(/<figure>/g)?.length, 2);
  assert.match(html, /510 ms/);
  assert.match(html, /repeat\(4,400px\)/);
});

// A page with two boxes: one holds a value through a zero-duration animation that fills forwards (how the library holds a
// state), the other fades over 300 ms and holds its end with fill forwards.
const HOLD_PAGE = `<!doctype html><style>
  body { margin: 0 }
  .box { position: absolute; width: 40px; height: 40px; background: #333 }
  #held { top: 0 }
  #faded { top: 100px }
</style><div class="box" id="held"></div><div class="box" id="faded"></div>`;

it('fill-forwards names the animation held for real, not the zero-duration hold of a state', async () => {
  const { motion, findings } = await withHtml(HOLD_PAGE, async (page) => {
    await page.evaluate(() => {
      document
        .getElementById('held')
        ?.animate({ opacity: 0.5 }, { duration: 0, fill: 'forwards' });
      document
        .getElementById('faded')
        ?.animate({ opacity: [0, 1] }, { duration: 300, fill: 'forwards' });
    });
    await page.waitForFunction(() => performance.now() >= 1000, null, {
      polling: 100,
    });
    const motion = await page.evaluate(() =>
      (window as ProbeWindow).__probe!.motionReport(null),
    );
    return {
      motion,
      findings: analyzeMotion(motion).filter(
        (finding) => finding.kind === 'fill-forwards',
      ),
    };
  });
  // The hold is still in the list of the animations: only the finding leaves it out.
  assert.deepEqual(
    motion.animations
      .filter((animation) => animation.fill === 'forwards')
      .map((animation) => [animation.selector, animation.duration]),
    [
      ['div#held.box', 0],
      ['div#faded.box', 300],
    ],
  );
  assert.deepEqual(
    findings.map((finding) => finding.message),
    ['div#faded.box (section 2): 1 finished animation held with fill forwards'],
  );
});
