import { readdir, readFile } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { createFinding, type Finding } from '../finding';
import { loadThemeColorKeys } from '../theme-color-keys';
import { reactExtractor } from './extract-react';
import { templateExtractor } from './extract-unsupported';
import type { Extractor, Framework, LintFile } from './model';
import type { LintRule, RuleContext, UiAdapter } from './rule';
import { RULES } from './rules';
import { Suppressions } from './suppression';
import { detectUiAdapter } from './ui-adapter';

/** The folder of a project the lint reads. */
export const SOURCE_FOLDER = 'src';
/** The extractors, one per way of writing a view; the first that knows the extension of a file reads it. */
export const EXTRACTORS: readonly Extractor[] = [
  reactExtractor,
  templateExtractor,
];

const IGNORED_SEGMENTS = new Set(['node_modules']);
// Generated files are not written by hand; an index.html is the page shell of a project, not one of its templates.
const IGNORED_FILE = /(?:^|\/)index\.html$|\.generated\./;
const MAX_LISTED_FILES = 3;

export const UNSUPPORTED_KIND = 'lint-unsupported';
export const PARSE_ERROR_KIND = 'parse-error';
export const SILENCED_KIND = 'lint-silenced';

const FRAMEWORK_LABELS: Readonly<Record<Framework, string>> = {
  react: 'React',
  angular: 'Angular',
  svelte: 'Svelte',
};

export interface LintOptions {
  /** The theme's colour names in kebab-case; the project's theme.config.ts gives them when not set. */
  readonly themeColorKeys?: ReadonlySet<string>;
  /** The Udixio UI adapter the project has; its package.json says when not set. */
  readonly uiAdapter?: UiAdapter | null;
  readonly rules?: readonly LintRule[];
  readonly extractors?: readonly Extractor[];
}

export interface LintReport {
  readonly findings: readonly Finding[];
  /** How many files were read (the ones that did not parse included). */
  readonly files: number;
}

/** The files of the source folder a lint reads, as paths relative to the project, in order. */
async function sourceFiles(
  root: string,
  extractors: readonly Extractor[],
): Promise<{ path: string; extractor: Extractor }[]> {
  const entries = await readdir(join(root, SOURCE_FOLDER), { recursive: true });
  const files: { path: string; extractor: Extractor }[] = [];
  for (const entry of entries) {
    const path = [SOURCE_FOLDER, ...entry.split(sep)].join('/');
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
  return files.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
}

/** A file that was read: its model, and what its comments silence. */
interface ReadFile {
  readonly file: LintFile;
  readonly suppressions: Suppressions;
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
    const silencer = suppressions.silencing(rule.name, violation.position.line);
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

/**
 * Lints the source folder of a project with the rules of the design system. Resolves the findings: one per place a
 * rule objects to (FAIL or WARN as the rule says), a FAIL for a file that does not parse, and an INFO for each
 * framework whose files cannot be read yet.
 */
export async function lintProject(
  projectDir: string,
  options: LintOptions = {},
): Promise<LintReport> {
  const root = resolve(projectDir);
  const extractors = options.extractors ?? EXTRACTORS;
  const rules = options.rules ?? RULES;

  const files: ReadFile[] = [];
  const findings: Finding[] = [];
  const unsupported = new Map<Framework, string[]>();
  let read = 0;
  for (const { path, extractor } of await sourceFiles(root, extractors)) {
    const text = await readFile(join(root, path), 'utf8');
    const extraction = extractor.extract(path, text);
    if (extraction.status === 'unsupported') {
      unsupported.set(extraction.framework, [
        ...(unsupported.get(extraction.framework) ?? []),
        path,
      ]);
      continue;
    }
    read += 1;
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
    const context: RuleContext = {
      themeColorKeys:
        options.themeColorKeys ?? (await loadThemeColorKeys(root)),
      uiAdapter:
        options.uiAdapter !== undefined
          ? options.uiAdapter
          : await detectUiAdapter(root),
    };
    for (const read of files) findings.push(...checkFile(read, rules, context));
  }
  findings.push(...unsupportedFindings(unsupported));
  return { findings, files: read };
}
