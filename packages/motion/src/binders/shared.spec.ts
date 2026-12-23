import { describe, expect, it } from 'vitest';
import { runningCounter } from './shared.js';

describe('runningCounter', () => {
  it('tells that the trigger runs while any of its plays runs, as the pieces of a cascade do', () => {
    const told: boolean[] = [];
    const counted = runningCounter((active) => {
      told.push(active);
    });
    counted(true);
    counted(true);
    counted(false);
    counted(false);
    expect(told).toEqual([true, true, true, false]);
  });
});
