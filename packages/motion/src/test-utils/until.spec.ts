import { afterEach, describe, expect, it, vi } from 'vitest';

/** The helper, on a browser whose frames each last `ms`. */
async function untilWithFramesOf(ms: number) {
  vi.resetModules();
  vi.stubGlobal('requestAnimationFrame', (callback: () => void) =>
    setTimeout(callback, ms),
  );
  return (await import('./until.js')).until;
}

afterEach(() => vi.unstubAllGlobals());

describe('until', () => {
  it('waits for the time of its frames when they come faster than 60 Hz', async () => {
    const until = await untilWithFramesOf(0);
    const start = performance.now();
    expect(await until(() => performance.now() - start > 300, 30)).toBe(true);
  });

  it('waits for the number of its frames when they come slower', async () => {
    const until = await untilWithFramesOf(40);
    let frames = 0;
    expect(await until(() => ++frames === 10, 10)).toBe(true);
  });

  it('gives false once both have passed', async () => {
    const until = await untilWithFramesOf(0);
    expect(await until(() => false, 3)).toBe(false);
  });
});
