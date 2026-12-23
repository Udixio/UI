// The end of the CLI's process. Once a command has ended, its process is given a grace period to end on its own. When it has
// not ended by then, it is ended with the command's code, and stderr says so. The timer does not keep the process alive by
// itself, so a process that ends on its own is not held open by it.

/** How long a process may go on after its command has ended, in milliseconds. */
export const EXIT_GRACE_MS = 5000;

export interface ExitGuard {
  /** The grace period, in milliseconds: EXIT_GRACE_MS when not given. */
  readonly graceMs?: number;
  /** Where the line that says the process was ended goes: stderr when not given. */
  readonly writeLine?: (line: string) => void;
  /** Ends the process: process.exit when not given. */
  readonly exit?: (code: number) => void;
}

/** Ends the process with code once the grace period has passed. Returns at once. */
export function exitAfterGrace(code: number, guard: ExitGuard = {}): void {
  const graceMs = guard.graceMs ?? EXIT_GRACE_MS;
  const writeLine =
    guard.writeLine ??
    ((line: string): void => {
      process.stderr.write(line + '\n');
    });
  const exit = guard.exit ?? ((value: number): void => process.exit(value));
  const timer = setTimeout(() => {
    writeLine(
      'udixio-design: the command has ended, but its process did not: the process is stopped with exit code ' +
        code,
    );
    exit(code);
  }, graceMs);
  timer.unref();
}
