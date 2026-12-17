// Checks the site map against the code: udixio-design site-map [--changed | --stamp <page>] [--project <dir>]
// The site map is `design/site/`: an `index.md` listing the pages, and one `<page>.md` per page saying what it says
// (the design skill's references/site-map.md). Each page map names the files it was read from on a `Sources:` line,
// each with the fingerprint of the file as it was then (`src/pages/Home.tsx#1a2b3c4d`). This command prints, per page,
// whether its map still matches its files, every page file no map covers, every fact stated in full on two pages, and
// every action that leads to a page the index does not list. `--stamp <page>` writes the current fingerprints into that
// page's `Sources:` line, once its map has been rewritten. `--changed` reads only what the journal of the dev server
// recorded since the last reading (changes.ts): the maps that read a changed file, and the changed page files no map
// reads; without a watcher it checks everything. Exit 0 the map matches the code, 1 a finding, 2 usage.
import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { BOOLEAN, parseFlags, STRING, UsageError, type FlagSet } from './args';
import {
  pendingChanges,
  setPendingChanges,
  takeChanges,
  watcherStarted,
} from './changes';
import type { Command } from './dispatch';
import { EXIT_FINDINGS, EXIT_OK, type ExitCode } from './exit-codes';
import { consoleIo, type CommandIo } from './io';
import { projectDirOf } from './target';

export const SITE_MAP_DIR = 'design/site';
export const SITE_INDEX = 'index.md';
export const USAGE =
  'usage: udixio-design site-map [--changed | --stamp <page>] [--project <dir>]';
/** The folders where frameworks keep their pages, relative to the project. */
export const PAGE_DIRS: readonly string[] = [
  'src/pages',
  'src/routes',
  'src/app',
];
const PAGE_FILE = /\.(tsx|jsx|ts|js|svelte|vue|astro|html|md|mdx)$/;
const TEST_FILE = /\.(test|spec)\.[a-z]+$/;
const FINGERPRINT_LENGTH = 8;

const FLAGS: FlagSet = {
  '--project': STRING,
  '--stamp': STRING,
  '--changed': BOOLEAN,
};

/** A file a page map was read from, and its fingerprint then (null when never stamped). */
export interface MapSource {
  readonly file: string;
  readonly fingerprint: string | null;
}

/** What the command reads of one page map. */
export interface PageMap {
  readonly page: string;
  readonly sources: readonly MapSource[];
  /** Each quoted fact of its `Facts:` lines. */
  readonly facts: readonly string[];
  /** Each internal target of its `Actions:` lines (`"label" → /path`). */
  readonly targets: readonly string[];
}

/** The fingerprint of a file's bytes: the start of their sha256, in hex. */
export function fingerprint(bytes: Buffer | string): string {
  return createHash('sha256')
    .update(bytes)
    .digest('hex')
    .slice(0, FINGERPRINT_LENGTH);
}

/** Reads a page map's text. */
export function parsePageMap(page: string, text: string): PageMap {
  const sources: MapSource[] = [];
  const facts: string[] = [];
  const targets: string[] = [];
  for (const line of text.split('\n')) {
    const sourcesLine = /^Sources:\s*(.*)$/.exec(line);
    if (sourcesLine)
      for (const item of sourcesLine[1].split(','))
        if (item.trim()) {
          const [file, mark] = item.trim().split('#');
          sources.push({
            file: file.trim(),
            fingerprint: mark?.trim() || null,
          });
        }
    if (/^Facts:/.test(line))
      for (const quoted of line.matchAll(/"([^"]+)"/g))
        facts.push(quoted[1].trim());
    if (/^Actions:/.test(line))
      for (const target of line.matchAll(/→\s*(\/[^\s,;]*)/g))
        targets.push(target[1]);
  }
  return { page, sources, facts, targets };
}

/** The paths the index lists as pages: every `(/path)` it holds. */
export function indexPaths(text: string): Set<string> {
  return new Set([...text.matchAll(/\((\/[^)\s]*)\)/g)].map((m) => m[1]));
}

/** A finding of the command: one line, as printed. */
export type SiteMapFinding = string;

/**
 * Compares the maps with the code: `current` gives each file's fingerprint now, null when it is gone; `pageFiles` are
 * the files of the page folders; `paths` the pages the index lists (null without an index).
 */
export function compareSiteMap(
  maps: readonly PageMap[],
  current: (file: string) => string | null,
  pageFiles: readonly string[],
  paths: ReadonlySet<string> | null,
): SiteMapFinding[] {
  const findings: SiteMapFinding[] = [];
  for (const map of maps) {
    if (map.sources.length === 0)
      findings.push(`no-sources ${map.page}: its map names no Sources line`);
    for (const source of map.sources) {
      const now = current(source.file);
      if (now === null)
        findings.push(`stale ${map.page}: ${source.file} is gone`);
      else if (source.fingerprint === null)
        findings.push(
          `unstamped ${map.page}: ${source.file} (run site-map --stamp ${map.page})`,
        );
      else if (source.fingerprint !== now)
        findings.push(
          `stale ${map.page}: ${source.file} changed since the map was written`,
        );
    }
  }
  const mapped = new Set(maps.flatMap((m) => m.sources.map((s) => s.file)));
  for (const file of pageFiles)
    if (!mapped.has(file))
      findings.push(`unmapped ${file}: no page map reads it`);
  const factPages = new Map<string, string[]>();
  for (const map of maps)
    for (const fact of new Set(map.facts))
      factPages.set(fact, [...(factPages.get(fact) ?? []), map.page]);
  for (const [fact, pages] of factPages)
    if (pages.length > 1)
      findings.push(`repeat "${fact}": stated in full on ${pages.join(', ')}`);
  if (paths !== null)
    for (const map of maps)
      for (const target of new Set(map.targets))
        if (!paths.has(target.split('#')[0] || '/'))
          findings.push(
            `dead-link ${map.page}: ${target} is not a page of the index`,
          );
  return findings;
}

/** Rewrites the `Sources:` line of a page map with the fingerprints `current` gives. */
export function stampPageMap(
  text: string,
  current: (file: string) => string | null,
): string {
  return text.replace(/^Sources:\s*(.*)$/m, (_line, list: string) => {
    const files = list
      .split(',')
      .map((item) => item.trim().split('#')[0].trim())
      .filter(Boolean);
    for (const file of files)
      if (current(file) === null)
        throw new UsageError(
          `${file}, named on the Sources line, is not in the project`,
        );
    return 'Sources: ' + files.map((f) => `${f}#${current(f)}`).join(', ');
  });
}

async function listFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
  const files: string[] = [];
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await listFiles(path)));
    else files.push(path);
  }
  return files;
}

/** Runs the command through io and resolves the exit code. */
export async function runSiteMap(
  argv: readonly string[],
  io: CommandIo = consoleIo,
): Promise<ExitCode> {
  const args = parseFlags(argv, FLAGS, USAGE);
  const project = projectDirOf(args);
  const mapDir = join(project, SITE_MAP_DIR);
  const cache = new Map<string, string | null>();
  const current = (file: string): string | null => cache.get(file) ?? null;
  const load = async (file: string) => {
    if (!cache.has(file))
      cache.set(
        file,
        await readFile(join(project, file)).then(fingerprint, () => null),
      );
  };
  const mapFiles = (await readdir(mapDir).catch(() => []))
    .filter((f) => f.endsWith('.md') && f !== SITE_INDEX)
    .sort();
  if (mapFiles.length === 0)
    throw new UsageError(`no page map in ${SITE_MAP_DIR}/\n` + USAGE);

  const stamp = args.string('--stamp');
  if (stamp !== null) {
    const name = stamp.replace(/\.md$/, '') + '.md';
    if (!mapFiles.includes(name))
      throw new UsageError(`no page map ${SITE_MAP_DIR}/${name}`);
    const text = await readFile(join(mapDir, name), 'utf8');
    for (const source of parsePageMap(name, text).sources)
      await load(source.file);
    await writeFile(join(mapDir, name), stampPageMap(text, current));
    io.stdout(`stamped ${SITE_MAP_DIR}/${name}`);
    return EXIT_OK;
  }

  const changed =
    args.has('--changed') && (await watcherStarted(project))
      ? new Set([
          ...(await pendingChanges(project)),
          ...(await takeChanges(project)),
        ])
      : null;
  if (changed !== null && changed.size === 0) {
    io.stdout('site map: no file changed since the last reading');
    return EXIT_OK;
  }

  const allMaps = await Promise.all(
    mapFiles.map(async (f) =>
      parsePageMap(
        f.replace(/\.md$/, ''),
        await readFile(join(mapDir, f), 'utf8'),
      ),
    ),
  );
  // With the journal, only the maps that read a changed file are compared, and only changed files can be unmapped.
  const maps =
    changed === null
      ? allMaps
      : allMaps.filter((m) => m.sources.some((s) => changed.has(s.file)));
  for (const map of maps) for (const s of map.sources) await load(s.file);
  const allPageFiles = (
    await Promise.all(PAGE_DIRS.map((d) => listFiles(join(project, d))))
  )
    .flat()
    .map((f) => relative(project, f))
    .filter((f) => PAGE_FILE.test(f) && !TEST_FILE.test(f))
    .sort();
  const mappedAnywhere = new Set(
    allMaps.flatMap((m) => m.sources.map((s) => s.file)),
  );
  const pageFiles =
    changed === null
      ? allPageFiles
      : allPageFiles.filter((f) => changed.has(f) && !mappedAnywhere.has(f));
  const index = await readFile(join(mapDir, SITE_INDEX), 'utf8').catch(
    () => null,
  );
  const findings = compareSiteMap(
    maps,
    current,
    pageFiles,
    index === null ? null : indexPaths(index),
  ).filter((f) => changed === null || /^(stale|unstamped|unmapped) /.test(f));
  if (changed !== null)
    await setPendingChanges(
      project,
      [...changed].filter((file) =>
        findings.some((f) => f.includes(' ' + file)),
      ),
    );
  if (index === null && changed === null)
    findings.push(`no-index: ${SITE_MAP_DIR}/${SITE_INDEX} lists no pages`);
  for (const finding of findings) io.stdout(finding);
  io.stdout(
    findings.length === 0
      ? `site map: ${maps.length} pages${changed === null ? '' : ' read a changed file'}, all match the code`
      : `site map: ${maps.length} pages${changed === null ? '' : ' read a changed file'}, ${findings.length} findings`,
  );
  return findings.length === 0 ? EXIT_OK : EXIT_FINDINGS;
}

export const siteMapCommand: Command = {
  summary:
    'checks design/site/ against the code: stale or missing page maps, repeated facts, dead links',
  run: (args) => runSiteMap(args),
};
