// The review form of round 2: one option per reference (the home page the designer built from a short
// instruction), rated from 0 to 10 for fit and quality. Each page shows the page to rate first, with its
// rating controls beside it, then the original site, smaller, for comparison and not rated. There is no
// blinding, since there is a single option. Each reference starts with a collapsed list of what the designer received and produced
// (the instruction, the conversation, the plan, the theme, the kit, the message to the user), and a
// comment box. It writes review-r2/index.html, key.json and img/. Run: node scripts/review-page-r2.mjs.
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  capitalize,
  escapeHtml,
} from '../../design-agent-step0/scripts/review-page.mjs';
import { splitFrontMatter } from '../../design-agent-step0/scripts/review-brand.mjs';
import { REFERENCES, ROOT } from './experiment.mjs';
import {
  CRITERIA,
  ROWS,
  planReview,
  ratingOptions,
  readAssets,
  renderCapture,
  renderDocument,
  sectionId,
  writeReview,
} from './review-page.mjs';
import { discoverCaptures, filesUnder } from './review-reference.mjs';

// Not round 1's seed and storage: the two forms never share what a reviewer typed.
const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
export const SEED = 20261204;
export const STORAGE = 'udixio-design-review-r2-v1';
export const REVIEW_DIR = join(ROOT, 'review-r2');
export const PAGE = 'home';
// The only arm of the round: its option is lettered A in the key, and called "Option" on the page.
export const ARM = 'r2';
export const R2_SET = { references: REFERENCES, arms: [ARM], pages: [PAGE] };

export const COPY = {
  title: 'Round 2: feedback on the home pages',
  intro: `Each reference starts with what the designer received and produced in round 2: the instruction, the conversation with the client, the plan, the theme, the kit and the message to the user. You can comment on it. Then each page shows, under "Page à noter", the page built in round 2 with its rating controls beside it: rate it from 0 to 10 for how well it fits the client's request, and for its quality, 10 being the best, and add a comment if you like. Below, a smaller block shows the original site, for comparison only: it is not rated. Everything is saved in this browser; download the ratings when you are done.`,
};

// Where each file of the brand section is, in the run, and how it is shown. design/components/*.md
// follow design/components.md. A file the run does not have is not shown.
const DOCUMENT_ORDER = [
  { path: 'instruction.md', kind: 'markdown' },
  { path: 'conversation.md', kind: 'markdown' },
  { path: 'plan.md', kind: 'markdown' },
  { path: 'theme.config.ts', kind: 'code' },
  { path: 'DESIGN.md', kind: 'markdown' },
  { path: join('design', 'components.md'), kind: 'markdown' },
  { path: join('design', 'components'), kind: 'directory' },
  { path: 'to-user.md', kind: 'markdown' },
];

async function readOrNull(path) {
  try {
    return await readFile(path, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

function toDocument(path, kind, text) {
  if (path !== 'DESIGN.md') return { path, kind, text };
  const { entries, body } = splitFrontMatter(text);
  return { path, kind, text: body, frontMatter: entries };
}

// The documents of one reference's run, in order. The instruction is required.
export async function readRun(reference, root = ROOT) {
  const runDir = join(root, 'runs-r2', reference, PAGE);
  const documents = [];
  for (const { path, kind } of DOCUMENT_ORDER) {
    if (kind === 'directory') {
      const names = (await filesUnder(join(runDir, path))).filter((name) =>
        name.endsWith('.md'),
      );
      for (const name of names) {
        const file = join(path, name);
        documents.push(
          toDocument(
            file,
            'markdown',
            await readFile(join(runDir, file), 'utf8'),
          ),
        );
      }
      continue;
    }
    const text = await readOrNull(join(runDir, path));
    if (text === null) {
      if (path === 'instruction.md')
        throw new Error(
          `no instruction.md for reference "${reference}" in ${runDir}`,
        );
      continue;
    }
    documents.push(toDocument(path, kind, text));
  }
  return { reference, documents };
}

// The brand section of a reference: its files, collapsed but the instruction, and a comment box.
export function renderRunBrand({ reference, documents }) {
  const id = `${reference}-brand`;
  return `<section class="brand" id="${id}" aria-labelledby="${id}-title">
      <h2 id="${id}-title">${escapeHtml(`${capitalize(reference)} · round 2`)}</h2>
      <p class="lede">What the designer received and produced for this page.</p>
      ${documents.map((document, index) => renderDocument(document, index === 0)).join('\n      ')}
      <h3>Your feedback</h3>
      <label class="note-field">Comment on this brand
        <textarea rows="4" data-scope="brand" data-key="${reference}/brand"></textarea>
      </label>
    </section>`;
}

// Where the shots of round 2's option are, relative to the root.
const optionShot = (reference, _arm, page, shot) =>
  join('shots-r2', reference, page, `${shot}.png`);

// The plan of round 2 from the files under root: the reference captures that do not exist are null (see
// discoverCaptures).
export async function planRound2({ root = ROOT, set = R2_SET } = {}) {
  return planReview({
    seed: SEED,
    set,
    captures: await discoverCaptures(set, root),
    shotsOf: optionShot,
  });
}

// The labels of a page's section, in French for its reader.
export const LABELS = {
  rate: 'Page à noter',
  origin: "Site d'origine (pour comparaison, à ne pas noter)",
  criteria: {
    fit: 'Correspond à la demande du client',
    quality: 'Qualité',
  },
  rows: { desktop: 'Ordinateur', mobile: 'Mobile' },
  comment: 'Commentaire sur la page à noter',
  note: 'Autre remarque',
};

// The one option of a section, in the row: its light shot, with the dark one for the dark toggle. It opens
// in the lightbox.
function renderRated(section, tile, row) {
  const shots = tile.rows.find((entry) => entry.label === row);
  const title = `${capitalize(section.reference)}, ${section.page}`;
  return `<figure class="tile ${row}">
            <button class="shot" type="button" aria-label="Agrandir la page à noter, ${LABELS.rows[row].toLowerCase()}">
              <img src="img/${shots.light.name}" data-light-src="img/${shots.light.name}" data-dark-src="img/${shots.dark.name}" alt="Page à noter, ${escapeHtml(title)}, ${LABELS.rows[row].toLowerCase()}">
            </button>
            <figcaption>${LABELS.rows[row]}</figcaption>
          </figure>`;
}

// The rating controls of the one option: a select per criterion, then the comment on it and the note on
// the page. Their data attributes are what the page's script stores under.
function renderControls(section, letter) {
  const options = ratingOptions().join('');
  const fields = CRITERIA.map(
    ({ id }) =>
      `<label class="rating-field">${escapeHtml(LABELS.criteria[id])} (0 à 10)
            <select data-key="${section.key}" data-criterion="${id}" data-letter="${letter}">${options}</select>
          </label>`,
  );
  return `<div class="rating-panel">
          ${fields.join('\n          ')}
          <label class="note-field">${LABELS.comment}
            <textarea rows="4" data-key="${section.key}" data-letter="${letter}"></textarea>
          </label>
          <label class="note-field">${LABELS.note}
            <textarea rows="3" data-key="${section.key}"></textarea>
          </label>
        </div>`;
}

// A page's section: the page to rate with its controls beside it, then the original site, apart.
export function renderRound2Section(section) {
  const id = sectionId(section.reference, section.page);
  const [tile] = section.tiles;
  const title = `${capitalize(section.reference)} · ${section.page}`;
  return `<section class="screen" id="${id}" aria-labelledby="${id}-title">
      <h2 id="${id}-title">${escapeHtml(title)}</h2>
      <div class="to-rate">
        <h3 class="to-rate-title">${LABELS.rate}</h3>
        <div class="to-rate-layout">
          <div class="to-rate-shots">
            ${ROWS.map(({ label }) => renderRated(section, tile, label)).join('\n            ')}
          </div>
          ${renderControls(section, tile.letter)}
        </div>
      </div>
      <aside class="origin" aria-labelledby="${id}-origin">
        <h3 id="${id}-origin">${LABELS.origin}</h3>
        <div class="origin-shots">
          ${ROWS.map(({ label }) => `<div class="${label}">${renderCapture(section, label, LABELS.rows[label])}</div>`).join('\n          ')}
        </div>
      </aside>
    </section>`;
}

// The assets of the reference page, with the style round 2 adds.
export async function readAssetsR2() {
  const { css, script } = await readAssets();
  return {
    css: `${css}\n${await readFile(join(SCRIPT_DIR, 'review-page', 'page-r2.css'), 'utf8')}`,
    script,
  };
}

async function main() {
  const references = Object.fromEntries(
    await Promise.all(
      REFERENCES.map(async (reference) => [
        reference,
        await readRun(reference),
      ]),
    ),
  );
  const plan = await planRound2();
  await writeReview(plan, REVIEW_DIR, {
    ...(await readAssetsR2()),
    references,
    seed: SEED,
    storage: STORAGE,
    copy: COPY,
    brand: renderRunBrand,
    screen: renderRound2Section,
  });
  console.log(join(REVIEW_DIR, 'index.html'));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
