// Checks the copy of a rendered page for repetition: udixio-design copy [--url <origin>] [--project <dir>] [--path /]
// The page is rendered by the project's server in Playwright (React renders client-side, so the built HTML holds no
// copy) and its text is read, per top-level section, header and footer, from innerText. See copycheck.ts for what is
// reported. Exits 1 when a repeated claim is found, 0 otherwise (the other parts are advice), 2 on usage and 3 when the
// page could not be rendered.
import { parseFlags, type FlagSet } from './args';
import { scrollThroughPage } from './capture';
import {
  analyze,
  formatReport,
  judgeRemarks,
  readSections,
  type PageSection,
  type ReadSectionsOptions,
} from './copycheck';
import type { Command } from './dispatch';
import { EXIT_FINDINGS, EXIT_OK, type ExitCode } from './exit-codes';
import { consoleIo, type CommandIo } from './io';
import { TOP_LEVEL_SELECTOR } from './page-checks';
import { withProjectPage } from './project-page';
import {
  loadTarget,
  readTargetArgs,
  TARGET_FLAGS,
  TARGET_USAGE,
  type TargetArgs,
} from './target';
import { readAccept } from './design-config';
import { formatFinding } from './finding';

export const USAGE = 'usage: udixio-design copy ' + TARGET_USAGE;

const FLAGS: FlagSet = { ...TARGET_FLAGS };

// What the page reading takes as a heading, as a call to action (a link or a button of at most this many words), as a
// block that meta copy is read from, and as small print or a sample note (skipped).
export const HEADING_SELECTOR = 'h1, h2, h3';
export const MAX_ACTION_WORDS = 6;
export const META_SELECTOR = 'h1, h2, h3, h4, h5, h6, li';
export const MAX_SMALL_PRINT_SIZE = 13;
export const SAMPLE_NOTE_SELECTOR = '[data-sample-note]';

export const READ_OPTIONS: ReadSectionsOptions = {
  selector: TOP_LEVEL_SELECTOR,
  headingSelector: HEADING_SELECTOR,
  maxActionWords: MAX_ACTION_WORDS,
  metaSelector: META_SELECTOR,
  maxSmallPrintSize: MAX_SMALL_PRINT_SIZE,
  sampleNoteSelector: SAMPLE_NOTE_SELECTOR,
};

/** Renders the project's page and resolves its sections (see readSections). */
export async function extractSections(
  targetArgs: TargetArgs,
): Promise<PageSection[]> {
  const target = await loadTarget(targetArgs);
  const { value } = await withProjectPage(
    target,
    async ({ page, viewport }) => {
      // Content revealed on scroll is in the text only once it has been scrolled to.
      await scrollThroughPage(page, viewport.height);
      return page.evaluate(readSections, READ_OPTIONS);
    },
  );
  return value;
}

/** Runs the copy check the command line asks for, prints its report through io and resolves the exit code. */
export async function runCopy(
  argv: readonly string[],
  io: CommandIo = consoleIo,
): Promise<ExitCode> {
  const target = readTargetArgs(parseFlags(argv, FLAGS, USAGE));
  const sections = await extractSections(target);
  const judged = judgeRemarks(
    analyze(sections),
    await readAccept(target.projectDir),
  );
  for (const line of formatReport(sections, judged.result)) io.stdout(line);
  for (const finding of judged.accepted) io.stdout(formatFinding(finding));
  return judged.result.claims.length === 0 ? EXIT_OK : EXIT_FINDINGS;
}

export const copyCommand: Command = {
  summary: 'the repetition and meta copy of the rendered page',
  run: (args) => runCopy(args),
};
