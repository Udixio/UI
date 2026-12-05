/**
 * The exit codes of the CLI. 0: no FAIL finding. 1: a FAIL finding. 2: a usage error. 3: the tool itself could not run
 * (no server, no browser), so that a failing tool is never read as a failing page.
 */
export const EXIT_OK = 0;
export const EXIT_FINDINGS = 1;
export const EXIT_USAGE = 2;
export const EXIT_INFRASTRUCTURE = 3;

export type ExitCode =
  | typeof EXIT_OK
  | typeof EXIT_FINDINGS
  | typeof EXIT_USAGE
  | typeof EXIT_INFRASTRUCTURE;
