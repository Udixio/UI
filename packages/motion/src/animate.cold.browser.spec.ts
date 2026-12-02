import { afterAll, beforeAll, expect, it } from 'vitest';
import { animateStyle } from './animate.js';
import { motion, type MotionBinding } from './bind.js';
import { CLAIM_LEVELS, claimsOf } from './claims.js';
import { defineMotion } from './define-motion.js';
import { engineModule, loadContinuous } from './feature-loader.js';
import { restoreLoads, watchLoads } from './test-utils/module-loads.js';

// S10 (spec §7.2): a legacy loop on scale, then `animateStyle` on scale, in a page where the engine entry never loads. The first
// `animateStyle` hands the legacy claims of the page to the registry, so the registry lists the loop and the play above it. This file has
// its own page: adopting the claims is for good, and `coexistence.cold.browser.spec.ts` needs them unlisted until its engine lands.
const ENGINE = 'engine-entry';

defineMotion('cold-breathe', {
  verb: 'loop',
  keyframes: [{ scale: 1 }, { scale: 1.1 }, { scale: 1 }],
  pause: 'control',
});

let root: HTMLElement;
let loop: HTMLElement;
let binding: MotionBinding;

beforeAll(async () => {
  root = document.createElement('div');
  document.body.append(root);
  // The loop binds at once once its module is there: its module loads no engine.
  await loadContinuous();
  await watchLoads(ENGINE, 'all');
  loop = document.createElement('div');
  root.append(loop);
  binding = motion(loop, 'cold-breathe');
});

afterAll(async () => {
  binding.destroy();
  await restoreLoads(ENGINE);
  root.remove();
});

it('a manual play on the scale of a legacy loop is listed above the loop, and the engine entry never loads', () => {
  expect(engineModule()).toBeUndefined();
  const handle = animateStyle(
    loop,
    { scale: 1.3 },
    { timing: { duration: 1000, easing: 'linear' } },
  );
  const views = claimsOf(loop).claims();
  const legacy = views.filter((view) => view.source === 'legacy:loop');
  const play = views.filter((view) => view.source === 'animateStyle');
  expect(legacy.length).toBeGreaterThan(0);
  expect(
    legacy.every((view) => view.level === CLAIM_LEVELS.driver && !view.top),
  ).toBe(true);
  expect(play.length).toBeGreaterThan(0);
  expect(
    play.every((view) => view.level === CLAIM_LEVELS.event && view.top),
  ).toBe(true);
  expect(engineModule()).toBeUndefined();
  handle.cancel();
});
