// The end of the CLI's process: a process that has not ended by the end of the grace period is ended with the command's
// code, and a line on stderr says so. The clock is faked, so the grace period is not waited for.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EXIT_GRACE_MS, exitAfterGrace } from './exit-guard';

describe('exitAfterGrace', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('ends the process with the code of the command once the grace period has passed, and says so', () => {
    const lines: string[] = [];
    const codes: number[] = [];
    exitAfterGrace(3, {
      writeLine: (line) => lines.push(line),
      exit: (code) => codes.push(code),
    });
    vi.advanceTimersByTime(EXIT_GRACE_MS - 1);
    expect(codes).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(codes).toEqual([3]);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/the command has ended, but its process did not/);
  });

  it('keeps the grace period it is given', () => {
    const codes: number[] = [];
    exitAfterGrace(0, {
      graceMs: 100,
      writeLine: () => undefined,
      exit: (code) => codes.push(code),
    });
    vi.advanceTimersByTime(99);
    expect(codes).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(codes).toEqual([0]);
  });
});
