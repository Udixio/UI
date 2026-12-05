import type { CommandIo } from '../io';

/** A CommandIo that keeps the lines a command printed, for the test to read. */
export interface RecordedIo extends CommandIo {
  readonly out: string[];
  readonly err: string[];
}

export function recordIo(): RecordedIo {
  const out: string[] = [];
  const err: string[] = [];
  return {
    out,
    err,
    stdout: (line) => out.push(line),
    stderr: (line) => err.push(line),
  };
}
