// A reference: udixio-design ref <url> [--name <slug>] [--project <dir>]. It captures a page on the open web (the client's
// current site, a product page, a page the user admires) into <project>/.udixio/refs/<name>/, so that the design agent can
// put its own captures beside the company's real material. The name is read from the URL by default (adyen-com-fr-fr).
// The page is opened as it is: the project's server is not started. The files: the first screen and the full page at 1440
// and at 390 pixels, the outline of the page's top blocks (outline-<width>.json), one PNG per block (all of them at 1440,
// the header and two blocks at 390), and the load and the scroll as filmstrips at 1440, in normal and in reduced motion;
// capture.json lists them with the url, the date and the banner. A cookie banner: the control that refuses the non-essential
// cookies is clicked, and no other; a page without one is captured as it is, and a banner that no control refuses gets an
// INFO line.
// Prints the absolute paths written, one per line, then the INFO findings. Exit codes: 0 done, 2 a usage mistake (a bad URL
// or name), 3 the page could not be captured (no browser, a navigation failure, an error status).
import { STRING, UsageError, parseFlags, type FlagSet } from '../args';
import type { Command } from '../dispatch';
import { printFindings } from '../finding-docs';
import { EXIT_OK, type ExitCode } from '../exit-codes';
import { consoleIo, type CommandIo } from '../io';
import { projectDirOf } from '../target';
import { captureReference } from './ref-capture';
import { checkRefName, checkRefUrl, defaultRefName } from './ref-name';

export const USAGE =
  'usage: udixio-design ref <url> [--name <slug>] [--project <dir>]';

const FLAGS: FlagSet = {
  '--name': STRING,
  '--project': STRING,
};

// The one argument that is not a flag: the URL of the page.
const MAX_POSITIONALS = 1;

/** What the command line asks for: the page, the folder name of its captures, and the project they are written in. */
export interface RefOptions {
  readonly url: string;
  readonly name: string;
  readonly projectDir: string;
}

/** Reads the command line; throws a UsageError carrying the usage on a mistake, or a UsageError naming a bad URL or name. */
export function parseRefArgs(argv: readonly string[]): RefOptions {
  const args = parseFlags(argv, FLAGS, USAGE, MAX_POSITIONALS);
  const [given] = args.positionals;
  if (given === undefined)
    throw new UsageError('ref needs the URL of the page to capture\n' + USAGE);
  const url = checkRefUrl(given);
  const name = args.string('--name');
  return {
    url,
    name: name === null ? defaultRefName(url) : checkRefName(name),
    projectDir: projectDirOf(args),
  };
}

/** Captures the page the command line asks for, prints the paths and the findings through io, and resolves the exit code. */
export async function runRef(
  argv: readonly string[],
  io: CommandIo = consoleIo,
): Promise<ExitCode> {
  const options = parseRefArgs(argv);
  const { paths, findings } = await captureReference(options);
  for (const path of paths) io.stdout(path);
  await printFindings(io, findings, options.projectDir);
  return EXIT_OK;
}

export const refCommand: Command = {
  summary: 'a page of the web as a reference: its screens, blocks and motion',
  run: (args) => runRef(args),
};
