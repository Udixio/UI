// Prints a page of the documentation as markdown: udixio-design docs <path> [--project <dir>]
// The page is fetched from the .md mirror of the documentation site: <base>/<path>.md ("theme/colors" is
// <base>/theme/colors.md; a path that already ends in .md, .txt or .json is fetched as it is, so "llms.txt" is
// <base>/llms.txt). The base is UDIXIO_DOCS_URL, else "docsUrl" of .udixio/design.json, else the public site. Exit 0 the
// page was printed, 2 usage or no such page, 3 the documentation could not be reached.
import { parseFlags, STRING, UsageError, type FlagSet } from './args';
import { readDesignConfig } from './design-config';
import type { Command } from './dispatch';
import { EXIT_OK, type ExitCode } from './exit-codes';
import { consoleIo, type CommandIo } from './io';
import { projectDirOf } from './target';

export const DOCS_URL_ENV = 'UDIXIO_DOCS_URL';
/** The public documentation site: the `site` of apps/doc's astro.config.ts. */
export const PUBLIC_DOCS_URL = 'https://ui.udixio.fr';
export const USAGE = 'usage: udixio-design docs <path> [--project <dir>]';
// A request for a page waits this long for an answer.
const FETCH_TIMEOUT_MS = 15000;
const MIRRORED_EXTENSIONS = /\.(md|txt|json)$/;
const NOT_FOUND = 404;

const FLAGS: FlagSet = { '--project': STRING };

/** The base of the documentation: the environment, the project's design.json, the public site. Without a trailing slash. */
export async function docsBase(
  projectDir: string,
  env: Readonly<Record<string, string | undefined>> = process.env,
): Promise<string> {
  const base =
    env[DOCS_URL_ENV] ||
    (await readDesignConfig(projectDir)).docsUrl ||
    PUBLIC_DOCS_URL;
  return base.replace(/\/+$/, '');
}

/** The address of a docs page's markdown: base and path joined, ".md" added unless the path has a mirrored extension. */
export function docsPageUrl(base: string, path: string): string {
  const page = path.replace(/^\/+/, '').replace(/\/+$/, '');
  return base + '/' + page + (MIRRORED_EXTENSIONS.test(page) ? '' : '.md');
}

/** Prints the docs page the command line names through io and resolves the exit code. */
export async function runDocs(
  argv: readonly string[],
  io: CommandIo = consoleIo,
): Promise<ExitCode> {
  const args = parseFlags(argv, FLAGS, USAGE, 1);
  const [path] = args.positionals;
  if (path === undefined || path.replace(/\//g, '') === '')
    throw new UsageError('docs needs the path of a page\n' + USAGE);
  const url = docsPageUrl(await docsBase(projectDirOf(args)), path);
  const response = await fetch(url, {
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (response.status === NOT_FOUND)
    throw new UsageError('no docs page at ' + url);
  if (!response.ok)
    throw new Error(url + ' answered with status ' + response.status);
  io.stdout((await response.text()).replace(/\n$/, ''));
  return EXIT_OK;
}

export const docsCommand: Command = {
  summary:
    'prints a documentation page as markdown (docs llms.txt, docs theme/colors)',
  run: (args) => runDocs(args),
};
