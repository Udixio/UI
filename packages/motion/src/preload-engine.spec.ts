import { describe, expect, it, vi } from 'vitest';

describe('preloadEngine', () => {
  it('asks for the engine without waiting for it, and the engine is there once it has loaded', async () => {
    vi.resetModules();
    const loader = await import('./feature-loader.js');
    expect(loader.engineModule()).toBeUndefined();
    loader.preloadEngine();
    expect(loader.engineModule()).toBeUndefined();
    await vi.waitFor(() => expect(loader.engineModule()).toBeDefined());
  });
});
