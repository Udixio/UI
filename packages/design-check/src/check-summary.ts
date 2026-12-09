// The summary the check gate prints (check.ts) once its stages end. For each stage: what it sent to stderr, and its WARN
// and FAIL findings with the lines that belong to them (the see line of the kind's docs page, and for a WARN the accept
// entry that takes its kind). Then one line per accept entry that took a finding of this run, and one line for the lint
// findings a comment silenced, in place of the INFO lines that repeat them. Last, the result line. The banners are not
// here: the gate prints each one as its stage starts.
// When everything does not fit in the budget, the FAIL lines are kept before the WARN lines, and both before the accepted
// and silenced lines; the result always stays. One line, just before the result, counts what was left out.
// The whole output of the stages is in the log, which the summary names.
import {
  ACCEPTED_KIND,
  acceptingEntryOf,
  agreedSuffix,
  placeOf,
} from './accept';
import type { AcceptEntry } from './design-config';
import { formatFinding, type Finding } from './finding';
import { findingBlocks, trailerLines } from './finding-docs';
import { SILENCED_KIND } from './lint/kinds';

/** A stage as the gate ran it: its name, what it sent to stderr, and the findings it handed over. */
export interface StageReport {
  readonly name: string;
  readonly stderr: readonly string[];
  readonly findings: readonly Finding[];
}

export interface SummaryOptions {
  readonly stages: readonly StageReport[];
  /** The base of the "see" lines, null when no line needs one. */
  readonly base: string | null;
  /** The log the whole output is in, as the summary names it; null when the log could not be written. */
  readonly log: string | null;
  /** The last line of the gate. */
  readonly result: string;
  /** The most characters the summary may take, a newline after each line counted. */
  readonly budget: number;
}

/** What a line left out counts as: a FAIL or WARN finding, or an accepted or silenced line (INFO). */
type Counted = 'FAIL' | 'WARN' | 'INFO';

/**
 * A line of the summary. The lines are kept in the order FAIL, WARN, INFO, so that the
 * failures stay when the summary is cut; a see or accept line is kept only with a finding of its block.
 */
interface Piece {
  readonly text: string;
  readonly kind: Counted;
  /** What the line counts as when it is left out: null for a line that is not counted (see, accept, stderr). */
  readonly counted: Counted | null;
  /** The finding block a see or accept line belongs to. */
  readonly block: object | null;
}

const PRIORITY = ['FAIL', 'WARN', 'INFO'] as const;

// The printed size of a line: its characters and its newline.
export const printedSize = (text: string): number => text.length + 1;

const plural = (count: number, word: string): string =>
  count + ' ' + word + (count === 1 ? '' : 's');

// The line of an accept entry that took findings in this run.
function acceptedLine(entry: AcceptEntry, count: number): string {
  return (
    'accepted ' +
    entry.kind +
    (entry.where === undefined ? '' : ' at ' + entry.where) +
    ': ' +
    plural(count, 'finding') +
    ': ' +
    entry.reason +
    agreedSuffix(entry)
  );
}

// The file of a lint finding: its place without the line number.
function fileOf(finding: Finding): string {
  const place = placeOf(finding);
  const colon = place.lastIndexOf(':');
  return colon < 0 ? place : place.slice(0, colon);
}

// The pieces of a stage, in the order the summary prints them: what it sent to stderr, then the findings of each WARN
// block and of each FAIL block, each block followed by its see and accept lines.
function stagePieces(stage: StageReport, base: string | null): Piece[] {
  const pieces: Piece[] = [
    ...stage.stderr.map((text): Piece => ({
      text,
      kind: 'FAIL',
      counted: null,
      block: null,
    })),
  ];
  const blocks = findingBlocks(stage.findings);
  for (const level of ['WARN', 'FAIL'] as const)
    for (const block of blocks) {
      if (block.level !== level) continue;
      for (const finding of block.findings)
        pieces.push({
          text: formatFinding(finding),
          kind: level,
          counted: level,
          block,
        });
      for (const text of trailerLines(block, base))
        pieces.push({ text, kind: level, counted: null, block });
    }
  return pieces;
}

// An accept entry as the summary keys and prints it: its reason and its agreed words on one line, whatever their line breaks.
const oneLine = (text: string): string => text.replace(/\s+/g, ' ').trim();
const summaryEntry = (entry: AcceptEntry): AcceptEntry => ({
  ...entry,
  reason: oneLine(entry.reason),
  ...(entry.agreed === undefined ? {} : { agreed: oneLine(entry.agreed) }),
});

// The key of an accept entry. Each command reads the accept list itself, so one entry is another object in each stage's
// findings: entries are told apart by what they say, and by the words the user agreed to.
function entryKey(entry: AcceptEntry): string {
  return JSON.stringify([
    entry.kind,
    entry.where ?? null,
    entry.reason,
    entry.agreed ?? null,
  ]);
}

// The accepted and silenced lines: one line per accept entry that took findings in this run, in the order the entries
// first took one, then one line for the lint findings a comment silenced.
function summaryPieces(stages: readonly StageReport[]): Piece[] {
  const took = new Map<string, { entry: AcceptEntry; count: number }>();
  const silencedFiles = new Set<string>();
  let silenced = 0;
  for (const stage of stages)
    for (const finding of stage.findings) {
      if (finding.level !== 'INFO') continue;
      if (finding.kind === ACCEPTED_KIND) {
        const accepting = acceptingEntryOf(finding);
        if (accepting === undefined) continue;
        const entry = summaryEntry(accepting);
        const key = entryKey(entry);
        const count = (took.get(key)?.count ?? 0) + 1;
        took.set(key, { entry, count });
      } else if (finding.kind === SILENCED_KIND) {
        silenced += 1;
        silencedFiles.add(fileOf(finding));
      }
    }
  const pieces: Piece[] = [];
  for (const { entry, count } of took.values())
    pieces.push({
      text: acceptedLine(entry, count),
      kind: 'INFO',
      counted: 'INFO',
      block: null,
    });
  if (silenced > 0)
    pieces.push({
      text:
        'lint-silenced: ' +
        plural(silenced, 'finding') +
        ' in ' +
        plural(silencedFiles.size, 'file'),
      kind: 'INFO',
      counted: 'INFO',
      block: null,
    });
  return pieces;
}

// Where the whole output is, as the summary says it: in the log, or nowhere when the log could not be written.
const whereOutput = (log: string | null): string =>
  log === null ? 'the log could not be written' : 'all are in ' + log;

// The line that counts what the summary leaves out: its findings, and its accepted and silenced lines.
function omissionLine(
  counts: Readonly<Record<Counted, number>>,
  log: string | null,
): string {
  const accepted =
    counts.INFO > 0
      ? ' and ' + plural(counts.INFO, 'accepted or silenced line')
      : '';
  return (
    '... ' +
    counts.FAIL +
    ' FAIL and ' +
    counts.WARN +
    ' WARN findings' +
    accepted +
    ' left out of this summary: ' +
    whereOutput(log)
  );
}

/**
 * The lines the gate prints: all of them when they fit in the budget. Otherwise the result, and as many of
 * the other lines as fit, the FAIL lines first, then the WARN lines, then the accepted and silenced lines. The line before
 * the result counts what was left out.
 */
export function summarize(options: SummaryOptions): string[] {
  const { stages, base, log, result, budget } = options;
  const pieces: Piece[] = [
    ...stages.flatMap((stage) => stagePieces(stage, base)),
    ...summaryPieces(stages),
  ];
  const resultSize = printedSize(result);
  const whole = pieces.reduce(
    (sum, piece) => sum + printedSize(piece.text),
    resultSize,
  );
  if (whole <= budget) return [...pieces.map((piece) => piece.text), result];

  const all: Record<Counted, number> = { FAIL: 0, WARN: 0, INFO: 0 };
  for (const piece of pieces)
    if (piece.counted !== null) all[piece.counted] += 1;
  // The omission line is sized with every kind of line counted, so that it fits whatever is left out.
  let room = budget - resultSize - printedSize(omissionLine(all, log));
  const kept = new Set<Piece>();
  const keptBlocks = new Set<object>();
  for (const pass of PRIORITY)
    for (const piece of pieces) {
      if (piece.kind !== pass) continue;
      if (
        piece.counted === null &&
        piece.block !== null &&
        !keptBlocks.has(piece.block)
      )
        continue;
      if (printedSize(piece.text) > room) continue;
      kept.add(piece);
      room -= printedSize(piece.text);
      if (piece.counted !== null && piece.block !== null)
        keptBlocks.add(piece.block);
    }

  const left: Record<Counted, number> = { FAIL: 0, WARN: 0, INFO: 0 };
  const printed: string[] = [];
  let omitted = false;
  for (const piece of pieces) {
    if (kept.has(piece)) {
      printed.push(piece.text);
      continue;
    }
    omitted = true;
    if (piece.counted !== null) left[piece.counted] += 1;
  }
  if (omitted)
    printed.push(
      left.FAIL + left.WARN + left.INFO > 0
        ? omissionLine(left, log)
        : '... some lines left out of this summary: ' + whereOutput(log),
    );
  printed.push(result);
  return printed;
}
