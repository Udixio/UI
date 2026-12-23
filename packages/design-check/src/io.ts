import type { Finding } from './finding';

/** The output of a command: one line at a time, as the terminal would print it. */
export interface CommandIo {
  readonly stdout: (line: string) => void;
  readonly stderr: (line: string) => void;
  /**
   * The findings a command prints as finding lines, handed over as values, once per list: the check gate reads them to
   * summarise a stage (check-summary.ts). A terminal has no use for them: the lines are printed already.
   */
  readonly findings?: (findings: readonly Finding[]) => void;
}

/** The terminal. */
export const consoleIo: CommandIo = {
  stdout: (line) => console.log(line),
  stderr: (line) => console.error(line),
};
