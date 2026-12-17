// Checks the French copy of a built page for repetition. Run: node scripts/copycheck.mjs <projectDir>.
// The page is rendered by the project's dev server in Playwright (React renders client-side, so the built HTML
// holds no copy) and its text is read, per top-level section, header and footer, from innerText. It reports:
//   (a) repeated claims: sentences and headings of one section whose word 3-grams overlap strongly with
//       those of another section (header and footer excluded: they repeat the navigation on purpose);
//   (b) the content words and the word pairs that most headings share ("même endroit" in 7 headings);
//   (c) headings that are neither a statement nor an answer: very short or generic ("Nos services"), or a
//       question;
//   (d) meta copy: a heading or a list item that describes the mock-up instead of the buyer's gain ("exemple",
//       "ci-contre", "cette maquette", "illustr...", "démonstration"), the small print of a sample-data note aside.
// Exits 1 when a repeated claim is found, 0 otherwise (b, c and d are advice), 2 on usage and 3 when the page
// could not be rendered.
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  captureRun,
  RUN_CACHE_DIR,
  scrollThroughPage,
} from '../../design-agent-step0/scripts/capture.mjs';
import { freePort } from './look.mjs';

export const INFRASTRUCTURE_EXIT = 3;
// A segment shorter than this many words has no 3-gram worth comparing (a button label, a link).
export const MIN_CLAIM_WORDS = 4;
// Two segments repeat each other when this share of the shorter one's 3-grams is in the other.
export const OVERLAP_THRESHOLD = 0.5;
// A word or a pair counts as repeated when this many headings hold it.
export const MIN_HEADING_REPEATS = 3;
// A heading of at most this many words is too short to be a statement.
export const MAX_SHORT_HEADING_WORDS = 3;
const MIN_CONTENT_WORD_LENGTH = 4;
const COMPARED_EXCLUDED_TAGS = new Set(['header', 'footer']);
const TOP_LEVEL_SELECTOR = 'header, section, footer';
const HEADING_SELECTOR = 'h1, h2, h3';
const REPORT_LIMIT = 20;
// The elements whose text is read for meta copy, and the text size (in CSS pixels) at or under which a text is a
// small print, such as the "sample data" disclaimer of a mock-up. data-sample-note marks one too.
const META_SELECTOR = 'h1, h2, h3, h4, h5, h6, li';
export const MAX_SMALL_PRINT_SIZE = 13;
export const SAMPLE_NOTE_SELECTOR = '[data-sample-note]';

// The words that describe the mock-up instead of the buyer's gain, in French and in English. "Par exemple" and
// "for example" are an illustration inside a sentence, not a caption.
export const META_WORDS =
  /(?<![\p{L}-])(?<!par )(?<!for )(exemples?|ci-contre|ci-dessus|cette maquette|ce que montre|montre|montrent|illustr\p{L}*|d[ée]monstrations?|examples?|mock-?ups?|shown (?:here|above|below)|this shows|demos?)(?![\p{L}-])/iu;

// Function words, which carry no claim: articles, prepositions, pronouns, conjunctions, common auxiliaries.
export const STOPWORDS = new Set(
  (
    'le la les un une des du de d l au aux et ou ni mais donc or car que qui quoi dont où ce cet cette ces ' +
    'son sa ses leur leurs notre nos votre vos mon ma mes ton ta tes je tu il elle on nous vous ils elles ' +
    'me te se lui y en ne pas plus sans avec pour par sur sous dans chez vers entre comme si ' +
    'est sont être avoir a ont avez avons êtes suis fait faire peut peuvent tout tous toute toutes ' +
    'à ça cela ceci très aussi alors puis ainsi'
  ).split(' '),
);

// Lowercase words without punctuation, with the apostrophes folded ("l’équipe" is "l" and "équipe").
export function words(text) {
  return text
    .toLowerCase()
    .replace(/[’'ʼ]/g, ' ')
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .split(/\s+/)
    .map((word) => word.replace(/^-+|-+$/g, ''))
    .filter(Boolean);
}

// The word 3-grams of a list of words, as a set of strings.
export function trigrams(list) {
  const grams = new Set();
  for (let index = 0; index + 3 <= list.length; index++)
    grams.add(list.slice(index, index + 3).join(' '));
  return grams;
}

// The lines of a text, cut again at the end of each sentence.
export function segments(text) {
  return text
    .split('\n')
    .flatMap((line) => line.split(/(?<=[.!?…])\s+/))
    .map((segment) => segment.trim())
    .filter(Boolean);
}

// The sentences and headings that look alike across sections. sections is a list of { name, tag, text }.
// Resolves pairs { a: { section, text }, b: { section, text }, overlap, shared } sorted by overlap.
export function repeatedClaims(sections) {
  const compared = sections.filter(
    (section) => !COMPARED_EXCLUDED_TAGS.has(section.tag),
  );
  const entries = compared.flatMap((section) =>
    segments(section.text).flatMap((text) => {
      // A button label or a line of code is not a claim.
      const skipped = new Set((section.skip ?? []).flatMap(segments));
      if (skipped.has(text)) return [];
      const list = words(text);
      return list.length < MIN_CLAIM_WORDS
        ? []
        : [{ section: section.name, text, grams: trigrams(list) }];
    }),
  );
  const pairs = [];
  for (let first = 0; first < entries.length; first++) {
    for (let second = first + 1; second < entries.length; second++) {
      const a = entries[first];
      const b = entries[second];
      if (a.section === b.section) continue;
      let shared = 0;
      for (const gram of a.grams) if (b.grams.has(gram)) shared++;
      const overlap = shared / Math.min(a.grams.size, b.grams.size);
      if (shared > 0 && overlap >= OVERLAP_THRESHOLD)
        pairs.push({
          a: { section: a.section, text: a.text },
          b: { section: b.section, text: b.text },
          overlap: Math.round(overlap * 100) / 100,
          shared,
        });
    }
  }
  return pairs.sort((x, y) => y.overlap - x.overlap || y.shared - x.shared);
}

const isContentWord = (word) =>
  word.length >= MIN_CONTENT_WORD_LENGTH &&
  !STOPWORDS.has(word) &&
  !/^\d/.test(word);

// The words and the word pairs held by at least MIN_HEADING_REPEATS distinct headings, most repeated first.
// headings is a list of { section, text }. A pair is two neighbouring words, not both function words.
export function repeatedHeadingWords(headings) {
  const byWord = new Map();
  const byPair = new Map();
  const add = (map, key, heading) => {
    if (!map.has(key)) map.set(key, new Set());
    map.get(key).add(heading);
  };
  for (const heading of headings) {
    const list = words(heading.text);
    for (const word of list)
      if (isContentWord(word)) add(byWord, word, heading.text);
    for (let index = 0; index + 2 <= list.length; index++) {
      const pair = list.slice(index, index + 2);
      if (pair.some((word) => word.length >= 3 && !STOPWORDS.has(word)))
        add(byPair, pair.join(' '), heading.text);
    }
  }
  const ranked = (map) =>
    [...map.entries()]
      .map(([text, set]) => ({ text, count: set.size }))
      .filter((entry) => entry.count >= MIN_HEADING_REPEATS)
      .sort((x, y) => y.count - x.count || x.text.localeCompare(y.text));
  return { words: ranked(byWord), pairs: ranked(byPair) };
}

const GENERIC_HEADING = /^(nos|notre|vos|votre|à propos|a propos)\b/i;
// A link or a button of at most this many words is a call to action, not a claim.
export const MAX_ACTION_WORDS = 6;

// The headings that are neither a statement nor an answer: very short, generic, or a question.
// Resolves { section, text, reason } for each.
export function weakHeadings(headings) {
  return headings.flatMap(({ section, text }) => {
    const count = words(text).length;
    if (/\d/.test(text)) return [];
    if (text.trim().endsWith('?'))
      return [
        {
          section,
          text,
          reason: 'a question: the heading should be its answer',
        },
      ];
    if (count <= MAX_SHORT_HEADING_WORDS) {
      const reason = GENERIC_HEADING.test(text.trim())
        ? 'generic'
        : 'very short (' + count + ' word' + (count === 1 ? '' : 's') + ')';
      return [{ section, text, reason }];
    }
    return [];
  });
}

// The headings and list items that describe the mock-up instead of the buyer's gain ("Exemple de tableau de bord",
// "Ce que montre la maquette"). Resolves { section, kind, text, word } for each. A section's blocks is a list of
// { kind: 'heading' | 'item', text }, without the small print.
export function metaCopy(sections) {
  return sections.flatMap((section) =>
    (section.blocks ?? []).flatMap(({ kind, text }) => {
      const match = META_WORDS.exec(text);
      return match
        ? [{ section: section.name, kind, text, word: match[1].toLowerCase() }]
        : [];
    }),
  );
}

// The whole analysis of a page: sections is a list of { name, tag, text, headings: [text], skip: [text] }, skip
// being the text of calls to action and code, which is left out of the claims.
export function analyze(sections) {
  const headings = sections.flatMap((section) =>
    section.headings.map((text) => ({ section: section.name, text })),
  );
  return {
    claims: repeatedClaims(sections),
    headingWords: repeatedHeadingWords(headings),
    weakHeadings: weakHeadings(headings),
    metaCopy: metaCopy(sections),
  };
}

// In the page: the top-level sections, with their text, headings and the text to skip. The page may have no <section>:
// then the children of <main>, or of the root, are its sections.
export function readSections({
  selector,
  headingSelector,
  maxActionWords,
  metaSelector,
  maxSmallPrintSize,
  sampleNoteSelector,
}) {
  let elements = [...document.querySelectorAll(selector)].filter(
    (element) => !element.parentElement?.closest(selector),
  );
  if (
    !elements.some(
      (element) => element.tagName !== 'HEADER' && element.tagName !== 'FOOTER',
    )
  ) {
    const container =
      document.querySelector('main') ??
      document.querySelector('#root, #app') ??
      document.body;
    elements = [...container.children].filter((element) =>
      element.innerText?.trim(),
    );
  }
  const counts = {};
  return elements.flatMap((element) => {
    const text = element.innerText.trim();
    if (!text) return [];
    const tag = element.tagName.toLowerCase();
    counts[tag] = (counts[tag] ?? 0) + 1;
    return [
      {
        name: (element.id || tag) + (element.id ? '' : '#' + counts[tag]),
        tag,
        text,
        skip: [...element.querySelectorAll('a, button, pre, code')]
          .filter(
            (item) =>
              !item.matches('a, button') ||
              item.innerText.trim().split(/\s+/).length <= maxActionWords,
          )
          .flatMap((item) =>
            item.innerText.split('\n').map((line) => line.trim()),
          )
          .filter(Boolean),
        blocks: [...element.querySelectorAll(metaSelector)]
          .filter(
            (item) =>
              !item.closest(sampleNoteSelector) &&
              parseFloat(getComputedStyle(item).fontSize) > maxSmallPrintSize,
          )
          .map((item) => ({
            kind: /^H\d$/.test(item.tagName) ? 'heading' : 'item',
            text: item.innerText.trim().replace(/\s+/g, ' '),
          }))
          .filter((block) => block.text),
        headings: [...element.querySelectorAll(headingSelector)]
          .map((heading) => heading.innerText.trim().replace(/\s+/g, ' '))
          .filter(Boolean),
      },
    ];
  });
}

// Renders the project's page and resolves its sections (see readSections).
export async function extractSections(projectDir) {
  const run = resolve(projectDir);
  const outDir = await mkdtemp(join(tmpdir(), 'copycheck-'));
  let sections = null;
  try {
    await captureRun(run, outDir, {
      port: await freePort(),
      captures: ['desktop-light'],
      cacheDir: join(run, RUN_CACHE_DIR),
      afterCapture: async ({ page }) => {
        // Content revealed on scroll is in the text only once it has been scrolled to.
        await scrollThroughPage(page, page.viewportSize().height);
        sections = await page.evaluate(readSections, {
          selector: TOP_LEVEL_SELECTOR,
          headingSelector: HEADING_SELECTOR,
          maxActionWords: MAX_ACTION_WORDS,
          metaSelector: META_SELECTOR,
          maxSmallPrintSize: MAX_SMALL_PRINT_SIZE,
          sampleNoteSelector: SAMPLE_NOTE_SELECTOR,
        });
        return [];
      },
    });
  } finally {
    await rm(outDir, { recursive: true, force: true });
  }
  return sections;
}

// The report, as lines of text.
export function formatReport(sections, result) {
  const lines = [];
  lines.push(
    'sections: ' +
      sections.length +
      ' (' +
      sections.map((section) => section.name).join(', ') +
      ')',
  );
  lines.push('');
  lines.push('(a) repeated claims: ' + result.claims.length);
  for (const pair of result.claims.slice(0, REPORT_LIMIT))
    lines.push(
      '  ' +
        Math.round(pair.overlap * 100) +
        '% [' +
        pair.a.section +
        '] "' +
        pair.a.text +
        '"\n' +
        '       [' +
        pair.b.section +
        '] "' +
        pair.b.text +
        '"',
    );
  if (result.claims.length > REPORT_LIMIT)
    lines.push('  ... ' + (result.claims.length - REPORT_LIMIT) + ' more');
  lines.push('');
  lines.push(
    '(b) most repeated across headings (in at least ' +
      MIN_HEADING_REPEATS +
      ' headings)',
  );
  for (const entry of result.headingWords.pairs.slice(0, 10))
    lines.push('  "' + entry.text + '" x' + entry.count);
  for (const entry of result.headingWords.words.slice(0, 10))
    lines.push('  ' + entry.text + ' x' + entry.count);
  if (result.headingWords.pairs.length + result.headingWords.words.length === 0)
    lines.push('  none');
  lines.push('');
  lines.push(
    '(c) headings that are not statements or answers: ' +
      result.weakHeadings.length,
  );
  for (const heading of result.weakHeadings)
    lines.push(
      '  [' + heading.section + '] "' + heading.text + '": ' + heading.reason,
    );
  lines.push('');
  lines.push(
    "(d) WARN meta copy, which describes the mock-up instead of the buyer's gain: " +
      result.metaCopy.length,
  );
  for (const entry of result.metaCopy)
    lines.push(
      '  [' +
        entry.section +
        '] ' +
        entry.kind +
        ' "' +
        entry.text +
        '": says "' +
        entry.word +
        '"',
    );
  return lines;
}

async function main() {
  const [projectArg] = process.argv
    .slice(2)
    .filter((arg) => !arg.startsWith('--'));
  if (!projectArg) {
    console.error('usage: node scripts/copycheck.mjs <projectDir>');
    process.exit(2);
  }
  let sections;
  try {
    sections = await extractSections(projectArg);
  } catch (error) {
    console.error('copycheck error: ' + error.message);
    process.exit(INFRASTRUCTURE_EXIT);
  }
  const result = analyze(sections);
  for (const line of formatReport(sections, result)) console.log(line);
  process.exitCode = result.claims.length === 0 ? 0 : 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
