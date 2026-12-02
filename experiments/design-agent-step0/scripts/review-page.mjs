// The blind comparison page of the design-agent experiment. For each brand and screen it shows the
// brief's screen paragraph and the four kit variants' shots, labelled A to D in a seeded random
// order. It writes review/index.html (self-contained apart from the images), review/key.json (the
// letter of each variant, never shown on the page) and review/img/ (copies of the shots under names
// derived from the seed, so the image URLs reveal no variant). The output depends only on the seed
// and the briefs, so running it again gives the same files. Run: node scripts/review-page.mjs.
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EXPERIMENT_ROOT } from './new-run.mjs';
import { readBrand } from './review-brand.mjs';

export const SEED = 20261202;
export const BRANDS = ['brindille', 'halde'];
export const VARIANTS = ['v1', 'v2', 'v3', 'v4'];
export const LETTERS = ['A', 'B', 'C', 'D'];
const ROWS = [
  { label: 'desktop', light: 'desktop-light', dark: 'desktop-dark' },
  { label: 'mobile', light: 'mobile-light', dark: 'mobile-dark' },
];
// The brand's theme specimen, shot once per brand (any variant's capture is the same page).
const SPECIMEN_VARIANT = 'v1';
const SPECIMEN = {
  desktop: [
    { name: 'desktop-light', label: 'Light' },
    { name: 'desktop-dark', label: 'Dark' },
  ],
  mobile: [
    { name: 'mobile-light', label: 'Light' },
    { name: 'mobile-dark', label: 'Dark' },
  ],
};
const CRITERIA = [
  { id: 'fit', label: 'Fits the brief' },
  { id: 'quality', label: 'Quality' },
];
const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const PAGE_ASSETS = join(SCRIPT_DIR, 'review-page');
export const REVIEW_DIR = join(EXPERIMENT_ROOT, 'review');

// mulberry32: a small seeded generator, the same sequence for the same seed on every platform.
export function createRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(items, random) {
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

// The screen ids of a brief, in the order its "### Screen: `id`" headings give.
export function screenIds(markdown) {
  return [...markdown.matchAll(/^### Screen: `([^`]+)`/gm)].map(
    (match) => match[1],
  );
}

// The body of one screen's section: the lines between its heading and the next heading.
export function extractScreen(markdown, id) {
  const lines = markdown.split('\n');
  const start = lines.indexOf('### Screen: `' + id + '`');
  if (start === -1) throw new Error(`no screen "${id}" in the brief`);
  const next = lines.findIndex(
    (line, index) => index > start && /^#{1,3} /.test(line),
  );
  return lines
    .slice(start + 1, next === -1 ? undefined : next)
    .join('\n')
    .trim();
}

export function escapeHtml(text) {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

// Inline markup of the brief: `code` and **strong**. The text is escaped first.
function inline(text) {
  return escapeHtml(text)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
}

const LIST_ITEM = /^(\s*)(-|\d+\.) (.*)$/;
const HEADING = /^(#{1,3}) (.*)$/;

// A list starting at lines[start]; items indented under an item nest inside it.
function renderList(lines, start) {
  const base = LIST_ITEM.exec(lines[start])[1].length;
  const ordered = /\d/.test(LIST_ITEM.exec(lines[start])[2]);
  const items = [];
  let index = start;
  while (index < lines.length) {
    const item = LIST_ITEM.exec(lines[index]);
    if (!item || item[1].length !== base) break;
    index += 1;
    let nested = '';
    const child = index < lines.length ? LIST_ITEM.exec(lines[index]) : null;
    if (child && child[1].length > base) {
      const list = renderList(lines, index);
      nested = list.html;
      index = list.next;
    }
    items.push(`<li>${inline(item[3])}${nested}</li>`);
  }
  const tag = ordered ? 'ol' : 'ul';
  return { html: `<${tag}>${items.join('')}</${tag}>`, next: index };
}

// A pipe table: the first row is the header, the second the separator.
function renderTable(lines) {
  const cells = (line) =>
    line
      .trim()
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split('|')
      .map((cell) => cell.trim());
  const [header, , ...body] = lines.map(cells);
  const row = (tag, values) =>
    `<tr>${values.map((value) => `<${tag}>${inline(value)}</${tag}>`).join('')}</tr>`;
  return `<table><thead>${row('th', header)}</thead><tbody>${body.map((values) => row('td', values)).join('')}</tbody></table>`;
}

// The markdown of the briefs and the brand kit as HTML: headings, paragraphs, nested lists and pipe
// tables, the constructs they use. A heading is rendered one level below the page's own (# is h4), so
// that a document never outranks the section it sits in.
export function renderMarkdown(markdown) {
  const lines = markdown.split('\n');
  const blocks = [];
  let index = 0;
  while (index < lines.length) {
    const line = lines[index];
    const heading = HEADING.exec(line);
    if (line.trim() === '') {
      index += 1;
    } else if (heading) {
      const level = heading[1].length + 3;
      blocks.push(`<h${level}>${inline(heading[2])}</h${level}>`);
      index += 1;
    } else if (LIST_ITEM.test(line)) {
      const list = renderList(lines, index);
      blocks.push(list.html);
      index = list.next;
    } else if (line.trim().startsWith('|')) {
      const rows = [];
      while (index < lines.length && lines[index].trim().startsWith('|'))
        rows.push(lines[index++]);
      blocks.push(renderTable(rows));
    } else {
      const paragraph = [];
      while (
        index < lines.length &&
        lines[index].trim() !== '' &&
        !LIST_ITEM.test(lines[index]) &&
        !HEADING.test(lines[index]) &&
        !lines[index].trim().startsWith('|')
      ) {
        paragraph.push(lines[index++].trim());
      }
      blocks.push(`<p>${inline(paragraph.join(' '))}</p>`);
    }
  }
  return blocks.join('\n');
}

// The shot's path relative to the experiment root.
function shotSource(brand, variant, screen, shot) {
  return join('shots', brand, variant, screen, `${shot}.png`);
}

// Shuffles the variants of each screen onto the letters and names every image. The random sequence
// is consumed in a fixed order (brands, then screens in brief order), so one seed gives one plan.
export function planReview({ seed = SEED, briefs }) {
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
  const screens = [];
  for (const brand of BRANDS) {
    for (const screen of screenIds(briefs[brand])) {
      const order = shuffle(VARIANTS, random);
      const tiles = LETTERS.map((letter, index) => ({
        letter,
        variant: order[index],
        rows: ROWS.map((row) => ({
          label: row.label,
          light: {
            name: drawName(),
            source: shotSource(brand, order[index], screen, row.light),
          },
          dark: {
            name: drawName(),
            source: shotSource(brand, order[index], screen, row.dark),
          },
        })),
      }));
      screens.push({
        brand,
        screen,
        key: `${brand}/${screen}`,
        brief: extractScreen(briefs[brand], screen),
        tiles,
      });
    }
  }
  return { screens };
}

export function keyOf(plan) {
  return Object.fromEntries(
    plan.screens.map((screen) => [
      screen.key,
      Object.fromEntries(
        screen.tiles.map((tile) => [tile.letter, tile.variant]),
      ),
    ]),
  );
}

function capitalize(text) {
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
}

function renderTile(tile, row) {
  const shots = tile.rows.find((entry) => entry.label === row);
  const alt = `Option ${tile.letter}, ${row} screenshot`;
  return `<figure class="tile">
          <button class="shot" type="button" aria-label="Enlarge option ${tile.letter}, ${row}">
            <img src="img/${shots.light.name}" data-light-src="img/${shots.light.name}" data-dark-src="img/${shots.dark.name}" alt="${alt}">
          </button>
          <figcaption>Option ${tile.letter}</figcaption>
        </figure>`;
}

function renderRankings(screen) {
  const options = [
    '<option value="">—</option>',
    ...LETTERS.map(
      (_, index) => `<option value="${index + 1}">${index + 1}</option>`,
    ),
  ];
  const cells = (letter) =>
    CRITERIA.map(
      (criterion) =>
        `<td><select data-key="${screen.key}" data-criterion="${criterion.id}" data-letter="${letter}" aria-label="${criterion.label}, option ${letter}">${options.join('')}</select></td>`,
    ).join('\n              ');
  const rows = LETTERS.map(
    (letter) => `<tr>
              <th scope="row">Option ${letter}</th>
              ${cells(letter)}
              <td><textarea rows="2" data-key="${screen.key}" data-letter="${letter}" aria-label="Comment on option ${letter}"></textarea></td>
            </tr>`,
  );
  return `<table class="ranking-table">
          <thead>
            <tr>
              <th scope="col">Option</th>
              ${CRITERIA.map((criterion) => `<th scope="col">${criterion.label}</th>`).join('\n              ')}
              <th scope="col">Comment</th>
            </tr>
          </thead>
          <tbody>
            ${rows.join('\n            ')}
          </tbody>
        </table>
        <label class="note-field">Comment on this screen
          <textarea rows="3" data-key="${screen.key}"></textarea>
        </label>`;
}

const specimenImage = (brand, name) => `brand-${brand}-${name}.png`;

function renderSpecimen(brand, row) {
  const figures = SPECIMEN[row].map(
    ({ name, label }) => `<figure class="tile">
            <button class="shot" type="button" aria-label="Enlarge the ${row} ${label.toLowerCase()} specimen">
              <img src="img/${specimenImage(brand, name)}" alt="${capitalize(brand)} theme specimen, ${row}, ${label.toLowerCase()}">
            </button>
            <figcaption>${label}</figcaption>
          </figure>`,
  );
  return `<h3>${capitalize(row)} specimen</h3>
        <div class="specimen ${row}">
          ${figures.join('\n          ')}
        </div>`;
}

// The front matter of the kit's DESIGN.md as a key/value list.
function renderFrontMatter(entries) {
  const items = entries.map(({ key, value, children }) => {
    const nested = children.length
      ? `<ul>${children
          .map(
            (child) =>
              `<li>${child.key ? `<code>${escapeHtml(child.key)}</code> ` : ''}${escapeHtml(child.value)}</li>`,
          )
          .join('')}</ul>`
      : '';
    return `<dt>${escapeHtml(key)}</dt><dd>${escapeHtml(value)}${nested}</dd>`;
  });
  return `<dl class="facts">${items.join('')}</dl>`;
}

function renderDocument({ path, markdown }, open) {
  return `<details class="doc"${open ? ' open' : ''}>
          <summary>${escapeHtml(path)}</summary>
          <div class="brief">
            ${renderMarkdown(markdown)}
          </div>
        </details>`;
}

// What a brand's screens were built for: its theme, its brand kit and the client brief, then a field
// for the reviewer's comment on all of it.
function renderBrand({ brand, themeConfig, kit, brief }) {
  const title = `${capitalize(brand)} · brand`;
  const id = `${brand}-brand`;
  return `<section class="brand" id="${id}" aria-labelledby="${id}-title">
      <h2 id="${id}-title">${escapeHtml(title)}</h2>
      <p class="lede">The theme, the brand kit and the client brief the screens below were built for.</p>
      <h3>Theme</h3>
      ${renderSpecimen(brand, 'desktop')}
      ${renderSpecimen(brand, 'mobile')}
      <h3>Theme configuration</h3>
      <pre class="config"><code>${escapeHtml(themeConfig)}</code></pre>
      <h3>Brand kit</h3>
      ${renderFrontMatter(kit.frontMatter)}
      ${kit.documents.map((document, index) => renderDocument(document, index === 0)).join('\n        ')}
      <h3>Client brief</h3>
      <details class="doc">
        <summary>The full brief</summary>
        <div class="brief">
          ${renderMarkdown(brief)}
        </div>
      </details>
      <h3>Your feedback</h3>
      <label class="note-field">Comment on this brand
        <textarea rows="4" data-scope="brand" data-key="${brand}/brand"></textarea>
      </label>
    </section>`;
}

function renderScreen(screen) {
  const title = `${capitalize(screen.brand)} · ${screen.screen}`;
  const sections = ROWS.map(
    (row) => `<h3>${capitalize(row.label)}</h3>
        <div class="shots ${row.label}">
          ${screen.tiles.map((tile) => renderTile(tile, row.label)).join('\n          ')}
        </div>`,
  ).join('\n        ');
  const id = `${screen.brand}-${screen.screen}`;
  return `<section class="screen" id="${id}" aria-labelledby="${id}-title">
      <h2 id="${id}-title">${escapeHtml(title)}</h2>
      <h3>The brief</h3>
      <div class="brief">
        ${renderMarkdown(screen.brief)}
      </div>
      ${sections}
      <h3>Your feedback</h3>
      <div class="rankings">
        ${renderRankings(screen)}
      </div>
    </section>`;
}

// The whole page. Its script and style are inlined so that it needs nothing beside its images.
export function renderPage(plan, { css, script, brands }) {
  const total = plan.screens.length * CRITERIA.length;
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Blind comparison of the screen options</title>
    <style>
${css}
    </style>
  </head>
  <body data-review-id="${SEED}">
    <header>
      <h1>Blind comparison of the screen options</h1>
      <p class="intro">Each brand starts with what its screens were built for: its theme and its brand kit. You can comment on it. Then each screen has four options, A to D, in a random order. For each screen, rank the options first for how well they fit the brief, then for quality, 1 being the best. Two options may share a rank when you cannot tell them apart, and a comment on an option or on the whole screen is always welcome. Everything is saved in this browser; download the rankings when you are done.</p>
      <div class="controls">
        <button type="button" id="dark-toggle" aria-pressed="false">Dark shots</button>
        <button type="button" id="download">Download rankings</button>
        <p id="progress" role="status">0 of ${total} rankings complete</p>
      </div>
      <noscript><p>This page needs JavaScript for the rankings.</p></noscript>
    </header>
    <main>
      ${BRANDS.map((brand) =>
        [
          renderBrand(brands[brand]),
          ...plan.screens
            .filter((screen) => screen.brand === brand)
            .map(renderScreen),
        ].join('\n\n      '),
      ).join('\n\n      ')}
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
export async function writeReview(plan, outDir, { css, script, brands }) {
  const imageDir = join(outDir, 'img');
  await rm(imageDir, { recursive: true, force: true });
  await mkdir(imageDir, { recursive: true });
  for (const screen of plan.screens) {
    for (const tile of screen.tiles) {
      for (const row of tile.rows) {
        for (const image of [row.light, row.dark]) {
          await copyFile(
            join(EXPERIMENT_ROOT, image.source),
            join(imageDir, image.name),
          );
        }
      }
    }
  }
  for (const brand of BRANDS) {
    for (const { name } of Object.values(SPECIMEN).flat()) {
      await copyFile(
        join(
          EXPERIMENT_ROOT,
          shotSource(brand, SPECIMEN_VARIANT, 'specimen', name),
        ),
        join(imageDir, specimenImage(brand, name)),
      );
    }
  }
  await writeFile(
    join(outDir, 'index.html'),
    renderPage(plan, { css, script, brands }),
  );
  await writeFile(
    join(outDir, 'key.json'),
    `${JSON.stringify(keyOf(plan), null, 2)}\n`,
  );
}

async function main() {
  const briefs = {};
  for (const brand of BRANDS) {
    briefs[brand] = await readFile(
      join(EXPERIMENT_ROOT, 'briefs', `${brand}.md`),
      'utf8',
    );
  }
  const [css, script] = await Promise.all([
    readFile(join(PAGE_ASSETS, 'page.css'), 'utf8'),
    readFile(join(PAGE_ASSETS, 'page.js'), 'utf8'),
  ]);
  const brands = Object.fromEntries(
    await Promise.all(
      BRANDS.map(async (brand) => [brand, await readBrand(brand)]),
    ),
  );
  await writeReview(planReview({ briefs }), REVIEW_DIR, {
    css,
    script,
    brands,
  });
  console.log(join(REVIEW_DIR, 'index.html'));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
