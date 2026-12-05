import { parseFlags, STRING, type FlagSet } from '../args';
import type { Command } from '../dispatch';
import type { ExitCode } from '../exit-codes';
import { consoleIo, type CommandIo } from '../io';
import { projectDirOf } from '../target';

export const LINT_COMMAND_USAGE = 'usage: udixio-design lint [--project <dir>]';

const FLAGS: FlagSet = { '--project': STRING };

/**
 * Lints the project the command line names and resolves the exit code. The rules are loaded when it runs: the
 * TypeScript compiler the lint reads files with is not light, and the other commands do not need it.
 */
export async function runLintCommand(
  argv: readonly string[],
  io: CommandIo = consoleIo,
): Promise<ExitCode> {
  const projectDir = projectDirOf(parseFlags(argv, FLAGS, LINT_COMMAND_USAGE));
  const { runLint } = await import('./run-lint');
  return runLint([projectDir], io);
}

/** The `lint` command. */
export const lintCommand: Command = {
  summary: "checks the project's source against the design system's rules",
  run: (args) => runLintCommand(args),
};
