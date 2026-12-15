import { readdir, readFile, stat } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { createFinding, type Finding } from '../finding';
import { readManifest } from '../manifest';
import {
  detectProject,
  type Framework as ProjectFramework,
} from '../project-kind';
import { loadThemeColorKeys } from '../theme-snapshot';
import { extractorsFor } from './extractors';
import { SILENCED_KIND } from './kinds';
import { checkedPaths, pathExists } from './lint-paths';
import type { Extractor, Framework, LintFile } from './model';
import type { LintRule, RuleContext, UiAdapter } from './rule';
import { RULES } from './rules';
import { sourceFolderCandidates } from './source-folders';
import { Suppressions } from './suppression';
import { detectUiAdapter } from './ui-adapter';

const IGNORED_SEGMENTS = new Set(['node_modules']);
// Generated files are not written by hand, and an index.html is the page shell of a project, not one of its templates.
// Test and story files show or assert classes on purpose: none of these files is read.
const IGNORED_FILE =
  /(?:^|\/)index\.html$|\.generated\.|\.(?:test|stories)\.[^/]+$/;
const MAX_LISTED_FILES = 3;

export const UNSUPPORTED_KIND = 'lint-unsupported';
export const PARSE_ERROR_KIND = 'parse-error';
export { SILENCED_KIND };
export const NO_SOURCE_KIND = 'lint-no-source';
export const THEME_UNAVAILABLE_KIND = 'theme-unavailable';

const FRAMEWORK_LABELS: Readonly<Record<Framework, string>> = {
  react: 'React',
  angular: 'Angular',
  svelte: 'Svelte',
};

export interface LintOptions {
  /** The theme's colour names in kebab-case. Not given: those of the project's theme, when it has one. */
  readonly themeColorKeys?: ReadonlySet<string>;
  /** The Udixio UI adapter the project has; its package.json says when not set. */
  readonly uiAdapter?: UiAdapter | null;
  readonly rules?: readonly LintRule[];
  /** The extractors that read the files: not given, those of the project's framework (see extractorsFor). */
  readonly extractors?: readonly Extractor[];
  /** The folders and files to read, relative to the project. Not given: the source folders of the project. */
  readonly paths?: readonly string[];
}

export interface LintReport {
  readonly findings: readonly Finding[];
  /** How many files were read (the ones that did not parse included). */
  readonly files: number;
}

/** A file to read, with the extractor that reads it. */
interface SourceFile {
  readonly path: string;
  readonly extractor: Extractor;
}

/** A file that was read: its model, and what its comments silence. */
interface ReadFile {
  readonly file: LintFile;
  readonly suppressions: Suppressions;
}

const isFolder = (path: string): Promise<boolean> =>
  stat(path).then(
    (entry) => entry.isDirectory(),
    () => false,
  );

/** The files under a folder of the project, as paths relative to the project. The ignored folders are not entered. */
async function filesUnder(root: string, folder: string): Promise<string[]> {
  const found: string[] = [];
  for (const entry of await readdir(join(root, folder), {
    withFileTypes: true,
  })) {
    if (IGNORED_SEGMENTS.has(entry.name)) continue;
    const path = folder === '.' ? entry.name : `${folder}/${entry.name}`;
    if (entry.isDirectory()) found.push(...(await filesUnder(root, path)));
    else if (entry.isFile()) found.push(path);
  }
  return found;
}

/** The files a lint reads in the folders and files given, each with the extractor that reads it, in the order of their paths. */
async function sourceFiles(
  root: string,
  paths: readonly string[],
  extractors: readonly Extractor[],
): Promise<SourceFile[]> {
  const found = new Set<string>();
  for (const path of paths) {
    const under = (await isFolder(join(root, path)))
      ? await filesUnder(root, path)
      : [path];
    for (const file of under) found.add(file);
  }
  const files: SourceFile[] = [];
  for (const path of [...found].sort()) {
    const extractor = extractors.find((candidate) =>
      candidate.extensions.has(extname(path)),
    );
    if (
      extractor !== undefined &&
      !path.split('/').some((segment) => IGNORED_SEGMENTS.has(segment)) &&
      !IGNORED_FILE.test(path)
    )
      files.push({ path, extractor });
  }
  return files;
}

/** The source folders among the candidates that exist in the project, as they are named. */
async function existingFolders(
  root: string,
  candidates: readonly string[],
): Promise<string[]> {
  const existing: string[] = [];
  for (const candidate of candidates)
    if (await pathExists(join(root, candidate))) existing.push(candidate);
  return existing;
}

/**
 * The findings of the rules on a file, in the order of a reader: by place in the file, then in the order of the rules.
 * A finding a comment silences is not a FAIL or a WARN any more, but it is not dropped: it becomes an INFO that says
 * what was silenced and why.
 */
function checkFile(
  { file, suppressions }: ReadFile,
  rules: readonly LintRule[],
  context: RuleContext,
): Finding[] {
  const found = rules.flatMap((rule) =>
    rule.check(file, context).map((violation) => ({ rule, violation })),
  );
  found.sort(
    (a, b) => a.violation.position.offset - b.violation.position.offset,
  );
  return found.map(({ rule, violation }) => {
    const where = file.path + ':' + violation.position.line;
    const silencer = suppressions.silencing(rule.name, violation.position);
    if (silencer === null)
      return createFinding(rule.level, rule.name, where, violation.message);
    return createFinding(
      'INFO',
      SILENCED_KIND,
      where,
      `${rule.name} silenced in source (${silencer.reason ?? 'no reason given'}): ${violation.message}`,
    );
  });
}

/** Tells, for each framework whose files are not read yet, that they were not linted. */
function unsupportedFindings(
  unsupported: ReadonlyMap<Framework, string[]>,
): Finding[] {
  return [...unsupported].map(([framework, paths]) => {
    const listed = paths.slice(0, MAX_LISTED_FILES).join(', ');
    const more = paths.length > MAX_LISTED_FILES ? ', ...' : '';
    return createFinding(
      'INFO',
      UNSUPPORTED_KIND,
      framework,
      `${paths.length} ${FRAMEWORK_LABELS[framework]} file${paths.length === 1 ? '' : 's'} not linted (${listed}${more}): the lint reads React JSX only for now, so these files were not checked against the design rules`,
    );
  });
}

/** Says that there is no source folder to lint: an INFO, so that a project without one passes. */
function noSourceFinding(candidates: readonly string[]): Finding {
  return createFinding(
    'INFO',
    NO_SOURCE_KIND,
    'project',
    `no source folder to lint (${candidates.join(', ')}): nothing was checked`,
  );
}

/** Says that the rules which need the theme's colour names were skipped, as the project has no theme. */
function themeUnavailableFinding(skipped: readonly LintRule[]): Finding {
  return createFinding(
    'INFO',
    THEME_UNAVAILABLE_KIND,
    '@udixio/theme',
    `not installed in the project, so the colour names are unknown: ${skipped
      .map((rule) => rule.name)
      .join(', ')} skipped`,
  );
}

/** The framework the project is written for, from its package.json: unknown when it has none. */
async function frameworkOf(root: string): Promise<ProjectFramework> {
  return detectProject((await readManifest(root)) ?? {}).framework;
}

/**
 * Lints the folders and files a project names, or its source folders, with the rules of the design system. Resolves
 * the findings: one per place a rule objects to (FAIL or WARN as the rule says), a FAIL for a file that does not
 * parse, an INFO for each framework whose files cannot be read yet, and an INFO when there is nothing to read.
 */
export async function lintProject(
  projectDir: string,
  options: LintOptions = {},
): Promise<LintReport> {
  const root = resolve(projectDir);
  const extractors =
    options.extractors ?? extractorsFor(await frameworkOf(root));
  const rules = options.rules ?? RULES;
  const named = options.paths !== undefined && options.paths.length > 0;
  const candidates = named ? [] : await sourceFolderCandidates(root);
  const paths = named
    ? await checkedPaths(root, options.paths ?? [])
    : await existingFolders(root, candidates);
  if (paths.length === 0)
    return { findings: [noSourceFinding(candidates)], files: 0 };

  const files: ReadFile[] = [];
  const findings: Finding[] = [];
  const unsupported = new Map<Framework, string[]>();
  let filesRead = 0;
  for (const { path, extractor } of await sourceFiles(
    root,
    paths,
    extractors,
  )) {
    const text = await readFile(join(root, path), 'utf8');
    const extraction = extractor.extract(path, text);
    if (extraction.status === 'unsupported') {
      unsupported.set(extraction.framework, [
        ...(unsupported.get(extraction.framework) ?? []),
        path,
      ]);
      continue;
    }
    filesRead += 1;
    if (extraction.status === 'error') {
      findings.push(
        createFinding(
          'FAIL',
          PARSE_ERROR_KIND,
          path + ':' + extraction.line,
          extraction.message,
        ),
      );
    } else
      files.push({
        file: extraction.file,
        suppressions: new Suppressions(text),
      });
  }

  if (files.length > 0) {
    const themeColorKeys =
      options.themeColorKeys ?? (await loadThemeColorKeys(root));
    const usable =
      themeColorKeys === null
        ? rules.filter((rule) => !rule.needsTheme)
        : rules;
    const skipped = rules.filter((rule) => !usable.includes(rule));
    if (skipped.length > 0) findings.push(themeUnavailableFinding(skipped));
    const context: RuleContext = {
      themeColorKeys: themeColorKeys ?? new Set<string>(),
      uiAdapter:
        options.uiAdapter !== undefined
          ? options.uiAdapter
          : await detectUiAdapter(root),
    };
    for (const read of files)
      findings.push(...checkFile(read, usable, context));
  }
  findings.push(...unsupportedFindings(unsupported));
  return { findings, files: filesRead };
}
