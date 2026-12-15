// Checks the French copy of a built page for repetition. Run: node scripts/copycheck.ts <projectDir>.
// The page is rendered by the project's dev server in Playwright (React renders client-side, so the built HTML
// holds no copy) and its text is read, per top-level section, header and footer, from innerText. It reports:
//   (a) the content words and the word pairs that most headings share ("même endroit" in 7 headings);
//   (b) headings that are neither a statement nor an answer: very short or generic ("Nos services"), or a
//       question;
//   (c) meta copy: a heading or a list item that describes the mock-up instead of the buyer's gain ("exemple",
//       "ci-contre", "cette maquette", "illustr...", "démonstration"), the small print of a sample-data note aside;
//   (d) repeated figures: a figure (a number, with its separators, decimal sign and unit sign) that a heading writes
//       and its section writes again;
//   (e) repeated in section: a segment of a section that restates one of its headings. Two other segments of one section
//       are never compared: a list's or a view's parallel items are not a repeat;
//   (f) repeated claims: sentences and headings whose word 3-grams overlap strongly with those of another section (header
//       and footer excluded: they repeat the navigation on purpose).
// Exits 1 when a repeated claim is found, 0 otherwise (a to e are advice), 2 on usage and 3 when the page
// could not be rendered.

import { ACCEPTED_KIND, acceptHintLine, applyAccepted } from './accept';
import type { AcceptEntry } from './design-config';
import { createFinding, formatFinding, type Finding } from './finding';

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
const REPORT_LIMIT = 20;
// The length of the word n-grams that claims are compared with (3-grams), the length of a heading pair (two
// neighbouring words), and the length a word of a pair needs so that a pair of function words does not count.
const TRIGRAM_LENGTH = 3;
const PAIR_LENGTH = 2;
const MIN_PAIR_WORD_LENGTH = 3;
// How many of the most repeated words, and of the most repeated pairs, the report lists.
const REPORT_HEADING_WORDS_LIMIT = 10;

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

const GENERIC_HEADING = /^(nos|notre|vos|votre|à propos|a propos)\b/i;

// A figure: a number, with its unit sign (%, €, $, £) after it when it has one. The number is an integer, a decimal (a
// comma or a point), an integer grouped by thousands with spaces (a space, a no-break or a narrow no-break space, as in
// French: "1 000,5", "1 240.00"), or a dotted thousands group with a comma decimal ("1.234,56"). An English thousands
// comma is read as a decimal: "1,400" is 1.4. A number with a letter, a hyphen, a colon or a slash beside it, or in a
// dotted or comma chain that is none of those forms, is no figure: "F-2026-1182", "14:00", "24/7", "2.0.1",
// "192.168.1.1" and "1,234,567" hold none. A unit sign may be followed by a slash or a colon: "49 €/mois" holds 49 €.
const FIGURE =
  /(?<![\p{L}\p{N}:\/.,-])((?:\d{1,3}(?:[ \u{a0}\u{202f}]\d{3})+(?:[,.]\d+)?|\d{1,3}(?:\.\d{3})+,\d+|\d+(?:[,.]\d+)?))(?:[ \u{a0}\u{202f}]?([%€$£])(?![\p{L}\p{N}-]|[,.]\d)|(?![\p{L}\p{N}:\/-]|[,.]\d))/gu;
const SEPARATORS = /[ \u{a0}\u{202f}]/gu;

// A section of the page, as readSections reads it: its name, its tag, its text, the text of its calls to action and
// code (skip), its headings and its blocks (the headings and list items that meta copy is read from).
export interface PageBlock {
  readonly kind: BlockKind;
  readonly text: string;
}

export type BlockKind = 'heading' | 'item';

export interface PageSection {
  readonly name: string;
  readonly tag: string;
  readonly text: string;
  readonly headings: readonly string[];
  readonly skip?: readonly string[];
  readonly blocks?: readonly PageBlock[];
}

/** The options readSections is given: the selectors and the limits of the page reading. */
export interface ReadSectionsOptions {
  readonly selector: string;
  readonly headingSelector: string;
  readonly maxActionWords: number;
  readonly metaSelector: string;
  readonly maxSmallPrintSize: number;
  readonly sampleNoteSelector: string;
}

/** One side of a repeated claim: the section it is in and its text. */
export interface ClaimSource {
  readonly section: string;
  readonly text: string;
}

/** Two segments of two sections that say the same thing. overlap is the share of the shorter one's 3-grams. */
export interface RepeatedClaim {
  readonly a: ClaimSource;
  readonly b: ClaimSource;
  readonly overlap: number;
  readonly shared: number;
}

/** A segment of a section that restates one of its headings: the heading, the other segment, and their overlap. */
export interface RepeatedInSection {
  readonly section: string;
  readonly heading: string;
  readonly other: string;
  readonly overlap: number;
  readonly shared: number;
}

/** A figure that a heading of its section writes and the section writes again: the figure as the heading writes it, and the heading. */
export interface RepeatedFigure {
  readonly section: string;
  readonly figure: string;
  readonly heading: string;
}

/** A word or a pair of words that several headings hold, and how many headings do. */
export interface RepeatedHeadingWord {
  readonly text: string;
  readonly count: number;
}

export interface RepeatedHeadingWords {
  readonly words: readonly RepeatedHeadingWord[];
  readonly pairs: readonly RepeatedHeadingWord[];
}

/** A heading with the name of its section. */
export interface HeadingEntry {
  readonly section: string;
  readonly text: string;
}

/** A heading that is neither a statement nor an answer, and why. */
export interface WeakHeading {
  readonly section: string;
  readonly text: string;
  readonly reason: string;
}

/** A heading or a list item that describes the mock-up, and the word that says so (in lower case). */
export interface MetaCopy {
  readonly section: string;
  readonly kind: BlockKind;
  readonly text: string;
  readonly word: string;
}

/** The whole analysis of a page. */
export interface CopyAnalysis {
  readonly claims: readonly RepeatedClaim[];
  readonly headingWords: RepeatedHeadingWords;
  readonly weakHeadings: readonly WeakHeading[];
  readonly metaCopy: readonly MetaCopy[];
  readonly repeatedFigures: readonly RepeatedFigure[];
  readonly repeatedInSection: readonly RepeatedInSection[];
}

// Lowercase words without punctuation, with the apostrophes folded ("l’équipe" is "l" and "équipe").
export function words(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[’'ʼ]/g, ' ')
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .split(/\s+/)
    .map((word) => word.replace(/^-+|-+$/g, ''))
    .filter(Boolean);
}

// The word 3-grams of a list of words, as a set of strings.
export function trigrams(list: readonly string[]): Set<string> {
  const grams = new Set<string>();
  for (let index = 0; index + TRIGRAM_LENGTH <= list.length; index++)
    grams.add(list.slice(index, index + TRIGRAM_LENGTH).join(' '));
  return grams;
}

// The lines of a text, cut again at the end of each sentence.
export function segments(text: string): string[] {
  return text
    .split('\n')
    .flatMap((line) => line.split(/(?<=[.!?…])\s+/))
    .map((segment) => segment.trim())
    .filter(Boolean);
}

// The text of a segment with its spaces folded: the form a heading and a segment are compared in.
const flat = (text: string): string => text.replace(/\s+/g, ' ').trim();

const compared = (sections: readonly PageSection[]): PageSection[] =>
  sections.filter((section) => !COMPARED_EXCLUDED_TAGS.has(section.tag));

// The segments a heading shows, in the form flat gives them: the heading as a whole, each of its lines (a line break
// splits it) and each of its sentences.
function headingKeys(section: PageSection): Set<string> {
  return new Set(
    section.headings
      .flatMap((heading) => [
        flat(heading),
        ...heading.split('\n').map(flat),
        ...segments(flat(heading)),
      ])
      .filter(Boolean),
  );
}

// The segments of a section that are read: its text without its calls to action and code. With keepLinkedHeadings, a
// heading that sits in a call to action is read too, since it is what the page says; across sections it is not.
function readSegments(
  section: PageSection,
  keepLinkedHeadings: boolean,
): string[] {
  const headings = headingKeys(section);
  const skipped = new Set((section.skip ?? []).flatMap(segments).map(flat));
  return segments(section.text).filter((segment) => {
    const key = flat(segment);
    return !skipped.has(key) || (keepLinkedHeadings && headings.has(key));
  });
}

interface ClaimEntry {
  readonly section: string;
  readonly text: string;
  readonly grams: Set<string>;
  readonly heading: boolean;
}

// The segments of a section that are claims: those of four words or more (a button label or a link is not one).
function claimEntries(
  section: PageSection,
  keepLinkedHeadings: boolean,
): ClaimEntry[] {
  const headings = headingKeys(section);
  return readSegments(section, keepLinkedHeadings).flatMap((text) => {
    const list = words(text);
    return list.length < MIN_CLAIM_WORDS
      ? []
      : [
          {
            section: section.name,
            text,
            grams: trigrams(list),
            heading: headings.has(flat(text)),
          },
        ];
  });
}

// The overlap of two claims, when they overlap strongly enough: the share of the shorter one's 3-grams that the other holds.
function overlapOf(
  a: ClaimEntry,
  b: ClaimEntry,
): { overlap: number; shared: number } | undefined {
  let shared = 0;
  for (const gram of a.grams) if (b.grams.has(gram)) shared++;
  const overlap = shared / Math.min(a.grams.size, b.grams.size);
  return shared > 0 && overlap >= OVERLAP_THRESHOLD
    ? { overlap: Math.round(overlap * 100) / 100, shared }
    : undefined;
}

const byOverlap = <T extends { overlap: number; shared: number }>(x: T, y: T) =>
  y.overlap - x.overlap || y.shared - x.shared;

// The claims of one section that look like those of another section, sorted by overlap. Two segments of one section
// are compared by repeatedInSection, not here.
export function repeatedClaims(
  sections: readonly PageSection[],
): RepeatedClaim[] {
  const entries = compared(sections).flatMap((section) =>
    claimEntries(section, false),
  );
  const pairs: RepeatedClaim[] = [];
  for (let first = 0; first < entries.length; first++) {
    for (let second = first + 1; second < entries.length; second++) {
      const a = entries[first];
      const b = entries[second];
      if (a.section === b.section) continue;
      const found = overlapOf(a, b);
      if (found)
        pairs.push({
          a: { section: a.section, text: a.text },
          b: { section: b.section, text: b.text },
          ...found,
        });
    }
  }
  return pairs.sort(byOverlap);
}

// The segments of a section that restate one of its headings: a pair of two segments of one section where at least one
// is a heading. The heading is the first of the two that is one; the other is the segment that restates it. Two
// segments that are not headings are never compared: parallel items, tab-joined rows and a status that a list repeats
// are not a claim said again.
export function repeatedInSection(
  sections: readonly PageSection[],
): RepeatedInSection[] {
  return compared(sections).flatMap((section) => {
    const entries = claimEntries(section, true);
    const found: RepeatedInSection[] = [];
    for (let first = 0; first < entries.length; first++) {
      for (let second = first + 1; second < entries.length; second++) {
        const a = entries[first];
        const b = entries[second];
        if (!a.heading && !b.heading) continue;
        const overlap = overlapOf(a, b);
        if (!overlap) continue;
        const [heading, other] = a.heading ? [a, b] : [b, a];
        found.push({
          section: section.name,
          heading: heading.text,
          other: other.text,
          ...overlap,
        });
      }
    }
    return found.sort(byOverlap);
  });
}

const isContentWord = (word: string): boolean =>
  word.length >= MIN_CONTENT_WORD_LENGTH &&
  !STOPWORDS.has(word) &&
  !/^\d/.test(word);

// The words and the word pairs held by at least MIN_HEADING_REPEATS distinct headings, most repeated first.
// headings is a list of { section, text }. A pair is two neighbouring words, not both function words.
export function repeatedHeadingWords(
  headings: readonly HeadingEntry[],
): RepeatedHeadingWords {
  const byWord = new Map<string, Set<string>>();
  const byPair = new Map<string, Set<string>>();
  const add = (map: Map<string, Set<string>>, key: string, heading: string) => {
    if (!map.has(key)) map.set(key, new Set());
    map.get(key)?.add(heading);
  };
  for (const heading of headings) {
    const list = words(heading.text);
    for (const word of list)
      if (isContentWord(word)) add(byWord, word, heading.text);
    for (let index = 0; index + PAIR_LENGTH <= list.length; index++) {
      const pair = list.slice(index, index + PAIR_LENGTH);
      if (
        pair.some(
          (word) => word.length >= MIN_PAIR_WORD_LENGTH && !STOPWORDS.has(word),
        )
      )
        add(byPair, pair.join(' '), heading.text);
    }
  }
  const ranked = (map: Map<string, Set<string>>): RepeatedHeadingWord[] =>
    [...map.entries()]
      .map(([text, set]) => ({ text, count: set.size }))
      .filter((entry) => entry.count >= MIN_HEADING_REPEATS)
      .sort((x, y) => y.count - x.count || x.text.localeCompare(y.text));
  return { words: ranked(byWord), pairs: ranked(byPair) };
}

// The headings that are neither a statement nor an answer: very short, generic, or a question.
// Resolves { section, text, reason } for each.
export function weakHeadings(headings: readonly HeadingEntry[]): WeakHeading[] {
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
export function metaCopy(sections: readonly PageSection[]): MetaCopy[] {
  return sections.flatMap((section) =>
    (section.blocks ?? []).flatMap(({ kind, text }) => {
      const match = META_WORDS.exec(text);
      return match
        ? [{ section: section.name, kind, text, word: match[1].toLowerCase() }]
        : [];
    }),
  );
}

// A figure of a text: the figure as written, and its key (the number without its separators, a point for the decimal sign,
// and the unit sign: "5 %" and "5 €" are two figures, "99,98" and "99,98 %" too).
export interface Figure {
  readonly key: string;
  readonly written: string;
}

// The figures of a text. A single digit with no unit is not one: it is too common to mean a repeat.
export function figures(text: string): Figure[] {
  return [...text.matchAll(FIGURE)].flatMap(([written, number, unit = '']) =>
    unit === '' && /^\d$/.test(number)
      ? []
      : [{ key: figureKey(number, unit), written }],
  );
}

// The number without its separators, with a point for a comma decimal, and its unit sign: "1 000,5 €" is "1000.5€".
function figureKey(number: string, unit: string): string {
  const digits = number.replace(SEPARATORS, '');
  const decimal = digits.includes(',')
    ? digits.replace(/\./g, '').replace(',', '.')
    : digits;
  return decimal + unit;
}

function countKeys(list: readonly Figure[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const { key } of list) counts.set(key, (counts.get(key) ?? 0) + 1);
  return counts;
}

// The figures that a heading of a section writes and the section writes again: its text, without its calls to action
// and code, holds the figure more times than its headings do. A figure is reported once, under the first heading that
// writes it. Header and footer are not read, as for the claims.
export function repeatedFigures(
  sections: readonly PageSection[],
): RepeatedFigure[] {
  return compared(sections).flatMap((section) => {
    const text = readSegments(section, true).join('\n');
    const inText = countKeys(figures(text));
    const headed = section.headings.flatMap((heading) =>
      figures(flat(heading)).map((figure) => ({
        ...figure,
        heading: flat(heading),
      })),
    );
    const inHeadings = countKeys(headed);
    const reported = new Set<string>();
    return headed.flatMap(({ key, written, heading }) => {
      if (
        reported.has(key) ||
        (inText.get(key) ?? 0) <= (inHeadings.get(key) ?? 0)
      )
        return [];
      reported.add(key);
      return [{ section: section.name, figure: written, heading }];
    });
  });
}

// The whole analysis of a page: sections is a list of { name, tag, text, headings: [text], skip: [text] }, skip
// being the text of calls to action and code, which is left out of the claims.
export function analyze(sections: readonly PageSection[]): CopyAnalysis {
  const headings = sections.flatMap((section) =>
    section.headings.map((text) => ({
      section: section.name,
      text: flat(text),
    })),
  );
  return {
    claims: repeatedClaims(sections),
    headingWords: repeatedHeadingWords(headings),
    weakHeadings: weakHeadings(headings),
    metaCopy: metaCopy(sections),
    repeatedFigures: repeatedFigures(sections),
    repeatedInSection: repeatedInSection(sections),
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
}: ReadSectionsOptions): PageSection[] {
  let elements: HTMLElement[] = [
    ...document.querySelectorAll<HTMLElement>(selector),
  ].filter((element) => !element.parentElement?.closest(selector));
  if (
    !elements.some(
      (element) => element.tagName !== 'HEADER' && element.tagName !== 'FOOTER',
    )
  ) {
    const container: HTMLElement =
      document.querySelector<HTMLElement>('main') ??
      document.querySelector<HTMLElement>('#root, #app') ??
      document.body;
    elements = [...container.children].filter(
      (element): element is HTMLElement =>
        element instanceof HTMLElement && !!element.innerText?.trim(),
    );
  }
  const counts: Record<string, number> = {};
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
        skip: [...element.querySelectorAll<HTMLElement>('a, button, pre, code')]
          .filter(
            (item) =>
              !item.matches('a, button') ||
              item.innerText.trim().split(/\s+/).length <= maxActionWords,
          )
          .flatMap((item) =>
            item.innerText.split('\n').map((line) => line.trim()),
          )
          .filter(Boolean),
        blocks: [...element.querySelectorAll<HTMLElement>(metaSelector)]
          .filter(
            (item) =>
              !item.closest(sampleNoteSelector) &&
              parseFloat(getComputedStyle(item).fontSize) > maxSmallPrintSize,
          )
          .map((item): PageBlock => ({
            kind: /^H\d$/.test(item.tagName) ? 'heading' : 'item',
            text: item.innerText.trim().replace(/\s+/g, ' '),
          }))
          .filter((block) => block.text),
        headings: [...element.querySelectorAll<HTMLElement>(headingSelector)]
          .map((heading) =>
            heading.innerText
              .split('\n')
              .map((line) => line.replace(/\s+/g, ' ').trim())
              .filter(Boolean)
              .join('\n'),
          )
          .filter(Boolean),
      },
    ];
  });
}

// The kinds of the remarks the report prints: the accept list names them (see judgeRemarks).
const WEAK_HEADING = 'weak-heading';
const META_COPY = 'meta-copy';
const REPEATED_FIGURE = 'repeated-figure';
const REPEATED_IN_SECTION = 'repeated-in-section';

// The place and the detail of a repeated figure, as the report and the finding print them.
const figureWhere = ({ section, figure }: RepeatedFigure): string =>
  '[' + section + '] "' + figure + '"';
const inSectionWhere = ({ section, other }: RepeatedInSection): string =>
  '[' + section + '] "' + other + '"';
const inSectionDetail = ({ heading }: RepeatedInSection): string =>
  'restates the heading "' +
  heading +
  '": the second should add to the heading, not restate it';
const figureDetail = ({ heading }: RepeatedFigure): string =>
  'in the heading "' +
  heading +
  '" and again in the section: give it once, where it proves most';

// The report, as lines of text. The sections read the least severe first: the most repeated words, the accepted remarks
// (INFO), the weak headings, the meta copy, the repeated figures and the repeated segments of a section (WARN), and the repeated claims last (FAIL), so that a reader that keeps
// the end of the output keeps the failures.
export function formatReport(
  sections: readonly PageSection[],
  result: CopyAnalysis,
  accepted: readonly Finding[] = [],
): string[] {
  const lines: string[] = [];
  lines.push(
    'sections: ' +
      sections.length +
      ' (' +
      sections.map((section) => section.name).join(', ') +
      ')',
  );
  lines.push('');
  lines.push(
    '(a) most repeated across headings (in at least ' +
      MIN_HEADING_REPEATS +
      ' headings)',
  );
  for (const entry of result.headingWords.pairs.slice(
    0,
    REPORT_HEADING_WORDS_LIMIT,
  ))
    lines.push('  "' + entry.text + '" x' + entry.count);
  for (const entry of result.headingWords.words.slice(
    0,
    REPORT_HEADING_WORDS_LIMIT,
  ))
    lines.push('  ' + entry.text + ' x' + entry.count);
  if (result.headingWords.pairs.length + result.headingWords.words.length === 0)
    lines.push('  none');
  lines.push('');
  for (const finding of accepted) lines.push(formatFinding(finding));
  if (accepted.length > 0) lines.push('');
  lines.push(
    '(b) headings that are not statements or answers: ' +
      result.weakHeadings.length,
  );
  for (const heading of result.weakHeadings)
    lines.push(
      '  [' + heading.section + '] "' + heading.text + '": ' + heading.reason,
    );
  if (result.weakHeadings.length > 0) lines.push(acceptHintLine(WEAK_HEADING));
  lines.push('');
  lines.push(
    "(c) WARN meta copy, which describes the mock-up instead of the buyer's gain: " +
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
  if (result.metaCopy.length > 0) lines.push(acceptHintLine(META_COPY));
  lines.push('');
  lines.push(
    '(d) WARN repeated figures, given in a heading and again in its section: ' +
      result.repeatedFigures.length,
  );
  for (const figure of result.repeatedFigures)
    lines.push('  ' + figureWhere(figure) + ': ' + figureDetail(figure));
  if (result.repeatedFigures.length > 0)
    lines.push(acceptHintLine(REPEATED_FIGURE));
  lines.push('');
  lines.push(
    '(e) WARN repeated in section, a segment that restates one of its headings: ' +
      result.repeatedInSection.length,
  );
  for (const restated of result.repeatedInSection)
    lines.push(
      '  ' + inSectionWhere(restated) + ': ' + inSectionDetail(restated),
    );
  if (result.repeatedInSection.length > 0)
    lines.push(acceptHintLine(REPEATED_IN_SECTION));
  lines.push('');
  lines.push('(f) repeated claims: ' + result.claims.length);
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
  return lines;
}

/** The kind of the finding of a repeated claim: the gate's summary prints it as a FAIL. */
export const REPEATED_CLAIM = 'repeated-claim';

/** The repeated claims as FAIL findings: the place is the sentence, the detail the one it repeats. */
export function claimFindings(claims: readonly RepeatedClaim[]): Finding[] {
  return claims.map(({ a, b, overlap }) =>
    createFinding(
      'FAIL',
      REPEATED_CLAIM,
      '[' + a.section + '] "' + a.text + '"',
      'repeats [' +
        b.section +
        '] "' +
        b.text +
        '" (' +
        Math.round(overlap * 100) +
        '% overlap)',
    ),
  );
}

/**
 * The remarks of an analysis judged by the accept list of the project: a weak heading or a meta copy that an entry
 * accepts is taken out of the remarks and listed in accepted, as an INFO accepted finding (see accept.ts). The remarks
 * are WARN findings of the kinds weak-heading, meta-copy, repeated-figure and repeated-in-section, one for each heading, block, figure or restated segment, in the order of the analysis;
 * findings holds them all, the accepted ones included, as the report prints them.
 */
export function judgeRemarks(
  result: CopyAnalysis,
  accept: readonly AcceptEntry[],
): {
  readonly result: CopyAnalysis;
  readonly accepted: Finding[];
  readonly findings: Finding[];
} {
  const weak = result.weakHeadings.map(({ section, text, reason }) =>
    createFinding(
      'WARN',
      WEAK_HEADING,
      '[' + section + '] "' + text + '"',
      reason,
    ),
  );
  const meta = result.metaCopy.map(({ section, text, word }) =>
    createFinding(
      'WARN',
      META_COPY,
      '[' + section + '] "' + text + '"',
      'says "' + word + '"',
    ),
  );
  const figured = result.repeatedFigures.map((figure) =>
    createFinding(
      'WARN',
      REPEATED_FIGURE,
      figureWhere(figure),
      figureDetail(figure),
    ),
  );
  const restated = result.repeatedInSection.map((segment) =>
    createFinding(
      'WARN',
      REPEATED_IN_SECTION,
      inSectionWhere(segment),
      inSectionDetail(segment),
    ),
  );
  const judged = applyAccepted(
    [...weak, ...meta, ...figured, ...restated],
    accept,
  );
  const kept = (index: number): boolean => judged[index].kind !== ACCEPTED_KIND;
  return {
    result: {
      ...result,
      weakHeadings: result.weakHeadings.filter((_, index) => kept(index)),
      metaCopy: result.metaCopy.filter((_, index) => kept(weak.length + index)),
      repeatedFigures: result.repeatedFigures.filter((_, index) =>
        kept(weak.length + meta.length + index),
      ),
      repeatedInSection: result.repeatedInSection.filter((_, index) =>
        kept(weak.length + meta.length + figured.length + index),
      ),
    },
    accepted: judged.filter((finding) => finding.kind === ACCEPTED_KIND),
    findings: judged,
  };
}
