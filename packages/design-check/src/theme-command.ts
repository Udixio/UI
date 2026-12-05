// What a project's theme does to the colours it was given: udixio-design theme [--project <dir>]. See theme-check.ts.
import { parseFlags, STRING, type FlagSet } from './args';
import type { Command } from './dispatch';
import type { ExitCode } from './exit-codes';
import { consoleIo, type CommandIo } from './io';
import { projectDirOf } from './target';
import { runThemeCheck } from './theme-check';

export const USAGE = 'usage: udixio-design theme [--project <dir>]';

const FLAGS: FlagSet = { '--project': STRING };

/** Runs the theme check on the project the command line names and resolves the exit code. */
export function runTheme(
  argv: readonly string[],
  io: CommandIo = consoleIo,
): Promise<ExitCode> {
  return runThemeCheck([projectDirOf(parseFlags(argv, FLAGS, USAGE))], io);
}

export const themeCommand: Command = {
  summary: 'what the theme does to the colours it was given',
  run: (args) => runTheme(args),
};
