// The frames of the filmstrips: a frame that Chromium refuses for a moment is taken again, up to FRAME_ATTEMPTS times.
import type { Page } from 'playwright-core';
import { describe, expect, it } from 'vitest';
import { FRAME_ATTEMPTS, takeFrame } from './filmstrip';

const REFUSAL =
  'page.screenshot: Protocol error (Page.captureScreenshot): Unable to capture screenshot';

// A page whose screenshot is refused its first `refusals` times, as Chromium refuses one just after a navigation commits.
// `shots` counts the attempts made.
function pageRefusing(refusals: number): {
  page: Page;
  shots: { count: number };
} {
  const shots = { count: 0 };
  const page = {
    screenshot: async (): Promise<Buffer> => {
      shots.count += 1;
      if (shots.count <= refusals) throw new Error(REFUSAL);
      return Buffer.from('frame');
    },
    waitForTimeout: async (): Promise<void> => undefined,
  } as unknown as Page;
  return { page, shots };
}

describe('takeFrame', () => {
  it('takes the frame again when Chromium refuses it for a moment', async () => {
    const { page, shots } = pageRefusing(2);
    expect((await takeFrame(page)).toString()).toBe('frame');
    expect(shots.count).toBe(3);
  });

  it('takes the frame at once when Chromium accepts it', async () => {
    const { page, shots } = pageRefusing(0);
    expect((await takeFrame(page)).toString()).toBe('frame');
    expect(shots.count).toBe(1);
  });

  it('gives up after its last attempt, with the error of Chromium', async () => {
    const { page, shots } = pageRefusing(Number.POSITIVE_INFINITY);
    await expect(takeFrame(page)).rejects.toThrow(
      /Unable to capture screenshot/,
    );
    expect(shots.count).toBe(FRAME_ATTEMPTS);
  });

  it('gives up at once on an error that is not the refusal of Chromium', async () => {
    const shots = { count: 0 };
    const page = {
      screenshot: async (): Promise<Buffer> => {
        shots.count += 1;
        throw new Error(
          'page.screenshot: Target page, context or browser has been closed',
        );
      },
      waitForTimeout: async (): Promise<void> => undefined,
    } as unknown as Page;
    await expect(takeFrame(page)).rejects.toThrow(/has been closed/);
    expect(shots.count).toBe(1);
  });
});
