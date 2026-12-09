import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { motion, type MotionBinding } from './bind.js';
import { defineMotion, type MotionSpec } from './define-motion.js';
import { continuousModule, textModule } from './feature-loader.js';
import { layoutEngine } from './layout-loader.js';
import {
  afterLoadCooldown,
  loadRequests,
  restoreLoads,
  watchLoads,
} from './test-utils/module-loads.js';

// The presets this spec used, defined here in the old model's writing under their names: the presets of the package are the ten of the new model (commit fb4ad31c).
const parallax = defineMotion('parallax', {
  verb: 'scrub',
  keyframes: [{ y: 48 }, { y: -48 }],
  range: 'cross',
});
const reflow = defineMotion('reflow', { verb: 'layout' });

// The three lazy entries of the old bindings are cold in this file: nothing here imports them. Their loads are requests the page
// makes to the dev server, which the browser fails while watched (src/test-utils/module-loads.ts). The tests run in order: the
// first one checks that production says nothing, and each of the others is the first failure of its entry on the page, so the
// once-per-entry report is seen by the test that makes it. The last test restores the network and binds again. (The text entry
// is reported by the play that loads it too, a site that bind-play-load-failure.cold.browser.spec.ts isolates on its own page.)
const TEXT = 'text-entry';

const CONTINUOUS = 'continuous-entry';
const LAYOUT = 'layout\\.ts';

const appear: Extract<MotionSpec, { verb: 'appear' | 'disappear' }> = {
  verb: 'appear',
  keyframes: [{ opacity: 0 }, { opacity: 1 }],
  split: 'words',
};

let root: HTMLElement;
let bindings: MotionBinding[];
let warn: ReturnType<typeof vi.spyOn>;

const nextFrame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/** Frames, `count` of them. */
async function frames(count: number): Promise<void> {
  for (let i = 0; i < count; i++) await nextFrame();
}

/** Frames until `done` holds, at most `cap` of them; returns whether it holds. */
async function until(
  done: () => boolean | Promise<boolean>,
  cap = 240,
): Promise<boolean> {
  for (let i = 0; i < cap && !(await done()); i++) await nextFrame();
  return await done();
}

/** A new element with a text, in the page. */
function element(text = ''): HTMLElement {
  const el = document.createElement('p');
  el.textContent = text;
  root.append(el);
  return el;
}

beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
  bindings = [];
  warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(async () => {
  for (const binding of bindings) binding.destroy();
  root.remove();
  await restoreLoads(TEXT);
  await restoreLoads(CONTINUOUS);
  await restoreLoads(LAYOUT);
  vi.restoreAllMocks();
});

it('[Load 1] production says nothing: the three entries fail to load, and no report is written', async () => {
  expect(textModule()).toBeUndefined();
  expect(continuousModule()).toBeUndefined();
  expect(layoutEngine()).toBeUndefined();
  await watchLoads(TEXT, 'all');
  await watchLoads(CONTINUOUS, 'all');
  await watchLoads(LAYOUT, 'all');
  const split = element('Hello big world');
  const scrub = element();
  const layout = element();
  bindings.push(
    motion(split, appear, { present: false, development: false }),
    motion(scrub, parallax, { development: false }),
    motion(layout, reflow, { development: false }),
  );
  expect(
    await until(
      async () =>
        (await loadRequests(TEXT)) >= 1 &&
        (await loadRequests(CONTINUOUS)) >= 1 &&
        (await loadRequests(LAYOUT)) >= 1,
    ),
  ).toBe(true);
  await frames(5);
  expect(textModule()).toBeUndefined();
  expect(continuousModule()).toBeUndefined();
  expect(layoutEngine()).toBeUndefined();
  expect(warn).not.toHaveBeenCalled();
});

it('[Load 2] with no development option, a split entry whose text entry does not load plays whole, and the default path says so once', async () => {
  expect(__MOTION_CHECKS__).toBe(true);
  expect(textModule()).toBeUndefined();
  await watchLoads(TEXT, 'all');
  const first = element('Hello big world');
  const second = element('Another line');
  bindings.push(
    motion(first, appear, { present: false }),
    motion(second, appear, { present: false, development: true }),
  );
  expect(await until(() => warn.mock.calls.length > 0)).toBe(true);
  await frames(5);
  expect(warn).toHaveBeenCalledTimes(1);
  expect(String(warn.mock.calls[0]?.[0])).toContain(
    'The text entry did not load',
  );

  const entering = bindings[0]!.setPresent(true);
  expect(await entering).toBe('finished');
  expect(getComputedStyle(first).opacity).toBe('1');
  expect(first.querySelector('[data-udx-split]')).toBeNull();
  expect(warn).toHaveBeenCalledTimes(1);
});

it('[Load 3] once the text entry is reported, a later split bind plays whole and development does not report it again', async () => {
  expect(textModule()).toBeUndefined();
  // Load 2 failed the text entry: a bind asks again once the cooldown of that failure has passed.
  await afterLoadCooldown();
  await watchLoads(TEXT, 'all');
  const first = element('Hello big world');
  const second = element('Another line');
  bindings.push(
    motion(first, appear, { present: false, development: true }),
    motion(second, appear, { present: false, development: true }),
  );
  expect(await until(async () => (await loadRequests(TEXT)) >= 1)).toBe(true);
  await frames(5);
  expect(warn).not.toHaveBeenCalled();

  const entering = bindings[0]!.setPresent(true);
  expect(await entering).toBe('finished');
  expect(getComputedStyle(first).opacity).toBe('1');
  expect(first.querySelector('[data-udx-split]')).toBeNull();
  expect(warn).not.toHaveBeenCalled();
});

it('[Load 4] a scrub whose continuous entry does not load stays in its stylesheet state, and development says so', async () => {
  expect(continuousModule()).toBeUndefined();
  await watchLoads(CONTINUOUS, 'all');
  const el = element();
  const binding = motion(el, parallax, { development: true });
  bindings.push(binding);
  expect(await until(() => warn.mock.calls.length > 0)).toBe(true);
  await frames(5);
  expect(warn).toHaveBeenCalledTimes(1);
  expect(String(warn.mock.calls[0]?.[0])).toContain(
    'The continuous entry did not load',
  );
  expect(el.getAnimations()).toHaveLength(0);
  expect(binding.handle).toBeNull();
});

it('[Load 5] a layout motion whose layout entry does not load is not followed, and development says so', async () => {
  expect(layoutEngine()).toBeUndefined();
  await watchLoads(LAYOUT, 'all');
  root.innerHTML =
    '<div id="row" style="display:flex;justify-content:flex-start;width:300px;height:40px"><div id="box" style="flex:none;width:50px;height:40px"></div></div>';
  const row = root.querySelector('#row') as HTMLElement;
  const box = root.querySelector('#box') as HTMLElement;
  bindings.push(motion(box, reflow, { development: true }));
  expect(await until(() => warn.mock.calls.length > 0)).toBe(true);
  row.style.justifyContent = 'flex-end';
  await frames(5);
  expect(box.getAnimations()).toHaveLength(0);
  expect(warn).toHaveBeenCalledTimes(1);
  expect(String(warn.mock.calls[0]?.[0])).toContain(
    'The layout entry did not load',
  );
});

it('[Load 6] a later bind loads the text entry once the network is back, and the split motion plays', async () => {
  expect(textModule()).toBeUndefined();
  await afterLoadCooldown();
  await restoreLoads(TEXT);
  const el = element('Hello big world');
  const binding = motion(el, appear, { present: false, development: true });
  bindings.push(binding);
  expect(await binding.setPresent(true)).toBe('finished');
  expect(textModule()).toBeDefined();
  expect(warn).not.toHaveBeenCalled();
});
