import { describe, expect, it, vi } from 'vitest';
import type { AxisSplitApi, EngineApi } from './feature-loader.js';

// The module keeps the engine it was given, so each case loads a fresh copy of it.

describe('whenEngine', () => {
  it('calls a run that waits for the engine once the engine is provided', async () => {
    vi.resetModules();
    const loader = await import('./feature-loader.js');
    const run = vi.fn();
    loader.whenEngine(run);
    expect(run).not.toHaveBeenCalled();
    loader.provideEngine({} as EngineApi);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('drops a waiting run whose unsubscribe is called before the engine is provided', async () => {
    vi.resetModules();
    const loader = await import('./feature-loader.js');
    const kept = vi.fn();
    const dropped = vi.fn();
    loader.whenEngine(kept);
    const stop = loader.whenEngine(dropped);
    stop();
    loader.provideEngine({} as EngineApi);
    expect(kept).toHaveBeenCalledTimes(1);
    expect(dropped).not.toHaveBeenCalled();
  });

  it('calls a run at once when the engine is there, and its unsubscribe does nothing', async () => {
    vi.resetModules();
    const loader = await import('./feature-loader.js');
    loader.provideEngine({} as EngineApi);
    const run = vi.fn();
    const stop = loader.whenEngine(run);
    expect(run).toHaveBeenCalledTimes(1);
    expect(() => stop()).not.toThrow();
  });
});

describe('provideAxisSplit', () => {
  it('a waiting run that throws does not stop the others: they land, and the error is reported in development', async () => {
    vi.resetModules();
    const loader = await import('./feature-loader.js');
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
