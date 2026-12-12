import type { Formatter } from './format';

/** What every command works with. */
export interface CommandContext {
  /** The app's root: the directory of its package.json and of the lockfile. */
  root: string;
  formatter: Formatter;
  /** Writes one line of the command's report. */
  log(line: string): void;
}

/** A command's exit code: 0 when it did all it was asked, 1 otherwise. */
export type ExitCode = 0 | 1;
