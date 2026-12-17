// The review page of the reference set: the plan, the reading of a reference, the files the generator
// writes and the page opened from disk in a real browser. The fixture is a temporary root with two
// references; nothing here needs the real captures.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '../../design-agent-step0/scripts/capture.mjs';
import { REFERENCE_ARMS, REFERENCE_PAGES, REFERENCES } from './experiment.mjs';
import {
  CRITERIA,
  LETTERS,
  PENDING_TEXT,
  lettersFor,
  parsePages,
  REVIEW_SET,
  SEED,
  STORAGE,
  keyOf,
  planReview,
  readAssets,
  renderPage,
  writeReview,
} from './review-page.mjs';
import {
  discoverCaptures,
  pickCaptures,
  readReference,
} from './review-reference.mjs';

const SET = {
  references: ['alpha', 'beta'],
  arms: REFERENCE_ARMS,
  pages: REFERENCE_PAGES,
};
const SHOTS = ['desktop-light', 'desktop-dark', 'mobile-light', 'mobile-dark'];
// A 1x1 PNG; the bytes after its end differ per file, so that a copy can be told from another shot.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);
const sha256 = async (path) =>
  createHash('sha256')
    .update(await readFile(path))
    .digest('hex');

async function put(root, path, content) {
  const full = join(root, path);
  await mkdir(join(full, '..'), { recursive: true });
  await writeFile(full, content);
}

const png = (label) => Buffer.concat([PNG, Buffer.from(label)]);

// references/{alpha,beta}/, shots-ref/ for every arm and page, and the real captures. Beta has no plan
// and no kit: it is a reference whose arm P has not been built yet.
// The temporary roots, removed when the file's tests are done.
const roots = [];
after(async () => {
  await Promise.all(
    roots.map((root) => rm(root, { recursive: true, force: true })),
  );
});

async function makeRoot() {
  const root = await mkdtemp(join(tmpdir(), 'design-agent-step1-review-'));
  roots.push(root);
  await put(
    root,
    'references/alpha/request.md',
    '# Request\n\nWe sell **tickets**.\n',
  );
  await put(root, 'references/alpha/plan.md', '# Plan\n\n- the home page\n');
  await put(
    root,
    'references/alpha/theme.config.ts',
    "export default { source: '#112233' };\n",
  );
  await put(
    root,
    'references/alpha/kit/DESIGN.md',
    '---\nname: Alpha\ncolors:\n  primary: "#112233"\n---\n# Alpha design\n',
  );
  await put(
    root,
    'references/alpha/kit/design/components.md',
    '# Components\n',
  );
  await put(
    root,
    'references/alpha/kit/design/components/button.md',
    '# Button <b>\n',
  );
  await put(root, 'references/beta/request.md', 'Another request.\n');
  for (const reference of SET.references) {
    for (const page of SET.pages) {
      for (const name of ['desktop', 'mobile'])
        await put(
          root,
          `references/${reference}/shots/${page}/${name}.png`,
          png(`capture ${reference} ${page} ${name}`),
        );
      for (const arm of SET.arms)
        for (const shot of SHOTS)
          await put(
            root,
            `shots-ref/${reference}/${arm}/${page}/${shot}.png`,
            png(`${reference} ${arm} ${page} ${shot}`),
          );
    }
  }
  return root;
}

describe('the plan', () => {
  test('the real set is the three references, the arms P and N and the two pages', () => {
    assert.deepEqual(REVIEW_SET, {
      references: REFERENCES,
      arms: REFERENCE_ARMS,
      pages: REFERENCE_PAGES,
    });
    assert.equal(planReview().sections.length, 6);
    assert.deepEqual(LETTERS, ['A', 'B']);
    assert.deepEqual(
      CRITERIA.map((criterion) => criterion.id),
      ['fit', 'quality'],
    );
  });

  test('is the same for the same seed and differs for another', () => {
    assert.deepEqual(planReview({ set: SET }), planReview({ set: SET }));
    assert.notDeepEqual(
      planReview({ set: SET }),
      planReview({ set: SET, seed: SEED + 1 }),
    );
  });

  test('puts both arms on the letters A and B of every page, and names the images by the seed only', () => {
    const plan = planReview({ set: SET });
    assert.deepEqual(
      plan.sections.map((section) => section.key),
      ['alpha/home', 'alpha/key', 'beta/home', 'beta/key'],
    );
    for (const section of plan.sections) {
      assert.deepEqual(
        section.tiles.map((tile) => tile.letter),
        LETTERS,
      );
      assert.deepEqual(
        section.tiles.map((tile) => tile.arm).sort(),
        [...SET.arms].sort(),
      );
    }
    const key = keyOf(plan);
    assert.deepEqual(Object.keys(key['alpha/home']), LETTERS);
    // Over many seeds both orders occur: the shuffle is not fixed.
    const firsts = new Set();
    for (let seed = 1; seed <= 20; seed++)
      firsts.add(keyOf(planReview({ set: SET, seed }))['alpha/home'].A);
    assert.deepEqual([...firsts].sort(), ['N', 'P']);
    const names = plan.sections.flatMap((section) =>
      section.tiles.flatMap((tile) =>
        tile.rows.flatMap((row) => [row.light.name, row.dark.name]),
      ),
    );
    assert.equal(names.length, 4 * 2 * 2 * 2);
    assert.equal(new Set(names).size, names.length);
    for (const name of names) assert.match(name, /^[0-9a-f]{16}\.png$/);
  });
});

describe('readReference', () => {
  test('reads the request, the plan, the theme config and the kit in order', async () => {
    const root = await makeRoot();
    const alpha = await readReference('alpha', root);
    assert.match(alpha.request, /tickets/);
    assert.match(alpha.plan, /the home page/);
    assert.match(alpha.themeConfig, /#112233/);
    assert.deepEqual(
      alpha.kit.documents.map((document) => document.path),
      ['DESIGN.md', 'design/components.md', 'design/components/button.md'],
    );
    assert.deepEqual(
      alpha.kit.frontMatter.map((entry) => entry.key),
      ['name', 'colors'],
    );
    assert.equal(alpha.kit.documents[0].text.trim(), '# Alpha design');
  });

  test('a reference without plan or kit has none, and one without a request is an error', async () => {
    const root = await makeRoot();
    const beta = await readReference('beta', root);
    assert.equal(beta.plan, null);
    assert.equal(beta.themeConfig, null);
    assert.deepEqual(beta.kit, { frontMatter: [], documents: [] });
    await assert.rejects(
      readReference('gamma', root),
      /no request.md for reference "gamma"/,
    );
  });
});

describe('the generated review directory', () => {
  let root;
  let out;
  let plan;
  let html;
  before(async () => {
    root = await makeRoot();
    out = join(root, 'review-ref');
    plan = planReview({ set: SET });
    const references = {
      alpha: await readReference('alpha', root),
      beta: await readReference('beta', root),
    };
    await writeReview(plan, out, { ...(await readAssets()), references, root });
    html = await readFile(join(out, 'index.html'), 'utf8');
  });

  test('copies every shot and capture byte for byte and nothing else', async () => {
    const expected = new Set();
    for (const section of plan.sections) {
      for (const tile of section.tiles)
        for (const row of tile.rows)
          for (const image of [row.light, row.dark]) {
            expected.add(image.name);
            assert.equal(
              await sha256(join(out, 'img', image.name)),
              await sha256(join(root, image.source)),
            );
            assert.ok(html.includes(`img/${image.name}`));
          }
      for (const capture of section.captures) {
        expected.add(capture.name);
        assert.equal(
          await sha256(join(out, 'img', capture.name)),
          await sha256(join(root, capture.source)),
        );
        assert.ok(html.includes(`img/${capture.name}`));
      }
    }
    assert.deepEqual(new Set(await readdir(join(out, 'img'))), expected);
    assert.doesNotMatch(html, /src="(\/|https?:)/);
  });

  test('the key maps every letter to an arm and the page names no arm and no shot', async () => {
    const key = JSON.parse(await readFile(join(out, 'key.json'), 'utf8'));
    assert.deepEqual(key, keyOf(plan));
    assert.doesNotMatch(
      html,
      /shots-ref|runs-ref|references\/|\bdesktop-(light|dark)\b|\bmobile-(light|dark)\b/,
    );
    assert.doesNotMatch(html, /data-arm|data-variant/);
    assert.equal((html.match(/<select /g) ?? []).length, 4 * 2 * 2);
  });

  test('shows the reference unrated beside the options, in each row of each page', () => {
    assert.equal((html.match(/class="tile reference"/g) ?? []).length, 4 * 2);
    assert.match(html, /Reference \(the real page, not rated\)/);
    // The reference figure holds no select and no comment field.
    for (const figure of html.match(
      /<figure class="tile reference">[\s\S]*?<\/figure>/g,
    ))
      assert.doesNotMatch(figure, /<select|<textarea|data-dark-src/);
  });

  test('has a brand section per reference with the request, the plan, the theme and the kit', () => {
    assert.equal((html.match(/class="brand"/g) ?? []).length, 2);
    const alpha = html.slice(
      html.indexOf('id="alpha-brand"'),
      html.indexOf('id="alpha-home"'),
    );
    assert.match(alpha, /We sell <strong>tickets<\/strong>/);
    assert.match(alpha, /the home page/);
    assert.match(
      alpha,
      /export default \{ source: &#39;#112233&#39;|export default \{ source: '#112233'/,
    );
    assert.match(alpha, /<summary>DESIGN.md<\/summary>/);
    assert.match(alpha, /<summary>design\/components\/button.md<\/summary>/);
    assert.match(alpha, /Button &lt;b&gt;/);
    assert.match(
      alpha,
      /<textarea[^>]*data-scope="brand"[^>]*data-key="alpha\/brand"/,
    );
    const beta = html.slice(
      html.indexOf('id="beta-brand"'),
      html.indexOf('id="beta-home"'),
    );
    assert.match(beta, /Another request/);
    assert.doesNotMatch(
      beta,
      /The shape plan|Theme configuration|<h3>Kit<\/h3>/,
    );
  });

  test('regenerates byte-identically', async () => {
    const before = await sha256(join(out, 'index.html'));
    const keyBefore = await sha256(join(out, 'key.json'));
    const images = await readdir(join(out, 'img'));
    const hashes = await Promise.all(
      images.map((name) => sha256(join(out, 'img', name))),
    );
    const references = {
      alpha: await readReference('alpha', root),
      beta: await readReference('beta', root),
    };
    await writeReview(planReview({ set: SET }), out, {
      ...(await readAssets()),
      references,
      root,
    });
    assert.equal(await sha256(join(out, 'index.html')), before);
    assert.equal(await sha256(join(out, 'key.json')), keyBefore);
    assert.deepEqual(
      await Promise.all(images.map((name) => sha256(join(out, 'img', name)))),
      hashes,
    );
  });

  test('stores under its own id, apart from step 0', () => {
    assert.match(html, new RegExp(`data-review-id="${SEED}"`));
    assert.match(html, new RegExp(`data-storage="${STORAGE}"`));
    assert.notEqual(SEED, 20261202);
    assert.notEqual(STORAGE, 'udixio-design-review-v2');
  });
});

describe('missing and freely named reference captures', () => {
  test('pickCaptures takes the file named mobile for mobile and the first of the others for desktop', () => {
    assert.deepEqual(pickCaptures([]), { desktop: null, mobile: null });
    assert.deepEqual(pickCaptures(['notes.txt']), {
      desktop: null,
      mobile: null,
    });
    assert.deepEqual(pickCaptures(['desktop.png', 'mobile.png']), {
      desktop: 'desktop.png',
      mobile: 'mobile.png',
    });
    assert.deepEqual(pickCaptures(['zeta.png', 'Full Page.PNG']), {
      desktop: 'Full Page.PNG',
      mobile: null,
    });
    assert.deepEqual(pickCaptures(['b.png', 'a.png', 'my-Mobile-shot.png']), {
      desktop: 'a.png',
      mobile: 'my-Mobile-shot.png',
    });
    assert.deepEqual(pickCaptures(['page-desktop.png', 'aaa.png']), {
      desktop: 'page-desktop.png',
      mobile: null,
    });
    assert.deepEqual(pickCaptures(['only-mobile.png']), {
      desktop: null,
      mobile: 'only-mobile.png',
    });
  });

  test('discoverCaptures finds the files of each page, and null where the folder is empty or missing', async () => {
    const root = await makeRoot();
    await rm(join(root, 'references/beta/shots/home'), { recursive: true });
    await put(root, 'references/alpha/shots/key/screenshot.png', png('x'));
    await rm(join(root, 'references/alpha/shots/key/desktop.png'));
    await rm(join(root, 'references/alpha/shots/key/mobile.png'));
    await put(root, 'references/alpha/shots/key/screenshot.png', png('x'));
    const found = await discoverCaptures(SET, root);
    assert.deepEqual(found['alpha/home'], {
      desktop: join('references/alpha/shots/home/desktop.png'),
      mobile: join('references/alpha/shots/home/mobile.png'),
    });
    assert.deepEqual(found['alpha/key'], {
      desktop: join('references/alpha/shots/key/screenshot.png'),
      mobile: null,
    });
    assert.deepEqual(found['beta/home'], { desktop: null, mobile: null });
  });

  test('a missing capture shows the pending text, and the next generation picks the files up', async () => {
    const root = await makeRoot();
    const out = join(root, 'review-ref');
    await rm(join(root, 'references/beta/shots/home'), { recursive: true });
    const references = {
      alpha: await readReference('alpha', root),
      beta: await readReference('beta', root),
    };
    const generate = async () => {
      const captures = await discoverCaptures(SET, root);
      await writeReview(planReview({ set: SET, captures }), out, {
        ...(await readAssets()),
        references,
        root,
      });
      return readFile(join(out, 'index.html'), 'utf8');
    };
    const before = await generate();
    assert.equal((before.match(new RegExp(PENDING_TEXT, 'g')) ?? []).length, 2);
    assert.doesNotMatch(before, /ref-beta-home-/);
    assert.equal((before.match(/class="tile reference"/g) ?? []).length, 4 * 2);
    assert.equal(
      (await readdir(join(out, 'img'))).filter((name) =>
        name.startsWith('ref-beta-home-'),
      ).length,
      0,
    );

    await put(
      root,
      'references/beta/shots/home/full page.png',
      png('supplied'),
    );
    await put(
      root,
      'references/beta/shots/home/phone-mobile.png',
      png('supplied mobile'),
    );
    const after = await generate();
    assert.equal((after.match(new RegExp(PENDING_TEXT, 'g')) ?? []).length, 0);
    assert.equal(
      await sha256(join(out, 'img/ref-beta-home-desktop.png')),
      await sha256(join(root, 'references/beta/shots/home/full page.png')),
    );
    assert.equal(
      await sha256(join(out, 'img/ref-beta-home-mobile.png')),
      await sha256(join(root, 'references/beta/shots/home/phone-mobile.png')),
    );
  });

  test('--pages limits the form to some pages of the set', () => {
    assert.deepEqual(parsePages([]), REFERENCE_PAGES);
    assert.deepEqual(parsePages(['--pages', 'home']), ['home']);
    assert.throws(() => parsePages(['--pages', 'nope']), /unknown pages: nope/);
    assert.throws(() => parsePages(['--pages']), /usage/);
    const plan = planReview({ set: { ...SET, pages: ['home'] } });
    assert.deepEqual(
      plan.sections.map((section) => section.key),
      ['alpha/home', 'beta/home'],
    );
  });
});

describe('a page with a single option', () => {
  const SINGLE = { ...SET, arms: ['P'] };
  let out;
  let html;
  let plan;
  before(async () => {
    const root = await makeRoot();
    out = join(root, 'review-ref');
    plan = planReview({ set: SINGLE });
    const references = {
      alpha: await readReference('alpha', root),
      beta: await readReference('beta', root),
    };
    await writeReview(plan, out, { ...(await readAssets()), references, root });
    html = await readFile(join(out, 'index.html'), 'utf8');
  });

  test('lettering is off the page: the option is just "Option", and the key still maps A to the arm', async () => {
    assert.deepEqual(lettersFor(1), ['A']);
    assert.deepEqual(keyOf(plan)['alpha/home'], { A: 'P' });
    assert.deepEqual(
      JSON.parse(await readFile(join(out, 'key.json'), 'utf8')),
      keyOf(plan),
    );
    assert.doesNotMatch(html, /Option [A-D]\b/);
    assert.match(html, /<th scope="row">Option<\/th>/);
    assert.match(html, /<figcaption>Option<\/figcaption>/);
    assert.match(html, /Rate the option\./);
    assert.equal((html.match(/<select /g) ?? []).length, 4 * 2);
    assert.equal((html.match(/class="tile reference"/g) ?? []).length, 4 * 2);
  });

  test('is rated and exported like a page of two options', async () => {
    const browser = await chromium.launch();
    try {
      const context = await browser.newContext({ acceptDownloads: true });
      const page = await context.newPage();
      await page.goto(pathToFileURL(join(out, 'index.html')).href);
      await page.selectOption(
        'select[data-key="beta/key"][data-criterion="quality"]',
        '4',
      );
      await page.fill('textarea[data-key="beta/key"][data-letter="A"]', 'ok');
      assert.equal(
        await page.textContent('#progress'),
        '1 of 8 ratings complete',
      );
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.click('#download'),
      ]);
      const feedback = JSON.parse(
        await readFile(await download.path(), 'utf8'),
      );
      assert.deepEqual(feedback['beta/key'].quality, { A: 4 });
      assert.deepEqual(feedback['beta/key'].fit, { A: null });
      assert.deepEqual(feedback['beta/key'].comments, { A: 'ok' });
    } finally {
      await browser.close();
    }
  });
});

describe('the page opened from disk', { concurrency: false }, () => {
  let root;
  let page;
  let context;
  let browser;
  before(async () => {
    root = await makeRoot();
    const references = {
      alpha: await readReference('alpha', root),
      beta: await readReference('beta', root),
    };
    await writeReview(planReview({ set: SET }), join(root, 'review-ref'), {
      ...(await readAssets()),
      references,
      root,
    });
    browser = await chromium.launch();
    context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      acceptDownloads: true,
    });
    page = await context.newPage();
    await page.goto(pathToFileURL(join(root, 'review-ref', 'index.html')).href);
    await page.waitForFunction(() =>
      [...document.images].every((image) => image.complete),
    );
  });
  after(async () => {
    await browser?.close();
  });

  test('every image loads, and the dark toggle swaps the options but not the references', async () => {
    const broken = await page.evaluate(
      () =>
        [...document.images].filter(
          (image) => image.getAttribute('src') && image.naturalWidth === 0,
        ).length,
    );
    assert.equal(broken, 0);
    const before = await page.evaluate(() =>
      [...document.querySelectorAll('.tile.reference img')].map((image) =>
        image.getAttribute('src'),
      ),
    );
    const optionBefore = await page
      .locator('.tile:not(.reference) img')
      .first()
      .getAttribute('src');
    await page.click('#dark-toggle');
    assert.equal(await page.locator('html.dark').count(), 1);
    const after = await page.evaluate(() =>
      [...document.querySelectorAll('.tile.reference img')].map((image) =>
        image.getAttribute('src'),
      ),
    );
    assert.deepEqual(after, before);
    assert.notEqual(
      await page
        .locator('.tile:not(.reference) img')
        .first()
        .getAttribute('src'),
      optionBefore,
    );
    await page.click('#dark-toggle');
  });

  test('rates two options from 0 to 10, counts them, keeps them across a reload and exports numbers', async () => {
    const select = (criterion, letter) =>
      `select[data-key="alpha/home"][data-criterion="${criterion}"][data-letter="${letter}"]`;
    // A select offers a dash then 0 to 10, and starts unset.
    assert.deepEqual(
      await page
        .locator(select('fit', 'A') + ' option')
        .evaluateAll((options) => options.map((option) => option.textContent)),
      ['—', ...Array.from({ length: 11 }, (_, rating) => String(rating))],
    );
    assert.equal(await page.inputValue(select('fit', 'A')), '');
    // 0 is a rating, and the two options may share one.
    await page.selectOption(select('fit', 'A'), '0');
    await page.selectOption(select('fit', 'B'), '7');
    await page.selectOption(select('quality', 'A'), '10');
    assert.equal(
      await page.textContent('#progress'),
      '1 of 8 ratings complete',
    );
    await page.selectOption(select('quality', 'B'), '10');
    assert.equal(
      await page.textContent('#progress'),
      '2 of 8 ratings complete',
    );
    await page.fill(
      'textarea[data-key="alpha/home"][data-letter="B"]',
      'B is lively',
    );
    await page.fill('textarea[data-key="alpha/brand"]', 'the kit is fine');
    await page.reload();
    assert.equal(await page.inputValue(select('fit', 'B')), '7');
    assert.equal(await page.inputValue(select('fit', 'A')), '0');
    assert.equal(
      await page.textContent('#progress'),
      '2 of 8 ratings complete',
    );
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.click('#download'),
    ]);
    const feedback = JSON.parse(await readFile(await download.path(), 'utf8'));
    assert.deepEqual(Object.keys(feedback).sort(), [
      'alpha/brand',
      'alpha/home',
      'alpha/key',
      'beta/brand',
      'beta/home',
      'beta/key',
    ]);
    assert.deepEqual(feedback['alpha/home'].fit, { A: 0, B: 7 });
    assert.deepEqual(feedback['alpha/home'].quality, { A: 10, B: 10 });
    assert.deepEqual(feedback['alpha/key'].fit, { A: null, B: null });
    assert.equal(feedback['alpha/home'].comments.B, 'B is lively');
    assert.deepEqual(feedback['alpha/brand'], { note: 'the kit is fine' });
    const keys = await page.evaluate(() => Object.keys(localStorage));
    assert.equal(keys.length, 1);
    assert.ok(keys[0].startsWith(`${STORAGE}:`));
  });

  test('a reference image opens in the lightbox', async () => {
    await page.locator('.tile.reference button.shot').first().click();
    assert.equal(
      await page.evaluate(() => document.getElementById('lightbox').open),
      true,
    );
    assert.match(
      await page.locator('#lightbox img').getAttribute('src'),
      /^img\/ref-alpha-home-desktop\.png$/,
    );
    await page.click('#lightbox button');
  });
});
