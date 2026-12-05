import { resolve } from 'node:path';
import { STRING, UsageError, type FlagSet, type ParsedArgs } from './args';
import {
  isHttpUrl,
  readDesignConfig,
  type DesignConfig,
} from './design-config';

/** The options every command that reads a page takes. */
export const TARGET_FLAGS: FlagSet = {
  '--url': STRING,
  '--project': STRING,
  '--path': STRING,
};

/** The usage of TARGET_FLAGS, for the usage line of a command. */
export const TARGET_USAGE = '[--url <origin>] [--project <dir>] [--path /]';

/** The page a command reads, as the command line gives it. */
export interface TargetArgs {
  /** The project directory, absolute. */
  readonly projectDir: string;
  /** --url: a server that already runs. */
  readonly url: string | null;
  /** The path of the page on the server, "/" by default. */
  readonly path: string;
}

/** The page a command reads, with the project's .udixio/design.json. */
export interface Target extends TargetArgs {
  readonly config: DesignConfig;
}

/** The project directory of the command line: --project, else the working directory. */
export function projectDirOf(args: ParsedArgs): string {
  return resolve(args.string('--project') ?? process.cwd());
}

/** Reads TARGET_FLAGS from a parsed command line. */
export function readTargetArgs(args: ParsedArgs): TargetArgs {
  const url = args.string('--url');
  if (url !== null && !isHttpUrl(url))
    throw new UsageError('--url needs an origin such as http://localhost:5173');
  const path = args.string('--path') ?? '/';
  if (!path.startsWith('/'))
    throw new UsageError('--path needs a path that starts with "/"');
  return { projectDir: projectDirOf(args), url, path };
}

/** The target and the project's design.json. */
export async function loadTarget(args: TargetArgs): Promise<Target> {
  return { ...args, config: await readDesignConfig(args.projectDir) };
}
