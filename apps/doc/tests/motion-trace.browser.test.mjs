// The progress trace of the docs (spec §8.1): its geometry and its sentences by their values, then in a browser: one live trace on
// Hover and press (a hover draws a curve, a leave before it settles adds a mark, and the caption names both moves), the reduced
// sentence in place of the curve, and the three tabs of Which spring to use.
// Run against the site: MOTION_DOC_URL=http://localhost:4322 node --test tests/motion-trace.browser.test.mjs
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { springParams } from '@udixio/motion';
import {
  TRACE_HEIGHT,
  TRACE_WIDTH,
  elementSentence,
  overshoot,
  settleSeconds,
  springSamples,
  springSentence,
  tracePoints,
  traceX,
  traceY,
  windowOf,
} from '../src/components/motion/traceGeometry.ts';
import { motionUrl } from './motion-url.mjs';

const base = process.env.MOTION_DOC_URL ?? 'http://localhost:4322';

describe('the geometry of a trace', () => {
  it('puts to a quarter of the height from the top, from three quarters down, and gives half the travel of room beyond', () => {
    assert.equal(traceY(1.04, 1, 1.04), TRACE_HEIGHT / 4);
    assert.equal(traceY(1, 1, 1.04), (3 * TRACE_HEIGHT) / 4);
    assert.equal(traceY(1.04 + 0.02, 1, 1.04), 0);
    assert.equal(traceY(1 - 0.02, 1, 1.04), TRACE_HEIGHT);
  });

  it('spans the window across the width, and slides it once a recording is longer', () => {
    assert.deepEqual(windowOf(0.4), { start: 0, end: 1.5 });
    assert.deepEqual(windowOf(3), { start: 1.5, end: 3 });
    assert.equal(traceX(0, windowOf(0.4)), 0);
    assert.equal(traceX(1.5, windowOf(0.4)), TRACE_WIDTH);
  });

  it('draws the samples of the window, and no others', () => {
    const samples = [
      { seconds: 0, value: 1 },
      { seconds: 1, value: 1.04 },
      { seconds: 2, value: 1 },
    ];
    const window = { start: 0.5, end: 1.5 };
    const points = tracePoints(samples, window, 1, 1.04).split(' ');
    assert.deepEqual(points, [`${traceX(1, window)},${traceY(1.04, 1, 1.04)}`]);
  });
});

describe('the sentences of a trace', () => {
  it('samples a spring: from 0 at its start, overshooting in expressive and not in standard', () => {
    const fast = springParams('spring.fast.spatial', 'expressive');
    const curve = springSamples(fast, 0, 1, 1);
    assert.equal(curve.length, 1000 / 8 + 1);
    assert.ok(Math.abs(curve[0].value) < 1e-9);
    assert.ok(Math.max(...curve.map((sample) => sample.value)) > 1.05);
    const standard = springSamples(
      springParams('spring.fast.spatial', 'standard'),
      0,
      1,
      1,
    );
    assert.ok(Math.max(...standard.map((sample) => sample.value)) < 1.01);
  });

  it('names the overshoot and the settle of a spring, or says that it reaches its target', () => {
    const fast = springParams('spring.fast.spatial', 'expressive');
    const settle = settleSeconds(fast, 0, 1);
    const sentence = springSentence(
      'spring.fast.spatial',
      'expressive',
      springSamples(fast, 0, 1, settle),
      0,
      1,
      settle,
    );
    assert.match(
      sentence,
      /^spring\.fast\.spatial, expressive: passes its target by \d+\u{a0}% after \d+ ms and settles in \d+ ms\.$/u,
    );
    const standard = springParams('spring.default.effects', 'standard');
    const flat = settleSeconds(standard, 0, 1);
    const none = springSentence(
      'spring.default.effects',
      'standard',
      springSamples(standard, 0, 1, flat),
      0,
      1,
      flat,
    );
    assert.match(
      none,
      /reaches its target without passing it and settles in \d+ ms\.$/,
    );
  });

  it('gives the overshoot of a damping ratio as the Tokens table does', () => {
    assert.equal(overshoot(1), 'none');
    assert.equal(overshoot(0.5), 'about 16.3\u{a0}%');
  });

  it('tells a recording in one sentence, with its mark and its return', () => {
    const samples = [
      { seconds: 0, value: 1 },
      { seconds: 0.18, value: 1.04 },
      { seconds: 0.3, value: 1.02 },
      { seconds: 0.5, value: 1 },
    ];
    assert.equal(
      elementSentence('scale', samples, [0.3], 1, 1.04),
      'Scale went from 1 to 1.04 in 180 ms, was given back there, and returned to 1 in 200 ms.',
    );
    const unmarked = [samples[0], samples[1], { seconds: 0.5, value: 1 }];
    assert.equal(
      elementSentence('scale', unmarked, [], 1, 1.04),
      'Scale went from 1 to 1.04 in 180 ms, and returned to 1 in 320 ms.',
    );
    assert.equal(
      elementSentence(
        'scale',
        [
          { seconds: 0, value: 1 },
          { seconds: 0.2, value: 1 },
        ],
        [],
        1,
        1.04,
      ),
      'Scale did not move.',
    );
  });
});

let browser;

before(async () => {
  browser = await chromium.launch();
});

after(async () => {
  await browser?.close();
});

/** Scrolls to a locator, and waits until the island it sits in has hydrated: a client:visible island hydrates in view. */
async function hydratedAt(page, locator) {
  await locator.scrollIntoViewIfNeeded();
  const handle = await locator.elementHandle();
  await page.waitForFunction(
    (element) => {
      const island = element.closest('astro-island');
      return island !== null && !island.hasAttribute('ssr');
    },
    handle,
    { timeout: 30000 },
  );
  await page.waitForTimeout(200);
}

/** The points of the curve of a figure, and how many marks it draws. */
function curveOf(figure) {
  return figure.evaluate((element) => ({
    points: element.querySelector('polyline')?.getAttribute('points') ?? '',
    marks: element.querySelectorAll('svg line.stroke-tertiary').length,
  }));
}

describe('the live trace on Hover and press', () => {
  it('draws a hover, and a leave before it settles adds a mark the caption names', async () => {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 900 },
    });
    try {
      await page.goto(base + motionUrl('hover-press', 'react'));
      const figure = page.locator('[data-trace-scope] figure').first();
      await hydratedAt(page, figure);
      assert.equal(await figure.locator('svg').count(), 1);
      const card = page.locator('[data-trace-scope] article').first();
      await card.hover();
      // Leave while the card is still on its way to 1.04: the value has moved, and has not settled.
      for (let frame = 0; frame < 200; frame++) {
        const scale = await card.evaluate((element) => {
          const value = getComputedStyle(element).scale;
          return value === 'none' ? 1 : Number.parseFloat(value);
        });
        if (scale > 1.005 && scale < 1.03) break;
        await page.waitForTimeout(16);
      }
      await page.mouse.move(0, 0);
      await page.waitForTimeout(900);
      const curve = await curveOf(figure);
      assert.ok(curve.points.split(' ').length > 3, 'the curve has points');
      assert.equal(curve.marks, 1, 'one mark, at the leave');
      const caption = (await figure.locator('figcaption').textContent()).trim();
      assert.match(caption, /^Scale went from 1 to /);
      assert.match(caption, /was given back there/);
      const describedBy = await figure
        .locator('svg')
        .getAttribute('aria-describedby');
      assert.equal(
        await page.evaluate(
          (id) => document.getElementById(id)?.tagName,
          describedBy,
        ),
        'FIGCAPTION',
      );
    } finally {
      await page.close();
    }
  });

  it('shows the reduced sentence in place of the curve, and no svg', async () => {
    const context = await browser.newContext({
      reducedMotion: 'reduce',
      viewport: { width: 375, height: 800 },
    });
    const page = await context.newPage();
    try {
      await page.goto(base + motionUrl('hover-press', 'react'));
      const figure = page.locator('[data-trace-scope] figure').first();
      await hydratedAt(page, figure);
      assert.equal(await figure.locator('svg').count(), 0);
      assert.match(
        await figure.textContent(),
        /Reduced motion is on: a state is applied and given back at once/,
      );
    } finally {
      await context.close();
    }
  });
});

describe('the three tabs of Which spring to use', () => {
  it('redraws the curve and its caption for each spring', async () => {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 900 },
    });
    try {
      await page.goto(base + motionUrl('tokens', 'react'));
      const tablist = page
        .getByRole('tablist')
        .filter({ has: page.getByRole('tab', { name: 'Fast' }) })
        .first();
      await hydratedAt(page, tablist);
      // The tabs and the trace are in one island: the Tabs component wraps its tablist in an element of its own.
      const figure = tablist
        .locator('xpath=ancestor::astro-island[1]')
        .locator('figure');
      const seen = {};
      for (const name of ['Fast', 'Default', 'Slow']) {
        await tablist.getByRole('tab', { name }).click();
        await page.waitForTimeout(200);
        const curve = await curveOf(figure);
        seen[name] = {
          points: curve.points,
          caption: (await figure.locator('figcaption').textContent()).trim(),
        };
      }
      assert.match(seen.Fast.caption, /^spring\.fast\.spatial, /);
      assert.match(seen.Default.caption, /^spring\.default\.spatial, /);
      assert.match(seen.Slow.caption, /^spring\.slow\.spatial, /);
      assert.notEqual(seen.Fast.points, seen.Slow.points);
      assert.notEqual(seen.Default.points, seen.Slow.points);
    } finally {
      await page.close();
    }
  });
});

describe('the replay of a trace', () => {
  it('a trace with start replay records from its replay', async () => {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 900 },
    });
    try {
      await page.goto(base + '/motion/fixtures/step4');
      const figure = page.locator('[data-step4-figure="keyframes"]');
      await hydratedAt(page, figure);
      const target = figure.locator('[data-step4-target="keyframes"]');
      // A pointer enter on the target is not a replay: nothing is drawn.
      await target.hover();
      await page.waitForTimeout(400);
      assert.equal(
        (await curveOf(figure.locator('figure').first())).points,
        '',
      );
      await figure.getByRole('button', { name: 'Replay' }).click();
      await page.waitForTimeout(1500);
      const curve = await curveOf(figure.locator('figure').first());
      assert.ok(curve.points.split(' ').length > 3, 'the replay draws a curve');
      assert.equal(curve.marks, 1, 'the mark of the keyframe offset');
      assert.match(
        (await figure.locator('figcaption').first().textContent()).trim(),
        /^Scale went from 1 to /,
      );
    } finally {
      await page.close();
    }
  });
});
