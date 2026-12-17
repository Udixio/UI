// The round 2 review form: what it reads (a run's documents, the shots of round 2, the reference captures), what it writes and how the page reads in a browser.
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
import { writeReview } from './review-page.mjs';
import {
  COPY,
  SEED,
  STORAGE,
  planRound2,
  readAssetsR2,
  readRun,
  renderRound2Section,
  renderRunBrand,
} from './review-page-r2.mjs';
import { SEED as SEED_R1, STORAGE as STORAGE_R1 } from './review-page.mjs';

const SET = { references: ['alpha', 'beta'], arms: ['r2'], pages: ['home'] };
const SHOTS = ['desktop-light', 'desktop-dark', 'mobile-light', 'mobile-dark'];
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);
const png = (label) => Buffer.concat([PNG, Buffer.from(label)]);
const sha256 = async (path) =>
  createHash('sha256')
    .update(await readFile(path))
    .digest('hex');

const roots = [];
after(async () => {
  await Promise.all(
    roots.map((root) => rm(root, { recursive: true, force: true })),
  );
});

async function put(root, path, content) {
  const full = join(root, path);
  await mkdir(join(full, '..'), { recursive: true });
  await writeFile(full, content);
}

// Two references. Alpha has every document and a reference capture; beta has only the instruction and the
// new shots: no reference capture. Alpha also has round 1's shots, which the page no longer shows.
async function makeRoot() {
  const root = await mkdtemp(join(tmpdir(), 'design-agent-step1-r2-'));
  roots.push(root);
  const run = 'runs-r2/alpha/home/';
  await put(root, run + 'instruction.md', 'Make the **home** page.\n');
  await put(root, run + 'conversation.md', '# Conversation\n\n- hello\n');
  await put(root, run + 'plan.md', '# Plan\n\n- hero\n');
  await put(
    root,
    run + 'theme.config.ts',
    "export default { source: '#112233' };\n",
  );
  await put(
    root,
    run + 'DESIGN.md',
    '---\nname: Alpha\ncolors:\n  primary: "#112233"\n---\n# Alpha design\n',
  );
  await put(root, run + 'design/components.md', '# Components\n');
  await put(root, run + 'design/components/button.md', '# Button\n');
  await put(root, run + 'design/components/card.md', '# Card\n');
  await put(root, run + 'design/components/notes.txt', 'not markdown\n');
  await put(root, run + 'to-user.md', 'Done, <enjoy>.\n');
  await put(root, run + 'verification.md', 'internal\n');
  await put(root, 'runs-r2/beta/home/instruction.md', 'Another instruction.\n');
  for (const reference of SET.references)
    for (const shot of SHOTS)
      await put(
        root,
        `shots-r2/${reference}/home/${shot}.png`,
        png(`r2 ${reference} ${shot}`),
      );
  for (const row of ['desktop', 'mobile']) {
    await put(
      root,
      `references/alpha/shots/home/${row}.png`,
      png(`ref alpha ${row}`),
    );
    await put(
      root,
      `shots-ref/alpha/P/home/${row}-light.png`,
      png(`prev alpha ${row}`),
    );
  }
  return root;
}

async function generate(root) {
  const out = join(root, 'review-r2');
  const references = {
    alpha: await readRun('alpha', root),
    beta: await readRun('beta', root),
  };
  const plan = await planRound2({ root, set: SET });
  await writeReview(plan, out, {
    ...(await readAssetsR2()),
    references,
    root,
    seed: SEED,
    storage: STORAGE,
    copy: COPY,
    brand: renderRunBrand,
    screen: renderRound2Section,
  });
  return { out, plan, html: await readFile(join(out, 'index.html'), 'utf8') };
}

describe('readRun', () => {
  test('reads the documents in order, with the components after components.md and the front matter apart', async () => {
    const run = await readRun('alpha', await makeRoot());
    assert.deepEqual(
      run.documents.map((document) => document.path),
      [
        'instruction.md',
        'conversation.md',
        'plan.md',
        'theme.config.ts',
        'DESIGN.md',
        'design/components.md',
        'design/components/button.md',
        'design/components/card.md',
        'to-user.md',
      ],
    );
    assert.equal(run.documents[3].kind, 'code');
    const design = run.documents[4];
    assert.deepEqual(
      design.frontMatter.map((entry) => entry.key),
      ['name', 'colors'],
    );
    assert.equal(design.text.trim(), '# Alpha design');
  });

  test('skips what the run does not have and needs the instruction', async () => {
    const root = await makeRoot();
    const beta = await readRun('beta', root);
    assert.deepEqual(
      beta.documents.map((document) => document.path),
      ['instruction.md'],
    );
    await assert.rejects(
      readRun('gamma', root),
      /no instruction.md for reference "gamma"/,
    );
  });
});

describe('the generated form', () => {
  let root;
  let out;
  let plan;
  let html;
  before(async () => {
    root = await makeRoot();
    ({ out, plan, html } = await generate(root));
  });

  test('has one option per page, rated 0 to 10 for fit and quality', () => {
    assert.deepEqual(
      plan.sections.map((section) => section.key),
      ['alpha/home', 'beta/home'],
    );
    assert.equal((html.match(/<select /g) ?? []).length, 2 * 2);
    assert.doesNotMatch(html, /Option [A-D]\b/);
    assert.equal(
      (html.match(/<h3 class="to-rate-title">Page à noter<\/h3>/g) ?? [])
        .length,
      2,
    );
    assert.doesNotMatch(html, /<th scope="row">|<table/);
    assert.match(html, /data-letters="A"/);
    assert.match(html, /data-rating-max="10"/);
    assert.match(html, /<title>Round 2: feedback on the home pages<\/title>/);
    assert.equal((html.match(/<textarea/g) ?? []).length, 2 * (1 + 1) + 2);
  });

  test('shows the page to rate first with its controls beside it, then the original site apart and unrated', () => {
    for (const key of ['alpha-home', 'beta-home']) {
      const section = html.slice(html.indexOf(`id="${key}"`));
      const end = section.indexOf('</section>');
      const body = section.slice(0, end);
      const rate = body.indexOf('Page à noter');
      const controls = body.indexOf('class="rating-panel"');
      const origin = body.indexOf(
        "Site d'origine (pour comparaison, à ne pas noter)",
      );
      assert.ok(rate > 0 && rate < controls && controls < origin);
      // The ratings are in the block to rate, none in the original site's block.
      const originBlock = body.slice(body.indexOf('<aside'));
      assert.doesNotMatch(originBlock, /<select|<textarea|data-dark-src/);
      assert.equal((body.match(/<select /g) ?? []).length, 2);
    }
    assert.equal((html.match(/class="tile reference"/g) ?? []).length, 2 * 2);
    // Beta has no capture: a pending text per row. Nothing is left of the previous round.
    assert.equal((html.match(/Capture de référence à venir/g) ?? []).length, 2);
    assert.doesNotMatch(html, /Tour précédent|prev-|shots-ref/i);
    for (const figure of html.match(
      /<figure class="tile reference">[\s\S]*?<\/figure>/g,
    ))
      assert.doesNotMatch(figure, /<select|<textarea|data-dark-src/);
  });

  test('lists the files of each brand section collapsed, the instruction open', () => {
    const alpha = html.slice(
      html.indexOf('id="alpha-brand"'),
      html.indexOf('id="alpha-home"'),
    );
    const summaries = [
      ...alpha.matchAll(
        /<details class="doc"( open)?>\s*<summary>([^<]+)<\/summary>/g,
      ),
    ];
    assert.deepEqual(
      summaries.map((match) => [match[2], Boolean(match[1])]),
      [
        ['instruction.md', true],
        ['conversation.md', false],
        ['plan.md', false],
        ['theme.config.ts', false],
        ['DESIGN.md', false],
        ['design/components.md', false],
        ['design/components/button.md', false],
        ['design/components/card.md', false],
        ['to-user.md', false],
      ],
    );
    assert.match(alpha, /Done, &lt;enjoy&gt;/);
    assert.match(alpha, /<dt>colors<\/dt>/);
    assert.match(
      alpha,
      /<textarea[^>]*data-scope="brand"[^>]*data-key="alpha\/brand"/,
    );
    assert.doesNotMatch(alpha, /verification|internal/);
  });

  test('copies the shots and the reference captures byte for byte', async () => {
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
          }
      for (const panel of section.captures)
        if (panel.source !== null) {
          expected.add(panel.name);
          assert.equal(
            await sha256(join(out, 'img', panel.name)),
            await sha256(join(root, panel.source)),
          );
        }
    }
    assert.equal(expected.size, 2 * 4 + 2);
    assert.deepEqual(new Set(await readdir(join(out, 'img'))), expected);
    assert.doesNotMatch(html, /shots-r2|shots-ref|runs-r2/);
    assert.ok(
      !(await readdir(join(out, 'img'))).some((name) =>
        name.startsWith('prev-'),
      ),
    );
  });

  test('uses its own seed and storage, apart from round 1', () => {
    assert.notEqual(SEED, SEED_R1);
    assert.notEqual(STORAGE, STORAGE_R1);
    assert.match(html, new RegExp(`data-review-id="${SEED}"`));
    assert.match(html, new RegExp(`data-storage="${STORAGE}"`));
  });

  test('picks up a reference capture that appears later', async () => {
    await put(root, 'references/beta/shots/home/anything.png', png('ref beta'));
    await put(
      root,
      'references/beta/shots/home/phone-mobile.png',
      png('ref beta mobile'),
    );
    const regenerated = (await generate(root)).html;
    assert.doesNotMatch(regenerated, /Capture de référence à venir/);
  });
});

describe('the page opened from disk', () => {
  test('rates the option, keeps it and exports numbers', async () => {
    const { out } = await generate(await makeRoot());
    const browser = await chromium.launch();
    try {
      const context = await browser.newContext({ acceptDownloads: true });
      const page = await context.newPage();
      await page.goto(pathToFileURL(join(out, 'index.html')).href);
      await page.waitForFunction(() =>
        [...document.images].every((image) => image.complete),
      );
      assert.equal(
        await page.evaluate(
          () =>
            [...document.images].filter(
              (i) => i.getAttribute('src') && i.naturalWidth === 0,
            ).length,
        ),
        0,
      );
      // The page to rate is above the original site, and its controls sit beside its shots.
      const boxes = await page.evaluate(() => {
        const box = (selector) => {
          const { x, y, width, height } = document
            .querySelector(`#alpha-home ${selector}`)
            .getBoundingClientRect();
          return { x, y, width, height };
        };
        return {
          shots: box('.to-rate-shots'),
          controls: box('.rating-panel'),
          origin: box('.origin'),
        };
      });
      assert.ok(boxes.controls.x >= boxes.shots.x + boxes.shots.width);
      assert.ok(boxes.origin.y >= boxes.shots.y + boxes.shots.height);
      assert.ok(boxes.origin.width < boxes.shots.width + boxes.controls.width);
      await page.selectOption(
        'select[data-key="alpha/home"][data-criterion="fit"]',
        '8',
      );
      await page.selectOption(
        'select[data-key="alpha/home"][data-criterion="quality"]',
        '0',
      );
      await page.fill(
        'textarea[data-key="alpha/home"]:not([data-letter])',
        'overall',
      );
      await page.fill('textarea[data-key="alpha/brand"]', 'brand note');
      assert.equal(
        await page.textContent('#progress'),
        '2 of 4 ratings complete',
      );
      await page.reload();
      assert.equal(
        await page.inputValue(
          'select[data-key="alpha/home"][data-criterion="quality"]',
        ),
        '0',
      );
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.click('#download'),
      ]);
      const feedback = JSON.parse(
        await readFile(await download.path(), 'utf8'),
      );
      assert.deepEqual(feedback['alpha/home'].fit, { A: 8 });
      assert.deepEqual(feedback['alpha/home'].quality, { A: 0 });
      assert.equal(feedback['alpha/home'].note, 'overall');
      assert.deepEqual(feedback['alpha/brand'], { note: 'brand note' });
    } finally {
      await browser.close();
    }
  });
});
