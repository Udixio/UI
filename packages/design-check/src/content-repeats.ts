// Finds what the content files repeat: udixio-design content [--project <dir>]
// Reads every content file of `design/content/` (the design skill's step 2: one file per page, its sections under
// `### <n>. <name>` headings) and prints each figure or quoted line of copy that appears in more than one section, on
// one page or across pages. What every page repeats by design is left out: the sections of the header and the footer,
// the labels of actions, the lines that only say where a fact comes from or ask a question, and a recall on another page that links to where
// the fact is stated (a line with `→ /path`), once per page. Exit 0 nothing repeats, 1 a repeat, 2 usage.
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseFlags, STRING, UsageError, type FlagSet } from './args';
import type { Command } from './dispatch';
import { EXIT_FINDINGS, EXIT_OK, type ExitCode } from './exit-codes';
import { consoleIo, type CommandIo } from './io';
import { projectDirOf } from './target';

export const CONTENT_DIR = 'design/content';
export const USAGE = 'usage: udixio-design content [--project <dir>]';
/** The site plan of the content folder: it lists what pages hold, it is not a page. */
const NOT_PAGES = new Set(['site.md']);
/** A section that every page repeats: the header, the navigation, the footer. */
const SHARED_SECTION =
  /\b(header|en-tête|entête|footer|pied de page|navigation|nav|menu|kopfzeile|fußzeile|cabecera|pie de página)\b/i;
/** A line that lists sources or asks something: it names facts, it does not show them. */
const NOTE_LINE =
  /^\s*[-*]?\s*(s'appuie sur|s’appuie sur|rests on|based on|sources?|question|status|statut|note)\s*:/i;
const RECALL = /→\s*\//;
/** An action: a label that leads somewhere. */
const ACTION_LINE = /[»”"]\s*→/;
/** Quoted copy: «…», “…” or "…", long enough to be a line of copy rather than a word. */
const QUOTED = /«\s*([^»]{12,}?)\s*»|“([^”]{12,}?)”|"([^"]{12,}?)"/g;
/** A figure with what it counts: an amount, a rate, a duration, a count of things. */
const FIGURE =
  /(?<![\w,.])\d[\d\s ]*(?:[.,]\d+)?\s?(?:%|€|\$|£|k€|M|millions?|milliards?|billion|million|min(?:utes?)?|h|heures?|hours?|jours?|days?|semaines?|weeks?|mois|months?|ans?|years?|pays|countries|devises|currencies)(?![\w])/gi;

/** One place a figure or a line of copy is given. */
export interface Occurrence {
  readonly page: string;
  readonly section: string;
  readonly line: number;
  readonly recall: boolean;
}

const normalise = (text: string) =>
  text
    .toLowerCase()
    .replace(/[\s ]+/g, ' ')
    .replace(/[.,;:!?]+$/, '')
    .trim();

/** The figures and quoted lines of one content file, by section. */
export function contentItems(
  page: string,
  text: string,
): Map<string, Occurrence[]> {
  const items = new Map<string, Occurrence[]>();
  let section: string | null = null;
  let shared = false;
  text.split('\n').forEach((line, index) => {
    const heading = /^###\s+(.*)$/.exec(line);
    if (heading) {
      section = heading[1].trim();
      shared = SHARED_SECTION.test(section);
      return;
    }
    if (/^#{1,2}\s/.test(line)) {
      section = null;
      return;
    }
    if (section === null || shared || NOTE_LINE.test(line)) return;
    const found = new Set<string>();
    // The label of an action is not copy: the main action is meant to come back where the visitor is ready.
    if (!ACTION_LINE.test(line))
      for (const m of line.matchAll(QUOTED))
        found.add(normalise(m[1] ?? m[2] ?? m[3]));
    for (const m of line.matchAll(FIGURE)) found.add(normalise(m[0]));
    for (const item of found) {
      if (!item) continue;
      const list = items.get(item) ?? [];
      list.push({
        page,
        section,
        line: index + 1,
        recall: RECALL.test(line),
      });
      items.set(item, list);
    }
  });
  return items;
}

/** The items given in more than one section, leaving out one linked recall per other page. */
export function contentRepeats(
  pages: ReadonlyArray<readonly [string, string]>,
): Array<{ item: string; places: Occurrence[] }> {
  const all = new Map<string, Occurrence[]>();
  for (const [page, text] of pages)
    for (const [item, list] of contentItems(page, text))
      all.set(item, [...(all.get(item) ?? []), ...list]);
  const repeats: Array<{ item: string; places: Occurrence[] }> = [];
  for (const [item, list] of all) {
    const bySection = new Map<string, Occurrence>();
    for (const o of list) {
      const key = o.page + '#' + o.section;
      if (!bySection.has(key)) bySection.set(key, o);
    }
    const places = [...bySection.values()];
    const stated = places.filter((o) => !o.recall);
    const home = new Set(stated.map((o) => o.page));
    const recallsSeen = new Set<string>();
    // A recall is excused when the fact is stated in full elsewhere and it is the page's only recall of it.
    const excused = (o: Occurrence) => {
      if (!o.recall || home.has(o.page) || stated.length === 0) return false;
      if (recallsSeen.has(o.page)) return false;
      recallsSeen.add(o.page);
      return true;
    };
    const counted = places.filter((o) => !excused(o));
    if (counted.length > 1) repeats.push({ item, places: counted });
  }
  return repeats.sort((a, b) => b.places.length - a.places.length);
}

/** Runs the command through io and resolves the exit code. */
export async function runContent(
  argv: readonly string[],
  io: CommandIo = consoleIo,
): Promise<ExitCode> {
  const args = parseFlags(argv, { '--project': STRING } as FlagSet, USAGE);
  const dir = join(projectDirOf(args), CONTENT_DIR);
  const files = (await readdir(dir).catch(() => []))
    .filter((f) => f.endsWith('.md') && !NOT_PAGES.has(f))
    .sort();
  if (files.length === 0)
    throw new UsageError(`no content file in ${CONTENT_DIR}/\n` + USAGE);
  const pages = await Promise.all(
    files.map(
      async (f) =>
        [f.replace(/\.md$/, ''), await readFile(join(dir, f), 'utf8')] as const,
    ),
  );
  const repeats = contentRepeats(pages);
  for (const { item, places } of repeats)
    io.stdout(
      `repeat "${item}": ` +
        places.map((o) => `${o.page}.md:${o.line} (${o.section})`).join(', '),
    );
  io.stdout(
    repeats.length === 0
      ? `content: ${files.length} pages, nothing repeated`
      : `content: ${files.length} pages, ${repeats.length} repeats: keep each where it does its job, cut or reword the others, or recall it in a line that links there`,
  );
  return repeats.length === 0 ? EXIT_OK : EXIT_FINDINGS;
}

export const contentCommand: Command = {
  summary:
    'lists the figures and lines of copy that the content files repeat, within a page and across pages',
  run: (args) => runContent(args),
};
