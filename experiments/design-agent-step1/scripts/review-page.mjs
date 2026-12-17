// The blind review page of the reference set. For each reference and page it shows the two options (the
// arms P and N), labelled A and B in a seeded random order, beside the real page captured from the
// reference, which is not rated. Each reference starts with its brand section: the client's request, the
// shape plan, the theme and the kit the arm P built from, and a comment box. It writes review-ref/index.html
// (self-contained apart from the images), review-ref/key.json (the arm of each letter, never shown on the
// page) and review-ref/img/ (copies of the shots under names derived from the seed, so the image URLs
// reveal no arm; the reference captures keep a name of their own: they are not an option). The output
// depends only on the seed and the files read, so running it again gives the same files.
// Run: node scripts/review-page.mjs.
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  capitalize,
  createRandom,
  escapeHtml,
  renderFrontMatter,
  renderMarkdown,
  shuffle,
} from '../../design-agent-step0/scripts/review-page.mjs';
import {
  REFERENCES,
  REFERENCE_ARMS,
  REFERENCE_PAGES,
  REFERENCE_SHOTS_DIR,
  ROOT,
  STEP0_ROOT,
} from './experiment.mjs';
import { discoverCaptures, readReference } from './review-reference.mjs';

// The seed and the storage of this page are not step 0's: the two pages never share what a reviewer typed.
export const SEED = 20261203;
export const STORAGE = 'udixio-design-review-ref-v2';
// The options of a page are lettered A, B, ... in a random order; a page with one option has no letters
// on the page (its option is just "Option"), and its key still maps A to the arm.
const ALL_LETTERS = ['A', 'B', 'C', 'D'];
export const lettersFor = (count) => ALL_LETTERS.slice(0, count);
export const LETTERS = lettersFor(REFERENCE_ARMS.length);
// Each option is rated for each criterion with a whole number from RATING_MIN to RATING_MAX.
export const RATING_MIN = 0;
export const RATING_MAX = 10;
export const CRITERIA = [
  { id: 'fit', label: "Fits the client's request" },
  { id: 'quality', label: 'Quality' },
];
export const ROWS = [
  { label: 'desktop', light: 'desktop-light', dark: 'desktop-dark' },
  { label: 'mobile', light: 'mobile-light', dark: 'mobile-dark' },
];
const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const PAGE_ASSETS = join(SCRIPT_DIR, 'review-page');
const STEP0_ASSETS = join(STEP0_ROOT, 'scripts', 'review-page');
export const REVIEW_DIR = join(ROOT, 'review-ref');

// The set the page is about: what the arms and pages are, and where their shots are.
export const REVIEW_SET = {
  references: REFERENCES,
  arms: REFERENCE_ARMS,
  pages: REFERENCE_PAGES,
};

// Shown in place of a reference capture that is not there yet (the page is in French for its reader).
export const PENDING_TEXT = 'Capture de référence à venir';

const sectionKey = (reference, page) => `${reference}/${page}`;
export const sectionId = (reference, page) => `${reference}-${page}`;

// The path, relative to the experiment root, of an arm's shot and of a reference's capture.
const shotSource = (reference, arm, page, shot) =>
  join('shots-ref', reference, arm, page, `${shot}.png`);
// The capture of a row when nothing was looked for: references/<ref>/shots/<page>/<row>.png.
const defaultCaptureSource = (reference, page, name) =>
  join('references', reference, REFERENCE_SHOTS_DIR, page, `${name}.png`);
const captureImage = (reference, page, name) =>
  `ref-${reference}-${page}-${name}.png`;

// Shuffles the arms of each page onto the letters (arms: one or more) and names every image. The random sequence is
// consumed in a fixed order (references, then pages), so one seed gives one plan.
// captures says where the real captures are: by section key, the source of each row's capture
// (relative to the root) or null for one that is not there yet (see discoverCaptures).
// shotsOf(reference, arm, page, shot) is the source of an option's shot, round 1's by default.
export function planReview({
  seed = SEED,
  set = REVIEW_SET,
  captures = null,
  shotsOf = shotSource,
} = {}) {
  const random = createRandom(seed);
  const names = new Set();
  const drawName = () => {
    const hex = () =>
      Math.floor(random() * 2 ** 32)
        .toString(16)
        .padStart(8, '0');
    for (;;) {
      const name = `${hex()}${hex()}.png`;
      if (!names.has(name)) {
        names.add(name);
        return name;
      }
    }
  };
  const sections = [];
  for (const reference of set.references) {
    for (const page of set.pages) {
      const order = shuffle(set.arms, random);
      const tiles = lettersFor(order.length).map((letter, index) => ({
        letter,
        arm: order[index],
        rows: ROWS.map((row) => ({
          label: row.label,
          light: {
            name: drawName(),
            source: shotsOf(reference, order[index], page, row.light),
          },
          dark: {
            name: drawName(),
            source: shotsOf(reference, order[index], page, row.dark),
          },
        })),
      }));
      sections.push({
        reference,
        page,
        key: sectionKey(reference, page),
        tiles,
        captures: ROWS.map((row) => ({
          label: row.label,
          name: captureImage(reference, page, row.label),
          source: captures
            ? (captures[sectionKey(reference, page)]?.[row.label] ?? null)
            : defaultCaptureSource(reference, page, row.label),
        })),
      });
    }
  }
  return { sections };
}

export function keyOf(plan) {
  return Object.fromEntries(
    plan.sections.map((section) => [
      section.key,
      Object.fromEntries(section.tiles.map((tile) => [tile.letter, tile.arm])),
    ]),
  );
}

// "Option A" among several options, "Option" alone.
const optionLabel = (letter, count) =>
  count === 1 ? 'Option' : `Option ${letter}`;

function renderTile(tile, row, count) {
  const label = optionLabel(tile.letter, count);
  const shots = tile.rows.find((entry) => entry.label === row);
  return `<figure class="tile">
          <button class="shot" type="button" aria-label="Enlarge ${label.toLowerCase()}, ${row}">
            <img src="img/${shots.light.name}" data-light-src="img/${shots.light.name}" data-dark-src="img/${shots.dark.name}" alt="${label}, ${row} screenshot">
          </button>
          <figcaption>${label}</figcaption>
        </figure>`;
}

// The real page, light only, with no letter and no rating; a text where its capture is missing. It opens
// in the lightbox. The caption is the reference's by default.
export function renderCapture(
  section,
  row,
  caption = 'Reference (the real page, not rated)',
) {
  const capture = section.captures.find((entry) => entry.label === row);
  const title = `${capitalize(section.reference)}, ${section.page}`;
  const body =
    capture.source === null
      ? `<p class="pending">${PENDING_TEXT}</p>`
      : `<button class="shot" type="button" aria-label="Enlarge the reference, ${row}">
            <img src="img/${capture.name}" alt="Reference page, ${escapeHtml(title)}, ${row}, light">
          </button>`;
  return `<figure class="tile reference">
          ${body}
          <figcaption>${caption}</figcaption>
        </figure>`;
}

// The options of a rating select: an empty one, then RATING_MIN to RATING_MAX.
export const ratingOptions = () => [
  '<option value="">—</option>',
  ...Array.from({ length: RATING_MAX - RATING_MIN + 1 }, (_, index) => {
    const rating = RATING_MIN + index;
    return `<option value="${rating}">${rating}</option>`;
  }),
];

function renderRatings(section) {
  const options = ratingOptions();
  const count = section.tiles.length;
  const cells = (letter, label) =>
    CRITERIA.map(
      (criterion) =>
        `<td><select data-key="${section.key}" data-criterion="${criterion.id}" data-letter="${letter}" aria-label="${escapeHtml(criterion.label)}, ${label.toLowerCase()}">${options.join('')}</select></td>`,
    ).join('\n              ');
  const rows = section.tiles.map(({ letter }) => {
    const label = optionLabel(letter, count);
    return `<tr>
              <th scope="row">${label}</th>
              ${cells(letter, label)}
              <td><textarea rows="2" data-key="${section.key}" data-letter="${letter}" aria-label="Comment on ${label.toLowerCase()}"></textarea></td>
            </tr>`;
  });
  return `<table class="ranking-table">
          <thead>
            <tr>
              <th scope="col">Option</th>
              ${CRITERIA.map((criterion) => `<th scope="col">${escapeHtml(criterion.label)}</th>`).join('\n              ')}
              <th scope="col">Comment</th>
            </tr>
          </thead>
          <tbody>
            ${rows.join('\n            ')}
          </tbody>
        </table>
        <label class="note-field">Comment on this page
          <textarea rows="3" data-key="${section.key}"></textarea>
        </label>`;
}

// A file of the page's brand section, collapsed unless open; a front matter (the key/value outline of a
// DESIGN.md) comes before its text.
export function renderDocument({ path, kind, text, frontMatter = [] }, open) {
  const body =
    kind === 'markdown'
      ? `<div class="brief">
            ${renderMarkdown(text)}
          </div>`
      : `<pre class="config"><code>${escapeHtml(text)}</code></pre>`;
  return `<details class="doc"${open ? ' open' : ''}>
          <summary>${escapeHtml(path)}</summary>${frontMatter.length > 0 ? `\n          ${renderFrontMatter(frontMatter)}` : ''}
          ${body}
        </details>`;
}

// What a reference's pages were built for: the client's request, the shape plan, the theme and the kit
// of the arm P, then a field for the reviewer's comment on all of it.
export function renderBrand({ reference, request, plan, themeConfig, kit }) {
  const id = `${reference}-brand`;
  const parts = [
    `<h3>The client's request</h3>
      <div class="brief">
        ${renderMarkdown(request)}
      </div>`,
  ];
  if (plan !== null)
    parts.push(`<h3>The shape plan</h3>
      <div class="brief">
        ${renderMarkdown(plan)}
      </div>`);
  if (themeConfig !== null)
    parts.push(`<h3>Theme configuration</h3>
      <pre class="config"><code>${escapeHtml(themeConfig)}</code></pre>`);
  if (kit.documents.length > 0)
    parts.push(`<h3>Kit</h3>
      ${kit.frontMatter.length > 0 ? renderFrontMatter(kit.frontMatter) : ''}
      ${kit.documents.map((document, index) => renderDocument(document, index === 0)).join('\n        ')}`);
  return `<section class="brand" id="${id}" aria-labelledby="${id}-title">
      <h2 id="${id}-title">${escapeHtml(`${capitalize(reference)} · brief and brand`)}</h2>
      <p class="lede">What the pages below were built for, and what the arm P built them from. The arm N had the request only.</p>
      ${parts.join('\n      ')}
      <h3>Your feedback</h3>
      <label class="note-field">Comment on this brand
        <textarea rows="4" data-scope="brand" data-key="${reference}/brand"></textarea>
      </label>
    </section>`;
}

function renderSection(section) {
  const id = sectionId(section.reference, section.page);
  const title = `${capitalize(section.reference)} · ${section.page}`;
  const rows = ROWS.map(
    (row) => `<h3>${capitalize(row.label)}</h3>
        <div class="shots ${row.label}">
          ${[renderCapture(section, row.label), ...section.tiles.map((tile) => renderTile(tile, row.label, section.tiles.length))].join('\n          ')}
        </div>`,
  ).join('\n        ');
  return `<section class="screen" id="${id}" aria-labelledby="${id}-title">
      <h2 id="${id}-title">${escapeHtml(title)}</h2>
      <p class="reference-note">The dashed capture is the real page, for comparison only. Rate ${section.tiles.length === 1 ? 'the option' : 'the options'}.</p>
      ${rows}
      <h3>Your feedback</h3>
      <div class="rankings">
        ${renderRatings(section)}
      </div>
    </section>`;
}

// The whole page. copy, storage, brand and screen are what another page of the same kind changes: its texts
// (title, intro), its storage prefix and the renderers of a reference's brand section and of a page's section.
export function renderPage(
  plan,
  {
    css,
    script,
    references,
    seed = SEED,
    storage = STORAGE,
    copy = null,
    brand = renderBrand,
    screen = renderSection,
  },
) {
  const total = plan.sections.length * CRITERIA.length;
  const optionCount = Math.max(...plan.sections.map((s) => s.tiles.length));
  const optionsText =
    optionCount === 1
      ? 'one option'
      : `${optionCount} options, ${lettersFor(optionCount).join(', ')}, in a random order`;
  const referenceIds = [...new Set(plan.sections.map((s) => s.reference))];
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${copy?.title ?? 'Blind comparison against the references'}</title>
    <style>
${css}
    </style>
  </head>
  <body data-review-id="${seed}" data-letters="${lettersFor(optionCount).join(',')}" data-rating-min="${RATING_MIN}" data-rating-max="${RATING_MAX}" data-criteria="${CRITERIA.map((criterion) => criterion.id).join(',')}" data-storage="${storage}">
    <header>
      <h1>${copy?.title ?? 'Blind comparison against the references'}</h1>
      <p class="intro">${copy?.intro ?? `Each reference starts with what its pages were built for: the client's request, the shape plan, and the theme and kit of the option. You can comment on it. Then each page shows the real page of the reference (dashed, light only, not rated) beside ${optionsText}. For each page, rate each option from ${RATING_MIN} to ${RATING_MAX} for how well it fits the client's request, and for its quality, ${RATING_MAX} being the best. Options may share a rating, and a comment on an option or on the whole page is always welcome. Everything is saved in this browser; download the ratings when you are done.`}</p>
      <div class="controls">
        <button type="button" id="dark-toggle" aria-pressed="false">Dark shots</button>
        <button type="button" id="download">Download ratings</button>
        <p id="progress" role="status">0 of ${total} ratings complete</p>
      </div>
      <noscript><p>This page needs JavaScript for the ratings.</p></noscript>
    </header>
    <main>
      ${referenceIds
        .map((reference) =>
          [
            brand(references[reference]),
            ...plan.sections
              .filter((section) => section.reference === reference)
              .map((section) => screen(section)),
          ].join('\n\n      '),
        )
        .join('\n\n      ')}
    </main>
    <dialog id="lightbox" class="lightbox">
      <form method="dialog"><button type="submit">Close</button></form>
      <img alt="">
    </dialog>
    <script>
${script}
    </script>
  </body>
</html>
`;
}

// Writes the page, the key and the images into outDir, replacing whatever an earlier run left there.
// The shots are read under root.
export async function writeReview(
  plan,
  outDir,
  { css, script, references, root = ROOT, seed = SEED, ...pageOptions },
) {
  const imageDir = join(outDir, 'img');
  await rm(imageDir, { recursive: true, force: true });
  await mkdir(imageDir, { recursive: true });
  for (const section of plan.sections) {
    for (const tile of section.tiles)
      for (const row of tile.rows)
        for (const image of [row.light, row.dark])
          await copyFile(join(root, image.source), join(imageDir, image.name));
    for (const capture of section.captures)
      if (capture.source !== null)
        await copyFile(
          join(root, capture.source),
          join(imageDir, capture.name),
        );
  }
  await writeFile(
    join(outDir, 'index.html'),
    renderPage(plan, { css, script, references, seed, ...pageOptions }),
  );
  await writeFile(
    join(outDir, 'key.json'),
    `${JSON.stringify(keyOf(plan), null, 2)}\n`,
  );
}

// The style of the page: step 0's, then what the reference page adds.
export async function readAssets() {
  const [stepCss, css, script] = await Promise.all([
    readFile(join(STEP0_ASSETS, 'page.css'), 'utf8'),
    readFile(join(PAGE_ASSETS, 'page.css'), 'utf8'),
    readFile(join(PAGE_ASSETS, 'page.js'), 'utf8'),
  ]);
  return { css: `${stepCss}\n${css}`, script };
}

// The command line: --pages <a,b> limits the form to some pages of the set (all by default).
export function parsePages(argv) {
  if (argv.length === 0) return REFERENCE_PAGES;
  const [flag, value] = argv;
  if (argv.length !== 2 || flag !== '--pages' || !value)
    throw new Error('usage: node scripts/review-page.mjs [--pages <home,key>]');
  const pages = value.split(',');
  const unknown = pages.filter((page) => !REFERENCE_PAGES.includes(page));
  if (unknown.length > 0)
    throw new Error(`unknown pages: ${unknown.join(', ')}`);
  return pages;
}

async function main() {
  let pages;
  try {
    pages = parsePages(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exit(2);
  }
  const set = { ...REVIEW_SET, pages };
  const references = Object.fromEntries(
    await Promise.all(
      REFERENCES.map(async (reference) => [
        reference,
        await readReference(reference),
      ]),
    ),
  );
  const captures = await discoverCaptures(set);
  await writeReview(planReview({ set, captures }), REVIEW_DIR, {
    ...(await readAssets()),
    references,
  });
  console.log(join(REVIEW_DIR, 'index.html'));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
