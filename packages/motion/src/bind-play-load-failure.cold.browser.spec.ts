import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { motion, type MotionBinding } from './bind.js';
import { defineMotion } from './define-motion.js';
import { textModule } from './feature-loader.js';
import {
  loadRequests,
  restoreLoads,
  watchLoads,
} from './test-utils/module-loads.js';

// The text entry is cold in this file, and nothing here binds a split motion: the split definition is named by `--udx-motion` when
// the presence plays, so the one load of the text entry is the one the play makes (bind.ts, playEntry). Its failure is reported
// there, and only there: this file has the page to itself, so the once-per-entry report is the play's.
// The presets this spec used, defined here in the old model's writing under their names: the presets of the package are the ten of the new model (commit fb4ad31c).
const fade = defineMotion('fade', {
  verb: 'appear',
  keyframes: [{ opacity: 0 }, { opacity: 1 }],
});

const TEXT = 'text-entry';
const SPLIT = 'split-rise-cold';

defineMotion(SPLIT, {
  verb: 'appear',
  keyframes: [{ opacity: 0 }, { opacity: 1 }],
  split: 'words',
});

let bindings: MotionBinding[];
let warn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  bindings = [];
  warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(async () => {
  for (const binding of bindings) binding.destroy();
  document.querySelectorAll('[data-play-load]').forEach((el) => el.remove());
  await restoreLoads(TEXT);
  vi.restoreAllMocks();
});

it('a presence whose --udx-motion names a split definition loads the text entry on its play, and the play reports the failure', async () => {
  expect(__MOTION_CHECKS__).toBe(true);
  expect(textModule()).toBeUndefined();
  await watchLoads(TEXT, 'all');
  const el = document.createElement('p');
  el.dataset.playLoad = '';
  el.textContent = 'Hello big world';
  el.style.setProperty('--udx-motion', SPLIT);
  document.body.append(el);
  // No option, and no split in the bound motion: the bind itself loads nothing.
  const binding = motion(el, fade, { present: false });
  bindings.push(binding);
  expect(await loadRequests(TEXT)).toBe(0);
  expect(warn).not.toHaveBeenCalled();

  expect(await binding.setPresent(true)).toBe('finished');
  expect(await loadRequests(TEXT)).toBe(1);
  expect(warn).toHaveBeenCalledTimes(1);
  expect(String(warn.mock.calls[0]?.[0])).toContain(
    'The text entry did not load',
  );
  expect(getComputedStyle(el).opacity).toBe('1');
  expect(el.querySelector('[data-udx-split]')).toBeNull();
});
