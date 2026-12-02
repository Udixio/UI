// The blind comparison page: the plan and the brief rendering as units, the files the generator
// writes, and the page opened from disk in a real browser. The browser is the one the captures use.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { EXPERIMENT_ROOT } from './new-run.mjs';
import {
  BRANDS,
  LETTERS,
  REVIEW_DIR,
  SEED,
  VARIANTS,
  extractScreen,
  keyOf,
  planReview,
  renderMarkdown,
  screenIds,
} from './review-page.mjs';

const execFileAsync = promisify(execFile);
const CLI = join(EXPERIMENT_ROOT, 'scripts', 'review-page.mjs');
const TIMEOUT_MS = 300000;
// Playwright is hoisted by pnpm into the store's shared directory, as in scripts/capture.mjs.
const REPO_ROOT = resolve(EXPERIMENT_ROOT, '..', '..');
const PLAYWRIGHT_ENTRY = join(
  REPO_ROOT,
  'node_modules',
  '.pnpm',
  'node_modules',
  'playwright',
  'index.mjs',
);
const PAGE = join(REVIEW_DIR, 'index.html');
const SHOT_NAMES = [
  'desktop-light',
  'mobile-light',
  'desktop-dark',
  'mobile-dark',
];
const BRIEFS = Object.fromEntries(
  await Promise.all(
    BRANDS.map(async (brand) => [
      brand,
      await readFile(join(EXPERIMENT_ROOT, 'briefs', `${brand}.md`), 'utf8'),
    ]),
  ),
);

function shotPath(brand, variant, screen, shot) {
  return join(EXPERIMENT_ROOT, 'shots', brand, variant, screen, `${shot}.png`);
}

async function sha256(path) {
  return createHash('sha256')
    .update(await readFile(path))
    .digest('hex');
}

describe('the brief', () => {
  test('lists the screens of each brand in brief order', () => {
    assert.deepEqual(screenIds(BRIEFS.brindille), [
      'landing',
      'today',
      'add-plant',
    ]);
    assert.deepEqual(screenIds(BRIEFS.halde), [
      'landing',
      'dispatch',
      'new-delivery',
    ]);
  });

  test('a screen is its section body, without its heading or the next section', () => {
    const body = extractScreen(BRIEFS.brindille, 'landing');
    assert.match(body, /^The public web page/);
    assert.match(body, /Job: a first-time plant owner/);
    assert.doesNotMatch(body, /### Screen/);
    assert.doesNotMatch(body, /The home of the app/);
  });

  test('a missing screen is an error', () => {
    assert.throws(
      () => extractScreen(BRIEFS.brindille, 'nope'),
      /no screen "nope"/,
    );
  });

  test('the markdown constructs of the briefs render as HTML, with the text escaped', () => {
    const html = renderMarkdown(
      [
        'Intro with **strong** and `[placeholder]`.',
        '',
        '- Outer item',
        '  1. Nested one',
        '  2. Nested two',
        '- Last',
        '',
        '| Zone | Price |',
        '| ---- | ----- |',
        '| A    | €6.50 |',
        '',
        'Fennel & <Rye>',
      ].join('\n'),
    );
    assert.match(
      html,
      /<p>Intro with <strong>strong<\/strong> and <code>\[placeholder\]<\/code>\.<\/p>/,
    );
    assert.match(
      html,
      /<ul><li>Outer item<ol><li>Nested one<\/li><li>Nested two<\/li><\/ol><\/li><li>Last<\/li><\/ul>/,
    );
    assert.match(
      html,
      /<table><thead><tr><th>Zone<\/th><th>Price<\/th><\/tr><\/thead><tbody><tr><td>A<\/td><td>€6.50<\/td><\/tr><\/tbody><\/table>/,
    );
    assert.match(html, /<p>Fennel &amp; &lt;Rye&gt;<\/p>/);
  });
});

describe('the plan', () => {
  const plan = planReview({ briefs: BRIEFS });

  test('covers every screen of both brands, each with the four variants on A to D once', () => {
    assert.equal(plan.screens.length, 6);
    for (const screen of plan.screens) {
      assert.deepEqual(
        screen.tiles.map((tile) => tile.letter),
        LETTERS,
      );
      assert.deepEqual(
        [...screen.tiles.map((tile) => tile.variant)].sort(),
        [...VARIANTS].sort(),
      );
    }
  });

  test('the same seed gives the same plan, and another seed gives another mapping', () => {
    assert.deepEqual(planReview({ briefs: BRIEFS }), plan);
    const other = keyOf(planReview({ seed: SEED + 1, briefs: BRIEFS }));
    assert.notDeepEqual(other, keyOf(plan));
  });

  test('every image name is unique and reveals neither a variant nor a shot', () => {
    const names = plan.screens.flatMap((screen) =>
      screen.tiles.flatMap((tile) =>
        tile.rows.flatMap((row) => [row.light.name, row.dark.name]),
      ),
    );
    assert.equal(new Set(names).size, names.length);
    assert.equal(names.length, 6 * 4 * 2 * 2);
    for (const name of names) assert.match(name, /^[0-9a-f]{16}\.png$/);
  });
});

describe('the generated review directory', () => {
  before(
    async () => {
      // Writes review/ from the briefs and the shots; the output is the same on every run.
      await execFileAsync(process.execPath, [CLI], { timeout: TIMEOUT_MS });
    },
    { timeout: TIMEOUT_MS },
  );

  test('the page names no variant and no shot, and its key maps every letter to a variant', async () => {
    const html = await readFile(PAGE, 'utf8');
    assert.doesNotMatch(html, /\bv[1-4]\b/);
    for (const shot of SHOT_NAMES) assert.doesNotMatch(html, new RegExp(shot));
    assert.doesNotMatch(html, /shots\//);
    const key = JSON.parse(
      await readFile(join(REVIEW_DIR, 'key.json'), 'utf8'),
    );
    assert.deepEqual(key, keyOf(planReview({ briefs: BRIEFS })));
    for (const letters of Object.values(key))
      assert.deepEqual(Object.keys(letters), LETTERS);
  });

  test('each image is a byte-identical copy of its shot, referenced by a relative path', async () => {
    const plan = planReview({ briefs: BRIEFS });
    const html = await readFile(PAGE, 'utf8');
    const expected = new Set();
    for (const screen of plan.screens) {
      for (const tile of screen.tiles) {
        for (const row of tile.rows) {
          for (const image of [row.light, row.dark]) {
            expected.add(image.name);
            assert.equal(
              await sha256(join(REVIEW_DIR, 'img', image.name)),
              await sha256(join(EXPERIMENT_ROOT, image.source)),
            );
            assert.ok(
              html.includes(`img/${image.name}`),
              `page references img/${image.name}`,
            );
          }
        }
      }
    }
    assert.deepEqual(new Set(await readdir(join(REVIEW_DIR, 'img'))), expected);
    assert.doesNotMatch(html, /src="(\/|https?:)/);
  });
});

describe('the page opened from disk', { concurrency: false }, () => {
  let browser;
  before(
    async () => {
      const { chromium } = await import(pathToFileURL(PLAYWRIGHT_ENTRY).href);
      browser = await chromium.launch();
    },
    { timeout: TIMEOUT_MS },
  );
  after(async () => {
    await browser?.close();
  });

  async function openPage() {
    if (!existsSync(PAGE))
      throw new Error('review/index.html is missing: run the generator first');
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });
    const page = await context.newPage();
    await page.goto(pathToFileURL(PAGE).href);
    await page.waitForFunction(() =>
      [...document.images].every((image) => image.complete),
    );
    return { context, page };
  }

  test(
    'shows six screens, each with four desktop and four mobile shots that load',
    { timeout: TIMEOUT_MS },
    async () => {
      const { context, page } = await openPage();
      try {
        assert.equal(await page.locator('section.screen').count(), 6);
        for (const row of ['desktop', 'mobile']) {
          const loaded = await page
            .locator(`.shots.${row} img`)
            .evaluateAll((images) =>
              images.map((image) => image.naturalWidth > 0),
            );
          assert.equal(loaded.length, 24);
          assert.ok(loaded.every(Boolean), `every ${row} shot loads`);
        }
      } finally {
        await context.close();
      }
    },
  );

  test(
    'the dark toggle swaps each shot to the dark shot of its variant',
    { timeout: TIMEOUT_MS },
    async () => {
      const { context, page } = await openPage();
      try {
        const key = JSON.parse(
          await readFile(join(REVIEW_DIR, 'key.json'), 'utf8'),
        );
        await page.click('#dark-toggle');
        assert.equal(
          await page.getAttribute('#dark-toggle', 'aria-pressed'),
          'true',
        );
        const sections = await page
          .locator('section.screen')
          .evaluateAll((list) => list.map((section) => section.id));
        for (const section of sections) {
          const [brand, ...rest] = section.split('-');
          const screen = rest.join('-');
          const screenKey = `${brand}/${screen}`;
          for (const row of ['desktop', 'mobile']) {
            const sources = await page
              .locator(`#${section} .shots.${row} img`)
              .evaluateAll((images) =>
                images.map((image) => image.getAttribute('src')),
              );
            for (const [index, letter] of LETTERS.entries()) {
              const variant = key[screenKey][letter];
              assert.equal(
                await sha256(join(REVIEW_DIR, sources[index])),
                await sha256(shotPath(brand, variant, screen, `${row}-dark`)),
              );
            }
          }
        }
        await page.click('#dark-toggle');
        const first = await page
          .locator('#brindille-landing .shots.desktop img')
          .first()
          .getAttribute('src');
        assert.equal(
          await sha256(join(REVIEW_DIR, first)),
          await sha256(
            shotPath(
              'brindille',
              key['brindille/landing'].A,
              'landing',
              'desktop-light',
            ),
          ),
        );
      } finally {
        await context.close();
      }
    },
  );

  test(
    'clicking a shot enlarges it, and Escape closes the enlarged view',
    { timeout: TIMEOUT_MS },
    async () => {
      const { context, page } = await openPage();
      try {
        const shot = page
          .locator('#halde-dispatch .shots.desktop .shot')
          .nth(2);
        const src = await shot.locator('img').getAttribute('src');
        await shot.click();
        assert.equal(
          await page.locator('#lightbox').evaluate((dialog) => dialog.open),
          true,
        );
        assert.equal(
          await page.locator('#lightbox img').getAttribute('src'),
          src,
        );
        await page.keyboard.press('Escape');
        assert.equal(
          await page.locator('#lightbox').evaluate((dialog) => dialog.open),
          false,
        );
      } finally {
        await context.close();
      }
    },
  );

  test(
    'a ranking keeps each letter in one slot and downloads as the letters in rank order',
    { timeout: TIMEOUT_MS },
    async () => {
      const { context, page } = await openPage();
      try {
        const slot = (criterion, index) =>
          page.locator(
            `select[data-key="brindille/landing"][data-criterion="${criterion}"][data-slot="${index}"]`,
          );
        for (const [index, letter] of ['C', 'A', 'D', 'B'].entries())
          await slot('fit', index).selectOption(letter);
        // Choosing B for the first slot moves B down from the last slot, which takes the old C.
        await slot('fit', 0).selectOption('B');
        assert.equal(
          await page.textContent('#progress'),
          '1 of 12 rankings complete',
        );

        const [download] = await Promise.all([
          page.waitForEvent('download'),
          page.click('#download'),
        ]);
        assert.equal(
          download.suggestedFilename(),
          'design-review-rankings.json',
        );
        const exported = JSON.parse(
          await readFile(await download.path(), 'utf8'),
        );
        assert.deepEqual(exported, {
          'brindille/landing': { fit: ['B', 'A', 'D', 'C'] },
        });
      } finally {
        await context.close();
      }
    },
  );

  test(
    'an enlarged tall mobile shot is at least as wide as its thumbnail, and the dialog scrolls',
    { timeout: TIMEOUT_MS },
    async () => {
      const { context, page } = await openPage();
      try {
        const shot = page
          .locator('#brindille-landing .shots.mobile .shot')
          .nth(0);
        const thumbnail = shot.locator('img');
        const thumbnailWidth = (await thumbnail.boundingBox()).width;
        const naturalHeight = await thumbnail.evaluate(
          (image) => image.naturalHeight,
        );
        assert.ok(naturalHeight > 844, 'the shot is taller than a phone frame');
        await shot.click();
        await page.waitForFunction(() => {
          const image = document.querySelector('#lightbox img');
          return image.complete && image.naturalWidth > 0;
        });
        const enlargedWidth = (
          await page.locator('#lightbox img').boundingBox()
        ).width;
        assert.ok(
          enlargedWidth >= thumbnailWidth,
          `enlarged ${enlargedWidth}px is at least the thumbnail's ${thumbnailWidth}px`,
        );
        const scrolls = await page
          .locator('#lightbox')
          .evaluate((dialog) => dialog.scrollHeight > dialog.clientHeight);
        assert.equal(scrolls, true);
      } finally {
        await context.close();
      }
    },
  );

  test(
    'the download note shows while rankings are incomplete, and the export holds all of them once complete',
    { timeout: TIMEOUT_MS },
    async () => {
      const { context, page } = await openPage();
      try {
        const note = page.locator('#download-note');
        assert.equal(await note.isVisible(), true);
        const selects = page.locator('select[data-key]');
        const count = await selects.count();
        assert.equal(count, 48);
        // Each ranking is four selects in slot order, so the slot index is the position modulo 4.
        for (let index = 0; index < count; index++) {
          await selects
            .nth(index)
            .selectOption(['A', 'B', 'C', 'D'][index % 4]);
        }
        assert.equal(await note.isVisible(), false);
        assert.equal(
          await page.textContent('#progress'),
          '12 of 12 rankings complete',
        );
        const [download] = await Promise.all([
          page.waitForEvent('download'),
          page.click('#download'),
        ]);
        const exported = JSON.parse(
          await readFile(await download.path(), 'utf8'),
        );
        assert.equal(Object.keys(exported).length, 6);
        assert.deepEqual(exported['halde/new-delivery'], {
          fit: ['A', 'B', 'C', 'D'],
          quality: ['A', 'B', 'C', 'D'],
        });
      } finally {
        await context.close();
      }
    },
  );

  test(
    'rankings survive a reload of the page',
    { timeout: TIMEOUT_MS },
    async () => {
      const { context, page } = await openPage();
      try {
        await page
          .locator(
            'select[data-key="halde/dispatch"][data-criterion="quality"][data-slot="0"]',
          )
          .selectOption('D');
        await page.reload();
        await page.waitForLoadState('load');
        assert.equal(
          await page
            .locator(
              'select[data-key="halde/dispatch"][data-criterion="quality"][data-slot="0"]',
            )
            .inputValue(),
          'D',
        );
      } finally {
        await context.close();
      }
    },
  );
});
