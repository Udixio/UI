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
import { readBrand, splitFrontMatter } from './review-brand.mjs';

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
// The copies of the brand specimens in review/img, as the page references them.
const SPECIMEN_IMAGE = /img\/brand-[a-z]+-(desktop|mobile)-(light|dark)\.png/g;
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

  test('headings render one level below the page, and end the paragraph before them', () => {
    const html = renderMarkdown(
      ['# Title', 'Text', '## Part <1>', 'More'].join('\n'),
    );
    assert.equal(
      html,
      '<h4>Title</h4>\n<p>Text</p>\n<h5>Part &lt;1&gt;</h5>\n<p>More</p>',
    );
  });
});

describe('the brand', () => {
  test('the front matter of a kit becomes an outline, and the body loses it', () => {
    const { entries, body } = splitFrontMatter(
      [
        '---',
        'name: Brindille',
        'colors:',
        '  source: "#5A7D3B"',
        '  tertiary: { hue: 45, chroma: 28 }',
        'omitted:',
        '  - { section: Shapes }',
        '---',
        '',
        '# Brindille',
      ].join('\n'),
    );
    assert.deepEqual(entries, [
      { key: 'name', value: 'Brindille', children: [] },
      {
        key: 'colors',
        value: '',
        children: [
          { key: 'source', value: '#5A7D3B' },
          { key: 'tertiary', value: '{ hue: 45, chroma: 28 }' },
        ],
      },
      {
        key: 'omitted',
        value: '',
        children: [{ key: '', value: '{ section: Shapes }' }],
      },
    ]);
    assert.equal(body.trim(), '# Brindille');
  });

  test('reads the theme config verbatim, the kit documents in order and the brief', async () => {
    for (const brand of BRANDS) {
      const data = await readBrand(brand);
      assert.equal(
        data.themeConfig,
        await readFile(
          join(EXPERIMENT_ROOT, 'brands', brand, 'theme.config.ts'),
          'utf8',
        ),
      );
      assert.equal(data.brief, BRIEFS[brand]);
      assert.deepEqual(
        data.kit.documents.map((document) => document.path).slice(0, 3),
        ['DESIGN.md', join('design', 'assets.md'), join('design', 'voice.md')],
      );
      assert.equal(data.kit.documents.length, 6);
      assert.doesNotMatch(data.kit.documents[0].markdown, /^---/);
      assert.ok(data.kit.frontMatter.length > 0);
    }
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
    // The storage key of the page legitimately ends in "-v2"; it names no variant.
    assert.doesNotMatch(
      html.replaceAll('udixio-design-review-v2', ''),
      /\bv[1-4]\b/,
    );
    // The brand specimens are not variant shots: their copies are named after the brand and the shot.
    const withoutSpecimens = html.replaceAll(SPECIMEN_IMAGE, '');
    for (const shot of SHOT_NAMES)
      assert.doesNotMatch(withoutSpecimens, new RegExp(shot));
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
    for (const brand of BRANDS) {
      for (const shot of SHOT_NAMES) {
        const name = `brand-${brand}-${shot}.png`;
        expected.add(name);
        assert.equal(
          await sha256(join(REVIEW_DIR, 'img', name)),
          await sha256(shotPath(brand, 'v1', 'specimen', shot)),
        );
        assert.ok(html.includes(`img/${name}`), `page references img/${name}`);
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
    'each brand section comes before its screens, with four specimen images that load',
    { timeout: TIMEOUT_MS },
    async () => {
      const { context, page } = await openPage();
      try {
        const ids = await page
          .locator('main > section')
          .evaluateAll((list) => list.map((section) => section.id));
        assert.deepEqual(ids, [
          'brindille-brand',
          'brindille-landing',
          'brindille-today',
          'brindille-add-plant',
          'halde-brand',
          'halde-landing',
          'halde-dispatch',
          'halde-new-delivery',
        ]);
        for (const brand of BRANDS) {
          const loaded = await page
            .locator(`#${brand}-brand .specimen img`)
            .evaluateAll((images) =>
              images.map((image) => image.naturalWidth > 0),
            );
          assert.equal(loaded.length, 4);
          assert.ok(loaded.every(Boolean), `the ${brand} specimens load`);
          // Light and dark side by side: the dark toggle leaves them as they are.
          const sources = await page
            .locator(`#${brand}-brand .specimen.desktop img`)
            .evaluateAll((images) =>
              images.map((image) => image.getAttribute('src')),
            );
          assert.deepEqual(sources, [
            `img/brand-${brand}-desktop-light.png`,
            `img/brand-${brand}-desktop-dark.png`,
          ]);
        }
      } finally {
        await context.close();
      }
    },
  );

  test(
    'a brand section shows its theme config verbatim and its kit, DESIGN.md open and the rest closed',
    { timeout: TIMEOUT_MS },
    async () => {
      const { context, page } = await openPage();
      try {
        for (const brand of BRANDS) {
          const config = await readFile(
            join(EXPERIMENT_ROOT, 'brands', brand, 'theme.config.ts'),
            'utf8',
          );
          const section = page.locator(`#${brand}-brand`);
          assert.equal(
            await section.locator('pre.config').textContent(),
            config,
          );
          assert.match(
            await section.locator('pre.config').textContent(),
            /sourceColor/,
          );
          const docs = section.locator('details.doc');
          const open = await docs.evaluateAll((list) =>
            list.map((d) => d.open),
          );
          // DESIGN.md, five more kit files, then the full brief.
          assert.deepEqual(open, [
            true,
            false,
            false,
            false,
            false,
            false,
            false,
          ]);
          assert.equal(
            await docs.first().locator('summary').textContent(),
            'DESIGN.md',
          );
          assert.ok(
            await docs
              .first()
              .locator('h5')
              .filter({ hasText: 'Overview' })
              .isVisible(),
          );
          assert.equal(
            await section.locator('.facts dt').first().textContent(),
            'name',
          );
        }
        assert.ok(
          (
            await page
              .locator('#brindille-brand details.doc')
              .first()
              .textContent()
          ).includes('handwritten care label'),
        );
        assert.ok(
          (
            await page.locator('#halde-brand details.doc').first().textContent()
          ).includes('railway timetable'),
        );
        const brief = page.locator('#halde-brand details.doc').last();
        assert.equal(
          await brief.locator('summary').textContent(),
          'The full brief',
        );
        await brief.locator('summary').click();
        assert.ok(await brief.locator('h6').first().isVisible());
        // Clicking a specimen enlarges it in the lightbox.
        const specimen = page
          .locator('#halde-brand .specimen.mobile .shot')
          .nth(1);
        const src = await specimen.locator('img').getAttribute('src');
        await specimen.click();
        assert.equal(
          await page.locator('#lightbox img').getAttribute('src'),
          src,
        );
        assert.equal(
          await page.locator('#lightbox').evaluate((d) => d.open),
          true,
        );
      } finally {
        await context.close();
      }
    },
  );

  test(
    'the comment on a brand survives a reload and is in the download',
    { timeout: TIMEOUT_MS },
    async () => {
      const { context, page } = await openPage();
      try {
        const field = page.locator('textarea[data-key="brindille/brand"]');
        await field.fill('The hand font is too thin');
        await page.reload();
        await page.waitForLoadState('load');
        assert.equal(await field.inputValue(), 'The hand font is too thin');
        assert.equal(
          await page.locator('textarea[data-key="halde/brand"]').inputValue(),
          '',
        );
        // The comment is stored beside the screens' entries, which stay untouched.
        const stored = await page.evaluate(
          (id) =>
            JSON.parse(localStorage.getItem(`udixio-design-review-v2:${id}`)),
          String(SEED),
        );
        assert.deepEqual(stored['brindille/brand'], {
          note: 'The hand font is too thin',
        });
        const { data } = await download(page);
        assert.deepEqual(data['brindille/brand'], {
          note: 'The hand font is too thin',
        });
        assert.equal(data['brindille/landing'].note, '');
      } finally {
        await context.close();
      }
    },
  );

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

  const rank = (page, criterion, letter, key = 'brindille/landing') =>
    page.locator(
      `select[data-key="${key}"][data-criterion="${criterion}"][data-letter="${letter}"]`,
    );
  const optionComment = (page, letter, key = 'brindille/landing') =>
    page.locator(`textarea[data-key="${key}"][data-letter="${letter}"]`);
  const screenNote = (page, key = 'brindille/landing') =>
    page.locator(`textarea[data-key="${key}"]:not([data-letter])`);

  async function download(page) {
    const [file] = await Promise.all([
      page.waitForEvent('download'),
      page.click('#download'),
    ]);
    return {
      name: file.suggestedFilename(),
      data: JSON.parse(await readFile(await file.path(), 'utf8')),
    };
  }

  test(
    'two options can share a rank, and the ranking is complete once all four have one',
    { timeout: TIMEOUT_MS },
    async () => {
      const { context, page } = await openPage();
      try {
        assert.equal(
          await page.textContent('#progress'),
          '0 of 12 rankings complete',
        );
        for (const [letter, value] of [
          ['A', '2'],
          ['B', '1'],
          ['C', '2'],
        ])
          await rank(page, 'fit', letter).selectOption(value);
        assert.equal(
          await page.textContent('#progress'),
          '0 of 12 rankings complete',
        );
        await rank(page, 'fit', 'D').selectOption('3');
        assert.equal(
          await page.textContent('#progress'),
          '1 of 12 rankings complete',
        );
        assert.equal(await rank(page, 'fit', 'A').inputValue(), '2');
        assert.equal(await rank(page, 'fit', 'C').inputValue(), '2');
        // Back to the unset choice.
        await rank(page, 'fit', 'D').selectOption('');
        assert.equal(await rank(page, 'fit', 'D').inputValue(), '');
        assert.equal(
          await page.textContent('#progress'),
          '0 of 12 rankings complete',
        );
        assert.equal(await page.locator('select[data-key]').count(), 48);
        assert.equal(await page.locator('textarea[data-key]').count(), 32);
      } finally {
        await context.close();
      }
    },
  );

  test(
    'ties and comments survive a reload of the page',
    { timeout: TIMEOUT_MS },
    async () => {
      const { context, page } = await openPage();
      try {
        await rank(page, 'quality', 'B', 'halde/dispatch').selectOption('2');
        await rank(page, 'quality', 'D', 'halde/dispatch').selectOption('2');
        await optionComment(page, 'C', 'halde/dispatch').fill('Too dense');
        await screenNote(page, 'halde/dispatch').fill('All four look alike');
        await page.reload();
        await page.waitForLoadState('load');
        assert.equal(
          await rank(page, 'quality', 'B', 'halde/dispatch').inputValue(),
          '2',
        );
        assert.equal(
          await rank(page, 'quality', 'D', 'halde/dispatch').inputValue(),
          '2',
        );
        assert.equal(
          await rank(page, 'quality', 'A', 'halde/dispatch').inputValue(),
          '',
        );
        assert.equal(
          await optionComment(page, 'C', 'halde/dispatch').inputValue(),
          'Too dense',
        );
        assert.equal(
          await screenNote(page, 'halde/dispatch').inputValue(),
          'All four look alike',
        );
      } finally {
        await context.close();
      }
    },
  );

  test(
    'answers saved by the first version of the page become ranks, and the old key is kept',
    { timeout: TIMEOUT_MS },
    async () => {
      const context = await browser.newContext({
        viewport: { width: 1440, height: 900 },
      });
      try {
        const page = await context.newPage();
        const legacy = {
          'brindille/landing': {
            fit: ['C', 'A', null, null],
            quality: ['B', 'D', 'A', 'C'],
          },
        };
        await page.addInitScript(
          ([id, value]) => {
            if (!localStorage.getItem(`udixio-design-review:${id}`))
              localStorage.setItem(`udixio-design-review:${id}`, value);
          },
          [String(SEED), JSON.stringify(legacy)],
        );
        await page.goto(pathToFileURL(PAGE).href);
        const ranks = async (criterion) =>
          Promise.all(
            LETTERS.map((letter) => rank(page, criterion, letter).inputValue()),
          );
        assert.deepEqual(await ranks('fit'), ['2', '', '1', '']);
        assert.deepEqual(await ranks('quality'), ['3', '1', '4', '2']);
        assert.equal(
          await rank(page, 'fit', 'A', 'halde/dispatch').inputValue(),
          '',
        );
        assert.equal(
          await page.textContent('#progress'),
          '1 of 12 rankings complete',
        );
        const stored = await page.evaluate(
          (id) => ({
            old: localStorage.getItem(`udixio-design-review:${id}`),
            current: localStorage.getItem(`udixio-design-review-v2:${id}`),
          }),
          String(SEED),
        );
        assert.deepEqual(JSON.parse(stored.old), legacy);
        assert.deepEqual(JSON.parse(stored.current)['brindille/landing'].fit, {
          A: 2,
          B: null,
          C: 1,
          D: null,
        });
      } finally {
        await context.close();
      }
    },
  );

  test(
    'the download holds ranks, comments and the screen note, partial rankings included',
    { timeout: TIMEOUT_MS },
    async () => {
      const { context, page } = await openPage();
      try {
        await rank(page, 'fit', 'A').selectOption('1');
        await rank(page, 'fit', 'B').selectOption('1');
        await optionComment(page, 'B').fill('Warm palette');
        await screenNote(page).fill('Close call');
        const { name, data } = await download(page);
        assert.equal(name, 'design-review-feedback.json');
        assert.equal(Object.keys(data).length, 8);
        assert.deepEqual(data['halde/brand'], { note: '' });
        assert.deepEqual(data['brindille/landing'], {
          fit: { A: 1, B: 1, C: null, D: null },
          quality: { A: null, B: null, C: null, D: null },
          comments: { A: '', B: 'Warm palette', C: '', D: '' },
          note: 'Close call',
        });
        assert.deepEqual(data['halde/new-delivery'], {
          fit: { A: null, B: null, C: null, D: null },
          quality: { A: null, B: null, C: null, D: null },
          comments: { A: '', B: '', C: '', D: '' },
          note: '',
        });
      } finally {
        await context.close();
      }
    },
  );

  test(
    'a fully ranked page reports 12 of 12 and exports every rank',
    { timeout: TIMEOUT_MS },
    async () => {
      const { context, page } = await openPage();
      try {
        const selects = page.locator('select[data-key]');
        const count = await selects.count();
        for (let index = 0; index < count; index++) {
          const letter = await selects.nth(index).getAttribute('data-letter');
          await selects
            .nth(index)
            .selectOption(String(LETTERS.indexOf(letter) + 1));
        }
        assert.equal(
          await page.textContent('#progress'),
          '12 of 12 rankings complete',
        );
        const { data } = await download(page);
        assert.deepEqual(data['halde/new-delivery'].fit, {
          A: 1,
          B: 2,
          C: 3,
          D: 4,
        });
      } finally {
        await context.close();
      }
    },
  );
});
