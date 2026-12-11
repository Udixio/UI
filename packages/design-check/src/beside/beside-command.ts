// The project's page beside a reference: udixio-design beside <name> [--section <n> --block <m> [--width 1440|390]]
//   [--url <origin>] [--project <dir>] [--path /]
// The name is the folder of a reference that ref captured (in .udixio/refs). Without a section, <project>/.udixio/beside/<name>/
// gets three pictures: first-screen-1440.png (the project's first screen and the reference's, at 1440 pixels), page-1440.png
// and page-390.png (the full pages, side by side). With --section and --block, it gets section-<n>-block-<mm>-<width>.png:
// the project's section n (numbered as shot and probe number them) beside the reference's block mm at the width, 1440 by
// default or 390. Each side is labelled: "yours", and "reference: <name>". Prints the absolute paths written, one per line,
// then the findings. A page with no visible text, or one that throws, is a FAIL finding, and its pictures are written all the
// same. Exit codes: 0 done, 1 a FAIL finding (the page), 2 a usage mistake (no such reference, no such block, no such section),
// 3 the pictures could not be made (no browser, no server, a reference that lacks its first screen).
import { integer, parseFlags, UsageError, type FlagSet } from '../args';
import type { Command } from '../dispatch';
import { EXIT_FINDINGS, EXIT_OK, type ExitCode } from '../exit-codes';
import { printFindings } from '../finding-docs';
import { consoleIo, type CommandIo } from '../io';
import { DEFAULT_WIDTH } from '../page-session';
import { STILLS } from '../ref/ref-capture';
import { readTargetArgs, TARGET_FLAGS, TARGET_USAGE } from '../target';
import { beside, type BesideRequest, type BlockPair } from './beside';

export const USAGE =
  'usage: udixio-design beside <name> [--section <n> --block <m> [--width 1440|390]] ' +
  TARGET_USAGE;

const FLAGS: FlagSet = {
  ...TARGET_FLAGS,
  '--section': integer(1),
  '--block': integer(0),
  '--width': integer(1),
};

// The widths the reference's blocks are taken at: the widths of its stills, the first of which takes every block.
const BLOCK_WIDTHS: readonly number[] = STILLS.map(({ width }) => width);
// The one argument that is not a flag: the name of the reference.
const MAX_POSITIONALS = 1;

/** Reads the command line; throws a UsageError carrying the usage on a mistake. */
export function parseBesideArgs(argv: readonly string[]): BesideRequest {
  const args = parseFlags(argv, FLAGS, USAGE, MAX_POSITIONALS);
  const [name] = args.positionals;
  if (name === undefined)
    throw new UsageError(
      'beside needs the name of a reference that ref captured, such as adyen-com-fr-fr\n' +
        USAGE,
    );
  const section = args.integer('--section');
  const block = args.integer('--block');
  const width = args.integer('--width');
  if ((section === null) !== (block === null))
    throw new UsageError(
      '--section and --block go together: the section of the project beside the block of the reference\n' +
        USAGE,
    );
  if (section === null && width !== null)
    throw new UsageError(
      '--width goes with --section and --block: the full pages are read at 1440 and at 390 pixels\n' +
        USAGE,
    );
  if (width !== null && !BLOCK_WIDTHS.includes(width))
    throw new UsageError(
      '--width needs ' +
        BLOCK_WIDTHS.join(' or ') +
        ', the widths the blocks of a reference are taken at\n' +
        USAGE,
    );
  const pair: BlockPair | null =
    section === null || block === null
      ? null
      : { section, block, width: width ?? DEFAULT_WIDTH };
  return { target: readTargetArgs(args), name, pair };
}

/** Makes the pictures the command line asks for, prints their paths and the findings through io, and resolves the exit code. */
export async function runBeside(
  argv: readonly string[],
  io: CommandIo = consoleIo,
): Promise<ExitCode> {
  const request = parseBesideArgs(argv);
  const { paths, findings } = await beside(request);
  for (const path of paths) io.stdout(path);
  await printFindings(io, findings, request.target.projectDir);
  return findings.some((finding) => finding.level === 'FAIL')
    ? EXIT_FINDINGS
    : EXIT_OK;
}

export const besideCommand: Command = {
  summary: "the project's page beside a reference that ref captured, in PNGs",
  run: (args) => runBeside(args),
};
