import { describe, expect, it } from 'vitest';
import { createTiming, timingEnabled } from './timing';

describe('timingEnabled', () => {
  it('is on for any value but nothing and 0', () => {
    expect(timingEnabled(undefined)).toBe(false);
    expect(timingEnabled('')).toBe(false);
    expect(timingEnabled('0')).toBe(false);
    expect(timingEnabled('1')).toBe(true);
    expect(timingEnabled('yes')).toBe(true);
  });
});

describe('createTiming', () => {
  it('writes each step with its duration, under the steps it runs in', async () => {
    const lines: string[] = [];
    const timing = createTiming({
      enabled: () => true,
      write: (line) => lines.push(line),
    });
    const value = await timing.timed('width 390', async () =>
      timing.timed('click', () => 7),
    );
    expect(value).toBe(7);
    expect(lines).toEqual([
      expect.stringMatching(/^timing width 390 > click: \d+ ms$/),
      expect.stringMatching(/^timing width 390: \d+ ms$/),
    ]);
  });

  it('runs the work and writes nothing when the log is off', async () => {
    const lines: string[] = [];
    const timing = createTiming({
      enabled: () => false,
      write: (line) => lines.push(line),
    });
    await expect(timing.timed('navigate', () => 'page')).resolves.toBe('page');
    expect(lines).toEqual([]);
  });

  it('writes the step even when its work fails, and passes the failure on', async () => {
    const lines: string[] = [];
    const timing = createTiming({
      enabled: () => true,
      write: (line) => lines.push(line),
    });
    await expect(
      timing.timed('reload', async () => {
        throw new Error('gone');
      }),
    ).rejects.toThrow('gone');
    expect(lines).toEqual([expect.stringMatching(/^timing reload: \d+ ms$/)]);
  });
});
