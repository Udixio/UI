import { expect, it } from 'vitest';
import { layoutEngine, loadLayoutEngine } from './layout-loader.js';
import {
  afterLoadCooldown,
  loadRequests,
  restoreLoads,
  watchLoads,
} from './test-utils/module-loads.js';

// The layout engine is cold in this file, and its one test fails its load: the engine is not loaded by any other test here.
const LAYOUT = 'layout\\.ts';

it('a failed layout load is not asked again inside the retry window, and is asked once it has passed', async () => {
  await watchLoads(LAYOUT, 'all');
  await expect(loadLayoutEngine()).rejects.toBeDefined();
  expect(await loadRequests(LAYOUT)).toBe(1);
  await expect(loadLayoutEngine()).rejects.toBeDefined();
  expect(await loadRequests(LAYOUT)).toBe(1);
  await afterLoadCooldown();
  await restoreLoads(LAYOUT);
  await loadLayoutEngine();
  expect(layoutEngine()).toBeDefined();
});
