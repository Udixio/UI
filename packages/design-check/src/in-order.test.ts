import { describe, expect, it } from 'vitest';
import { mapInOrder } from './in-order';

const tick = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

describe('mapInOrder', () => {
  it('resolves the results in the order of the items, whatever order they end in', async () => {
    const results = await mapInOrder([30, 5, 15], 3, async (ms) => {
      await tick(ms);
      return ms * 2;
    });
    expect(results).toEqual([60, 10, 30]);
  });

  it('never runs more than the limit at once', async () => {
    let running = 0;
    let most = 0;
    await mapInOrder([1, 2, 3, 4, 5, 6, 7], 3, async () => {
      running += 1;
      most = Math.max(most, running);
      await tick(5);
      running -= 1;
    });
    expect(most).toBe(3);
  });

  it('rejects with the first failure and starts no item after it', async () => {
    const started: number[] = [];
    await expect(
      mapInOrder([0, 1, 2, 3], 1, async (item) => {
        started.push(item);
        if (item === 1) throw new Error('width 1 failed');
        return item;
      }),
    ).rejects.toThrow('width 1 failed');
    expect(started).toEqual([0, 1]);
  });

  it('resolves an empty list without running anything', async () => {
    expect(await mapInOrder([], 4, async () => 1)).toEqual([]);
  });

  it('refuses a limit that is not a whole number above 0', async () => {
    await expect(mapInOrder([1], 0, async () => 1)).rejects.toThrow(RangeError);
  });
});
