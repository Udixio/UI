import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { attach, type Attachment } from './attach.js';
import { defineMotion } from './define-motion.js';
import { textModule } from './feature-loader.js';
import { getSplit } from './text.js';
import {
  loadRequests,
  restoreLoads,
  watchLoads,
} from './test-utils/module-loads.js';
import { until } from './test-utils/until.js';

// The text entry is cold in this file, and its load fails on the network (`watchLoads`): a split element plays whole, and the failure
// is reported once (spec §3.10, ruling 10). Nothing is mocked: the failure is the request's.
const TEXT = 'text-entry';

defineMotion('tgt-load', {
  keyframes: [{ opacity: 0 }, { opacity: 1 }],
});

let root: HTMLElement;
let made: Attachment | undefined;
let warn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
  warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(async () => {
  made?.detach();
  made = undefined;
  root.remove();
  await restoreLoads(TEXT);
  vi.restoreAllMocks();
});

it('the text entry failing to load: the element plays whole, and the failure is reported once', async () => {
  expect(textModule()).toBeUndefined();
  await watchLoads(TEXT, 'all');
  const item = document.createElement('p');
  item.textContent = 'one two three';
  root.append(item);
  made = attach(item, { presence: 'tgt-load', split: 'words' });
  expect(getComputedStyle(item).opacity).toBe('0');
  expect(await until(() => getComputedStyle(item).opacity === '1')).toBe(true);
  expect(await loadRequests(TEXT)).toBe(1);
  expect(textModule()).toBeUndefined();
  expect(getSplit(item)).toBeUndefined();
  expect(item.getAnimations()).toHaveLength(0);
  expect(warn).toHaveBeenCalledTimes(1);
  expect(String(warn.mock.calls[0]?.[0])).toContain(
    'The text entry did not load',
  );
});
