import type { Finding } from '../finding';
import type { CommandIo } from '../io';

/** A CommandIo that keeps the lines a command printed and the findings it handed over, for the test to read. */
export interface RecordedIo extends CommandIo {
  readonly out: string[];
  readonly err: string[];
  readonly found: Finding[];
}

export function recordIo(): RecordedIo {
  const out: string[] = [];
  const err: string[] = [];
  const found: Finding[] = [];
  return {
    out,
    err,
    found,
    stdout: (line) => out.push(line),
    stderr: (line) => err.push(line),
    findings: (list) => found.push(...list),
  };
}
