import { parseFlags, STRING, UsageError, type FlagSet } from '../args';
import type { Command } from '../dispatch';
import type { ExitCode } from '../exit-codes';
import { consoleIo, type CommandIo } from '../io';
import { projectDirOf } from '../target';
import { LintPathError } from './lint-paths';

export const LINT_USAGE =
  'usage: udixio-design lint [--project <dir>] [paths...]';

const FLAGS: FlagSet = { '--project': STRING };

/**
 * Lints the project the command line names: the folders and files after the flags, or its source folders when there
 * are none. The rules are loaded when it runs: the TypeScript compiler the lint reads files with is not light, and the
 * other commands do not need it.
 */
export async function runLintCommand(
  argv: readonly string[],
  io: CommandIo = consoleIo,
): Promise<ExitCode> {
  const args = parseFlags(argv, FLAGS, LINT_USAGE, Number.POSITIVE_INFINITY);
  const { runLint } = await import('./run-lint');
  try {
    return await runLint(projectDirOf(args), args.positionals, io);
  } catch (error) {
    if (error instanceof LintPathError)
      throw new UsageError(error.message + '\n' + LINT_USAGE);
    throw error;
  }
}

/** The `lint` command. */
export const lintCommand: Command = {
  summary: "checks the project's source against the design system's rules",
  run: (args) => runLintCommand(args),
};
