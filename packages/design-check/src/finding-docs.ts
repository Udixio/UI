// The "see" lines a command prints after its findings: the docs page that explains each kind of finding, with the base of
// the documentation resolved as the docs command resolves it (docs.ts). The findings print kind by kind, and the see line
// of a kind follows its findings; an INFO finding has none.
import { acceptHintLine } from './accept';
import { docsBase, docsPageUrl } from './docs';
import { formatFinding, type Finding, type FindingLevel } from './finding';
import { FINDING_DOCS } from './finding-docs-table';
import type { CommandIo } from './io';

// The order the levels print in: the least severe first, so that the FAIL lines are the last ones of a list, and a reader
// that keeps the end of an output keeps the failures.
const LEVEL_ORDER: Readonly<Record<FindingLevel, number>> = {
  INFO: 0,
  WARN: 1,
  FAIL: 2,
};

/** The findings of one level and kind, in the order they were found. */
export interface FindingBlock<
  F extends Pick<Finding, 'level' | 'kind'> = Finding,
> {
  readonly level: FindingLevel;
  readonly kind: string;
  readonly findings: readonly F[];
}

/**
 * Groups findings into blocks of one level and kind: the INFO blocks, then the WARN ones, then the FAIL ones. Within a
 * level the kinds keep the order they first appear in, and the findings of a kind stay together in the order they were
 * found.
 */
export function findingBlocks<F extends Pick<Finding, 'level' | 'kind'>>(
  findings: readonly F[],
): FindingBlock<F>[] {
  const blocks = new Map<
    string,
    { level: FindingLevel; kind: string; findings: F[] }
  >();
  for (const finding of findings) {
    const key = finding.level + ' ' + finding.kind;
    const block = blocks.get(key) ?? {
      level: finding.level,
      kind: finding.kind,
      findings: [],
    };
    block.findings.push(finding);
    blocks.set(key, block);
  }
  return [...blocks.values()].sort(
    (a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level],
  );
}

/** The docs page of a block's kind; none for an INFO finding, and none for a kind with no page. */
export function docsPageOf(
  block: Pick<FindingBlock, 'level' | 'kind'>,
): string | undefined {
  if (block.level === 'INFO') return undefined;
  return Object.hasOwn(FINDING_DOCS, block.kind)
    ? FINDING_DOCS[block.kind]
    : undefined;
}

/** The "see" line of a block, through base; null when the block has no docs page. */
export function seeLine(
  block: Pick<FindingBlock, 'level' | 'kind'>,
  base: string,
): string | null {
  const page = docsPageOf(block);
  return page === undefined ? null : 'see ' + docsPageUrl(base, page);
}

/**
 * The base of the docs the "see" lines of findings need (UDIXIO_DOCS_URL, else docsUrl of the project's design.json,
 * else the public site), or null when no line needs one, so that nothing is read.
 */
export async function findingDocsBase(
  projectDir: string,
  findings: readonly Pick<Finding, 'level' | 'kind'>[],
  env?: Readonly<Record<string, string | undefined>>,
): Promise<string | null> {
  const needed = findingBlocks(findings).some(
    (block) => docsPageOf(block) !== undefined,
  );
  return needed ? docsBase(projectDir, env) : null;
}

/**
 * The lines a block prints after its findings: the "see" line of its docs page, when it has one and the base is known,
 * then, for a WARN, the entry that accepts its kind (acceptHintLine). Printed once per block, so once per kind.
 */
export function trailerLines(
  block: Pick<FindingBlock, 'level' | 'kind'>,
  base: string | null,
): string[] {
  const see = base === null ? null : seeLine(block, base);
  const accept = block.level === 'WARN' ? [acceptHintLine(block.kind)] : [];
  return see === null ? accept : [see, ...accept];
}

/**
 * Prints the findings through io, block by block (findingBlocks): the lines of a kind's findings, then its trailer
 * lines (trailerLines). The findings are handed over as values too (CommandIo.findings).
 */
export async function printFindings(
  io: Pick<CommandIo, 'stdout' | 'findings'>,
  findings: readonly Finding[],
  projectDir: string,
  env?: Readonly<Record<string, string | undefined>>,
): Promise<void> {
  io.findings?.(findings);
  const base = await findingDocsBase(projectDir, findings, env);
  for (const block of findingBlocks(findings)) {
    for (const finding of block.findings) io.stdout(formatFinding(finding));
    for (const line of trailerLines(block, base)) io.stdout(line);
  }
}
