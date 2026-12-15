import { describe, expect, it, vi } from 'vitest';
import type { AxisSplitApi } from './axis-split-loader.js';

// The module keeps the axis-split entry it was given, so each case loads a fresh copy of it.

describe('whenAxisSplit', () => {
  it('calls a run that waits for the axis-split entry once the entry is provided', async () => {
    vi.resetModules();
    const loader = await import('./axis-split-loader.js');
    const run = vi.fn();
    loader.whenAxisSplit(run);
    expect(run).not.toHaveBeenCalled();
    loader.provideAxisSplit({} as AxisSplitApi);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('drops a waiting run whose unsubscribe is called before the axis-split entry is provided', async () => {
    vi.resetModules();
    const loader = await import('./axis-split-loader.js');
    const kept = vi.fn();
    const dropped = vi.fn();
    loader.whenAxisSplit(kept);
    const stop = loader.whenAxisSplit(dropped);
    stop();
    loader.provideAxisSplit({} as AxisSplitApi);
    expect(kept).toHaveBeenCalledTimes(1);
    expect(dropped).not.toHaveBeenCalled();
  });

  it('calls a run at once when the axis-split entry is there, and its unsubscribe does nothing', async () => {
    vi.resetModules();
    const loader = await import('./axis-split-loader.js');
    loader.provideAxisSplit({} as AxisSplitApi);
    const run = vi.fn();
    const stop = loader.whenAxisSplit(run);
    expect(run).toHaveBeenCalledTimes(1);
    expect(() => stop()).not.toThrow();
  });
});

describe('provideAxisSplit', () => {
  it('a waiting run that throws does not stop the others: they land, and the error is reported in development', async () => {
    vi.resetModules();
    const loader = await import('./axis-split-loader.js');
    const failure = new Error('animate');
    const landed = vi.fn();
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    try {
      loader.whenAxisSplit(() => {
        throw failure;
      });
      loader.whenAxisSplit(landed);
      expect(() => loader.provideAxisSplit({} as AxisSplitApi)).not.toThrow();
      expect(landed).toHaveBeenCalledTimes(1);
      expect(loader.axisSplitModule()).toBeDefined();
      expect(error).toHaveBeenCalledTimes(1);
      expect(error).toHaveBeenCalledWith(
        expect.stringContaining('[@udixio/motion]'),
        failure,
      );
    } finally {
      error.mockRestore();
    }
  });
});
