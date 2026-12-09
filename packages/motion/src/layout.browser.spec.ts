import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  getMotion,
  motion,
  motionWhenDefined,
  type DeferredMotion,
  type MotionBinding,
} from './bind.js';
import type { MotionHandle } from './contract.js';
import { attach, type Attachment } from './attach.js';
import { animateStyle } from './animate.js';
import { defineMotion } from './define-motion.js';
import { springOffset, springVelocity } from './spring.js';
import { springParams } from './tokens.js';
import { loadLayoutEngine } from './layout-loader.js';
import { isFlying, retarget } from './layout.js';
import { ownOf } from './layout/measure.js';

// The presets this spec used, defined here in the old model's writing under their names: the presets of the package are the ten of the new model (commit fb4ad31c).
const fade = defineMotion('fade', {
  verb: 'appear',
  keyframes: [{ opacity: 0 }, { opacity: 1 }],
});
const reflow = defineMotion('reflow', { verb: 'layout' });

// Every test here binds a layout motion and expects it to follow at once: the layout engine is loaded before the first test.
await loadLayoutEngine();

type Rect = { left: number; top: number; width: number; height: number };

const nextFrame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
const byId = (id: string) => document.getElementById(id) as HTMLElement;

/** The box of `element` relative to `origin`, so that the page position and scrolling do not matter. */
function local(element: HTMLElement, origin: HTMLElement): Rect {
  const r = element.getBoundingClientRect();
  const o = origin.getBoundingClientRect();
  return {
    left: r.left - o.left,
    top: r.top - o.top,
    width: r.width,
    height: r.height,
  };
}

function expectNear(actual: Rect, expected: Rect, tolerance: number): void {
  for (const key of ['left', 'top', 'width', 'height'] as const) {
    expect(
      Math.abs(actual[key] - expected[key]),
      `${key} measured ${actual[key]}, expected ${expected[key]}`,
    ).toBeLessThanOrEqual(tolerance);
  }
}

/** Scale as [x, y], whatever the browser's serialization of a one-value scale. */
function scaleOf(element: HTMLElement): number[] {
  const [x = '1', y = x] = getComputedStyle(element).scale.split(' ');
  return [parseFloat(x), parseFloat(y)];
}

/** A row of 50px boxes: `.row.end` packs them to the right edge; `.box.wide` doubles a box's width. */
const css = (width = 300) => `
  .row { display: flex; flex: none; justify-content: flex-start; width: ${width}px; height: 40px; }
  .row.end { justify-content: flex-end; }
  .row.start { justify-content: flex-start; }
  .box { flex: none; width: 50px; height: 40px; }
  .box.wide { width: 100px; }
  .box.author { translate: 16px 0; scale: 0.95; }
`;

let host: HTMLElement;
let style: HTMLStyleElement;
let bindings: MotionBinding[];
let deferreds: DeferredMotion[];
const attached: Attachment[] = [];

defineMotion('layout-present-fade', {
  keyframes: [{ opacity: 0 }, { opacity: 1 }],
});

/** Build the test markup in a host with its own stylesheet. */
function page(stylesheet: string, markup: string): void {
  style = document.createElement('style');
  style.textContent = stylesheet;
  document.head.append(style);
  host = document.createElement('div');
  host.innerHTML = markup;
  document.body.append(host);
}

/** Bind a layout motion and remember the binding so that cleanup destroys it. */
function bindTo(element: HTMLElement): MotionBinding {
  const binding = motion(element, reflow);
  bindings.push(binding);
  return binding;
}

/** The move in flight; the test fails when there is none. */
function moving(binding: MotionBinding): MotionHandle {
  const handle = binding.handle;
  if (!handle) throw new Error('no move in flight');
  return handle;
}

beforeEach(() => {
  bindings = [];
  deferreds = [];
});

afterEach(() => {
  for (const attachment of attached.splice(0)) attachment.detach();
  for (const deferred of deferreds) deferred.destroy();
  for (const binding of bindings) binding.destroy();
  host.remove();
  style.remove();
  delete document.documentElement.dataset.motionPolicy;
  window.scrollTo(0, 0);
});

it('starts from where the element was and ends in its new place with nothing inline', async () => {
  page(
    css(),
    '<div class="row" id="row"><div class="box" id="box"></div></div>',
  );
  const row = byId('row');
  const box = byId('box');
  const binding = bindTo(box);
  const before = local(box, row);
  row.classList.add('end');
  await Promise.resolve();
  expect(binding.handle).not.toBeNull();
  expectNear(local(box, row), before, 1);
  await moving(binding).finished;
  expectNear(
    local(box, row),
    { left: 250, top: 0, width: 50, height: 40 },
    0.5,
  );
  expect(box.style.translate).toBe('');
  expect(box.style.scale).toBe('');
  expect(box.getAnimations()).toHaveLength(0);
});

it('writes no presence attribute, and rejects setPresent with a TypeError', () => {
  page(
    css(),
    '<div class="row" id="row"><div class="box" id="box"></div></div>',
  );
  const binding = bindTo(byId('box'));
  expect(binding.verb).toBe('layout');
  expect(byId('box').dataset.motionPresence).toBeUndefined();
  expect(byId('box').hasAttribute('inert')).toBe(false);
  expect(() => binding.setPresent(false)).toThrow(TypeError);
});

it('binds the reflow preset by reference and by name', () => {
  page(
    css(),
    '<div class="row"><div class="box" id="a"></div></div><div class="row"><div class="box" id="b"></div></div>',
  );
  deferreds.push(motionWhenDefined(byId('a'), 'reflow'));
  bindings.push(motion(byId('b'), reflow));
  expect(deferreds[0].binding?.verb).toBe('layout');
  expect(getMotion(byId('b'))?.verb).toBe('layout');
});

it('moves three followed children to their new order, each to its exact place', async () => {
  page(
    css(),
    '<div class="row" id="row"><div class="box" id="a"></div><div class="box" id="b"></div><div class="box" id="c"></div></div>',
  );
  const row = byId('row');
  for (const id of ['a', 'b', 'c']) bindTo(byId(id));
  row.append(row.firstElementChild as HTMLElement);
  await Promise.resolve();
  expect(document.getAnimations()).toHaveLength(3);
  await Promise.all(
    ['a', 'b', 'c'].map((id) => moving(getMotion(byId(id))!).finished),
  );
  expectNear(
    local(byId('a'), row),
    { left: 100, top: 0, width: 50, height: 40 },
    0.5,
  );
  expectNear(
    local(byId('b'), row),
    { left: 0, top: 0, width: 50, height: 40 },
    0.5,
  );
  expectNear(
    local(byId('c'), row),
    { left: 50, top: 0, width: 50, height: 40 },
    0.5,
  );
});

it('animates a size change as a scale and ends at the natural width with nothing inline', async () => {
  page(
    css(),
    '<div class="row" id="row"><div class="box" id="box"></div></div>',
  );
  const row = byId('row');
  const box = byId('box');
  const binding = bindTo(box);
  const before = local(box, row);
  box.classList.add('wide');
  await Promise.resolve();
  expectNear(local(box, row), before, 1);
  expect(scaleOf(box)[0]).toBeCloseTo(0.5, 2);
  await moving(binding).finished;
  expectNear(local(box, row), { left: 0, top: 0, width: 100, height: 40 }, 0.5);
  expect(box.style.scale).toBe('');
});

it('[Review Focus 1] a second change mid-course starts from the visual position, without a jump', async () => {
  page(
    css(),
    '<div class="row" id="row"><div class="box" id="box"></div></div>',
  );
  const row = byId('row');
  const box = byId('box');
  const binding = bindTo(box);
  row.classList.add('end');
  await Promise.resolve();
  const first = moving(binding);
  first.pause();
  first.seek(first.duration * 0.15);
  const mid = local(box, row);
  expect(mid.left).toBeGreaterThan(50);
  expect(mid.left).toBeLessThan(200);
  row.classList.remove('end');
  await Promise.resolve();
  expectNear(local(box, row), mid, 2);
  await moving(binding).finished;
  expectNear(local(box, row), { left: 0, top: 0, width: 50, height: 40 }, 0.5);
  expect(box.style.translate).toBe('');
  expect(box.style.scale).toBe('');
});

it('[Review Focus 2] a change after a scroll starts from the scrolled position', async () => {
  page(
    css() +
      `
      .scroller { width: 300px; height: 100px; overflow: auto; overflow-anchor: none; }
      .column { display: flex; flex-direction: column; justify-content: flex-start; height: 300px; }
      .column.end { justify-content: flex-end; }
    `,
    '<div class="scroller" id="scroller" data-motion-scope><div class="column" id="column"><div class="box" id="box"></div></div></div>',
  );
  const scroller = byId('scroller');
  const column = byId('column');
  const box = byId('box');
  const binding = bindTo(box);
  scroller.scrollTop = 40;
  await nextFrame();
  await nextFrame();
  const before = local(box, scroller);
  expect(before.top).toBeCloseTo(-40, 0);
  column.classList.add('end');
  await Promise.resolve();
  expectNear(local(box, scroller), before, 1);
  await moving(binding).finished;
  expectNear(
    local(box, scroller),
    { left: 0, top: 220, width: 50, height: 40 },
    0.5,
  );
});

it('[Review Focus 3] a hidden element moves nothing, when it is hidden and when it is shown again', async () => {
  page(
    css(),
    '<div class="row" id="row"><div class="box" id="box"></div></div>',
  );
  const box = byId('box');
  const binding = bindTo(box);
  box.hidden = true;
  await Promise.resolve();
  expect(binding.handle).toBeNull();
  box.hidden = false;
  await Promise.resolve();
  expect(binding.handle).toBeNull();
  expect(document.getAnimations()).toHaveLength(0);
});

it('an element without presence that is hidden moves its neighbours at once', async () => {
  page(
    css(),
    '<div class="row" id="row"><div class="box" id="a"></div><div class="box" id="b"></div><div class="box" id="c"></div></div>',
  );
  const row = byId('row');
  bindTo(byId('a'));
  const second = bindTo(byId('b'));
  const third = bindTo(byId('c'));
  byId('a').hidden = true;
  await Promise.resolve();
  expect(second.handle).not.toBeNull();
  expect(third.handle).not.toBeNull();
  await Promise.all([moving(second).finished, moving(third).finished]);
  expectNear(
    local(byId('b'), row),
    { left: 0, top: 0, width: 50, height: 40 },
    0.5,
  );
  expectNear(
    local(byId('c'), row),
    { left: 50, top: 0, width: 50, height: 40 },
    0.5,
  );
});

it('[Review Focus 4] an author transform is the rest state, read back as the start of the move', async () => {
  page(
    css(),
    '<div class="row" id="row"><div class="box author" id="box"></div></div>',
  );
  const row = byId('row');
  const box = byId('box');
  const binding = bindTo(box);
  const translateBefore = getComputedStyle(box).translate;
  const scaleBefore = getComputedStyle(box).scale;
  const before = local(box, row);
  row.classList.add('end');
  await Promise.resolve();
  expectNear(local(box, row), before, 1);
  await moving(binding).finished;
  expect(getComputedStyle(box).translate).toBe(translateBefore);
  expect(getComputedStyle(box).scale).toBe(scaleBefore);
  expect(box.style.translate).toBe('');
  expect(box.style.scale).toBe('');
  expectNear(
    local(box, row),
    { left: 267.25, top: 1, width: 47.5, height: 38 },
    0.5,
  );
});

it('[Y1] a flight of an element whose rest is translate: -50% 0 starts where the element is, and ends at its rest', async () => {
  page(
    css() + '.box.percent { translate: -50% 0; }',
    '<div class="row end" id="row"><div class="box percent" id="box"></div></div>',
  );
  const row = byId('row');
  const box = byId('box');
  const binding = bindTo(box);
  const translateBefore = getComputedStyle(box).translate;
  const before = local(box, row);
  expect(before.left).toBe(225);
  row.classList.remove('end');
  await Promise.resolve();
  expect(binding.handle).not.toBeNull();
  expectNear(local(box, row), before, 1);
  await moving(binding).finished;
  expect(getComputedStyle(box).translate).toBe(translateBefore);
  expect(box.style.translate).toBe('');
  expectNear(
    local(box, row),
    { left: -25, top: 0, width: 50, height: 40 },
    0.5,
  );
});

it('[Y3] a flight of an element whose rest is translate: calc(50% + 10px) -25% starts where the element is, and ends at its rest', async () => {
  page(
    css() + '.box.calc { translate: calc(50% + 10px) -25%; }',
    '<div class="row end" id="row"><div class="box calc" id="box"></div></div>',
  );
  const row = byId('row');
  const box = byId('box');
  const binding = bindTo(box);
  const before = local(box, row);
  expect(before.left).toBe(285);
  expect(before.top).toBe(-10);
  row.classList.remove('end');
  await Promise.resolve();
  expect(binding.handle).not.toBeNull();
  expectNear(local(box, row), before, 1);
  await moving(binding).finished;
  expect(box.style.translate).toBe('');
  expectNear(
    local(box, row),
    { left: 35, top: -10, width: 50, height: 40 },
    0.5,
  );
});

it('[Y4] a percentage of translate resolves against the exact border box, a fraction of a pixel included', () => {
  page(
    css() +
      '.box.fraction { width: 126.6px; height: 40.4px; translate: -100% -100%; } ' +
      '.box.framed { box-sizing: content-box; width: 100px; padding: 0 5.25px; border: 0 solid; border-width: 0 2px; translate: -100% 0; }',
    '<div class="row end" id="row"><div class="box fraction" id="box"></div><div class="box framed" id="framed"></div></div>',
  );
  const box = byId('box');
  const own = ownOf(box);
  expect(Math.abs(own.x + box.getBoundingClientRect().width)).toBeLessThan(
    0.01,
  );
  expect(Math.abs(own.y + box.getBoundingClientRect().height)).toBeLessThan(
    0.01,
  );
  const framed = byId('framed');
  expect(framed.getBoundingClientRect().width).toBe(114.5);
  expect(Math.abs(ownOf(framed).x + 114.5)).toBeLessThan(0.01);
});
it('[Review Focus 5] a width change seen only by the ResizeObserver refreshes the cache without animating', async () => {
  page(
    css(300),
    '<div class="row end" id="row"><div class="box" id="box"></div></div>',
  );
  const row = byId('row');
  const box = byId('box');
  const binding = bindTo(box);
  style.textContent = css(200);
  await nextFrame();
  await nextFrame();
  expect(binding.handle).toBeNull();
  expectNear(
    local(box, row),
    { left: 150, top: 0, width: 50, height: 40 },
    0.5,
  );
  const before = local(box, row);
  row.classList.replace('end', 'start');
  await Promise.resolve();
  expectNear(local(box, row), before, 1);
  await moving(binding).finished;
  expectNear(local(box, row), { left: 0, top: 0, width: 50, height: 40 }, 0.5);
});

it('a resize followed immediately by a change starts from the resized position', async () => {
  page(
    css(300),
    '<div class="row end" id="row"><div class="box" id="box"></div></div>',
  );
  const row = byId('row');
  const box = byId('box');
  const binding = bindTo(box);
  // Wait for the observer's callback itself, not for a frame: rAF callbacks run before the ResizeObserver
  // delivery, so one frame cannot prove that the cache was refreshed. The engine's observer is older, so it runs first.
  const resized = new Promise<void>((resolve) => {
    const observer = new ResizeObserver(() => {
      observer.disconnect();
      resolve();
    });
    observer.observe(row);
  });
  style.textContent = css(200);
  await resized;
  await Promise.resolve();
  expect(binding.handle).toBeNull();
  const before = local(box, row);
  expectNear(before, { left: 150, top: 0, width: 50, height: 40 }, 0.5);
  row.classList.replace('end', 'start');
  await Promise.resolve();
  expect(binding.handle).not.toBeNull();
  expectNear(local(box, row), before, 1);
  await moving(binding).finished;
  expectNear(local(box, row), { left: 0, top: 0, width: 50, height: 40 }, 0.5);
});

it('moves nothing under reduced motion: the element is at its new place at once', async () => {
  document.documentElement.dataset.motionPolicy = 'reduce';
  page(
    css(),
    '<div class="row" id="row"><div class="box" id="box"></div></div>',
  );
  const row = byId('row');
  const box = byId('box');
  const binding = bindTo(box);
  row.classList.add('end');
  await Promise.resolve();
  expect(binding.handle).toBeNull();
  expect(document.getAnimations()).toHaveLength(0);
  expectNear(
    local(box, row),
    { left: 250, top: 0, width: 50, height: 40 },
    0.5,
  );
});

it('moves nothing when --udx-motion is none on the scope', async () => {
  page(
    css(),
    '<div class="row" id="row"><div class="box" id="box"></div></div>',
  );
  const row = byId('row');
  const box = byId('box');
  row.style.setProperty('--udx-motion', 'none');
  const binding = bindTo(box);
  row.classList.add('end');
  await Promise.resolve();
  expect(binding.handle).toBeNull();
  expect(document.getAnimations()).toHaveLength(0);
  expectNear(
    local(box, row),
    { left: 250, top: 0, width: 50, height: 40 },
    0.5,
  );
});

it('follows a change on a neighbour of its row when the scope is an ancestor', async () => {
  page(
    css() +
      '.scope { display: flex; } .other { flex: none; width: 0; height: 40px; } .other.grow { width: 100px; }',
    '<div class="scope" id="scope" data-motion-scope><div class="other" id="other"></div><div class="row" id="row"><div class="box" id="box"></div></div></div>',
  );
  const scope = byId('scope');
  const box = byId('box');
  const binding = bindTo(box);
  const before = local(box, scope);
  byId('other').classList.add('grow');
  await Promise.resolve();
  expect(binding.handle).not.toBeNull();
  expectNear(local(box, scope), before, 1);
  await moving(binding).finished;
  expectNear(
    local(box, scope),
    { left: 100, top: 0, width: 50, height: 40 },
    0.5,
  );
});

it('destroy() in flight cancels the move and leaves nothing inline; a later change starts nothing', async () => {
  page(
    css(),
    '<div class="row" id="row"><div class="box" id="box"></div></div>',
  );
  const row = byId('row');
  const box = byId('box');
  const binding = bindTo(box);
  row.classList.add('end');
  await Promise.resolve();
  const handle = moving(binding);
  binding.destroy();
  await expect(handle.finished).resolves.toBe('cancelled');
  expect(box.getAnimations()).toHaveLength(0);
  expect(box.style.translate).toBe('');
  expect(box.style.scale).toBe('');
  expect(getMotion(box)).toBeUndefined();
  row.classList.remove('end');
  await Promise.resolve();
  expect(document.getAnimations()).toHaveLength(0);
});

it('play() after an unobserved change flies the element from its last measured place', async () => {
  page(
    css(),
    '<div class="row" id="row"><div class="box" id="box"></div></div>',
  );
  const row = byId('row');
  const box = byId('box');
  const binding = bindTo(box);
  box.style.marginLeft = '40px';
  const handle = binding.play()!;
  expect(handle.duration).toBeGreaterThan(0);
  expect(binding.handle).toBe(handle);
  expect(box.getAnimations()).toHaveLength(1);
  expectNear(local(box, row), { left: 0, top: 0, width: 50, height: 40 }, 1);
  await handle.finished;
  expectNear(local(box, row), { left: 40, top: 0, width: 50, height: 40 }, 0.5);
});

it('an unrelated mutation does not restart a move in flight', async () => {
  page(
    css(),
    '<div class="row" id="row"><div class="box" id="box"></div></div>',
  );
  const row = byId('row');
  const box = byId('box');
  const binding = bindTo(box);
  row.classList.add('end');
  await Promise.resolve();
  const first = moving(binding);
  row.dataset.x = '1';
  await Promise.resolve();
  expect(binding.handle).toBe(first);
  await expect(first.finished).resolves.toBe('finished');
  expectNear(
    local(box, row),
    { left: 250, top: 0, width: 50, height: 40 },
    0.5,
  );
  expect(box.style.translate).toBe('');
  expect(box.style.scale).toBe('');
});

it('only the element whose destination changed is restarted', async () => {
  page(
    css() + '.row.tall { height: 100px; } .box.lower { align-self: flex-end; }',
    '<div class="row tall" id="row"><div class="box" id="a"></div><div class="box" id="b"></div></div>',
  );
  const row = byId('row');
  const a = byId('a');
  const b = byId('b');
  const bindingA = bindTo(a);
  const bindingB = bindTo(b);
  row.classList.add('end');
  await Promise.resolve();
  const aFirst = moving(bindingA);
  const bFirst = moving(bindingB);
  b.classList.add('lower');
  await Promise.resolve();
  expect(bindingA.handle).toBe(aFirst);
  expect(a.getAnimations()).toHaveLength(1);
  expect(bindingB.handle).not.toBeNull();
  expect(bindingB.handle).not.toBe(bFirst);
  await Promise.all([aFirst.finished, moving(bindingB).finished]);
  expectNear(local(a, row), { left: 200, top: 0, width: 50, height: 40 }, 0.5);
  expectNear(local(b, row), { left: 250, top: 60, width: 50, height: 40 }, 0.5);
});

/** The spring of the default layout move, and the two layout motions of the keyframe tests. */
const spring = springParams('spring.default.spatial', 'expressive');
const restarting = defineMotion('restart-reflow', {
  verb: 'layout',
  interrupt: 'restart',
});
const curved = defineMotion('curved-reflow', {
  verb: 'layout',
  timing: { duration: 'duration.medium2', easing: 'easing.standard' },
});

/** Keyframes of the move running on `element`. */
function keyframeCount(element: HTMLElement): number {
  return (element.getAnimations()[0].effect as KeyframeEffect).getKeyframes()
    .length;
}

/** Chord of a move over 16 ms, in px/s: its displacement from a seek to its first instant, divided by 16 ms. */
function chordOf16ms(
  element: HTMLElement,
  origin: HTMLElement,
  handle: MotionHandle,
): number {
  handle.pause();
  handle.seek(0);
  const left0 = local(element, origin).left;
  handle.seek(16);
  return (local(element, origin).left - left0) / 0.016;
}

/** Chord over 16 ms of the continuous spring that starts `offset` from its target with `velocity`, in px/s. */
function springChord16ms(offset: number, velocity: number): number {
  return (
    (springOffset(spring, offset, velocity, 0.016) -
      springOffset(spring, offset, velocity, 0)) /
    0.016
  );
}

it('an interrupted move restarts with the velocity it had', async () => {
  page(
    css(),
    '<div class="row" id="row"><div class="box" id="box"></div></div>',
  );
  const row = byId('row');
  const box = byId('box');
  const binding = bindTo(box);
  row.classList.add('end');
  await Promise.resolve();
  const first = moving(binding);
  first.pause();
  first.seek(first.duration * 0.15);
  const velocity = springVelocity(
    spring,
    -250,
    0,
    (0.15 * first.duration) / 1000,
  );
  const offset = local(box, row).left; // distance to the new rest (left 0) at the interruption
  row.classList.remove('end');
  await Promise.resolve();
  // The chord is compared with the continuous spring's chord, not with the instantaneous velocity, because the spring's acceleration (about 1e5 px/s²) changes the velocity by more than the tolerance within 16 ms.
  const measured = chordOf16ms(box, row, moving(binding));
  const expected = springChord16ms(offset, velocity);
  expect(
    Math.abs(measured - expected),
    `chord measured ${measured} px/s, expected ${expected} px/s`,
  ).toBeLessThanOrEqual(0.05 * Math.abs(expected));
  const fromRest = springChord16ms(offset, 0);
  expect(
    Math.abs(measured - fromRest),
    `chord measured ${measured} px/s, from rest ${fromRest} px/s`,
  ).toBeGreaterThan(500);
});

it('[Review Focus 1] interrupted while overshooting: continuous position, carried chord, exact arrival', async () => {
  page(
    css(),
    '<div class="row" id="row"><div class="box" id="box"></div></div>',
  );
  const row = byId('row');
  const box = byId('box');
  const binding = bindTo(box);
  row.classList.add('end');
  await Promise.resolve();
  const first = moving(binding);
  first.pause();
  first.seek(first.duration * 0.6);
  const mid = local(box, row);
  expect(mid.left).toBeGreaterThan(250);
  const velocity = springVelocity(
    spring,
    -250,
    0,
    (0.6 * first.duration) / 1000,
  );
  row.classList.remove('end');
  await Promise.resolve();
  expectNear(local(box, row), mid, 2);
  const second = moving(binding);
  const measured = chordOf16ms(box, row, second);
  const expected = springChord16ms(mid.left, velocity);
  expect(
    Math.abs(measured - expected),
    `chord measured ${measured} px/s, expected ${expected} px/s`,
  ).toBeLessThanOrEqual(0.05 * Math.abs(expected));
  second.play();
  await second.finished;
  expectNear(local(box, row), { left: 0, top: 0, width: 50, height: 40 }, 0.5);
  expect(box.style.translate).toBe('');
  expect(box.style.scale).toBe('');
});

it('a move from rest keeps two keyframes, and a carried move has at least nine', async () => {
  page(
    css(),
    '<div class="row" id="row"><div class="box" id="box"></div></div>',
  );
  const row = byId('row');
  const box = byId('box');
  const binding = bindTo(box);
  row.classList.add('end');
  await Promise.resolve();
  expect(keyframeCount(box)).toBe(2);
  const first = moving(binding);
  first.pause();
  first.seek(first.duration * 0.15);
  row.classList.remove('end');
  await Promise.resolve();
  expect(keyframeCount(box)).toBeGreaterThanOrEqual(9);
});

it('a move of an element defined with interrupt restart starts from rest, with two keyframes', async () => {
  page(
    css(),
    '<div class="row" id="row"><div class="box" id="box"></div></div>',
  );
  const row = byId('row');
  const box = byId('box');
  const binding = motion(box, restarting);
  bindings.push(binding);
  row.classList.add('end');
  await Promise.resolve();
  const first = moving(binding);
  first.pause();
  first.seek(first.duration * 0.15);
  row.classList.remove('end');
  await Promise.resolve();
  expect(keyframeCount(box)).toBe(2);
});

it('an interrupted curve move starts from rest, with two keyframes', async () => {
  page(
    css(),
    '<div class="row" id="row"><div class="box" id="box"></div></div>',
  );
  const row = byId('row');
  const box = byId('box');
  const binding = motion(box, curved);
  bindings.push(binding);
  row.classList.add('end');
  await Promise.resolve();
  const first = moving(binding);
  first.pause();
  first.seek(first.duration * 0.15);
  row.classList.remove('end');
  await Promise.resolve();
  expect(keyframeCount(box)).toBe(2);
});

/** A card of 200 px that grows to 400 px, with children of fixed size that keep their own shape. */
const cardCss = `
  .card { display: flex; align-items: center; width: 200px; height: 60px; padding: 0 20px; box-sizing: border-box; }
  .card.wide { width: 400px; }
  .child { flex: none; width: 80px; height: 20px; }
  .child.centred { margin: 0 auto; }
  .child.right { margin-left: auto; }
  .title { flex: 1; margin: 0; }
  .inner { flex: 1; display: flex; }
  .tiny { flex: none; width: 30px; height: 10px; margin-left: auto; }
  .label { flex: none; margin-left: auto; }
`;

/** The shares of a move at which its content is checked. */
const SHARES = [0.15, 0.3, 0.6];

/** Pause the move of `root` and of every element under it, and set all of them to `ms` of their own time. */
function seekAll(handle: MotionHandle, root: HTMLElement, ms: number): void {
  handle.pause();
  handle.seek(ms);
  for (const element of [root, ...root.querySelectorAll<HTMLElement>('*')]) {
    for (const animation of element.getAnimations()) {
      animation.pause();
      animation.currentTime = ms;
    }
  }
}

/** The element is `width` by `height` as measured on screen, within half a pixel. */
function expectSize(element: HTMLElement, width: number, height: number): void {
  const r = element.getBoundingClientRect();
  expect(
    Math.abs(r.width - width),
    `width measured ${r.width}, expected ${width}`,
  ).toBeLessThanOrEqual(0.5);
  expect(
    Math.abs(r.height - height),
    `height measured ${r.height}, expected ${height}`,
  ).toBeLessThanOrEqual(0.5);
}

it('a child keeps its size while its card resizes, and the card shows an intermediate width', async () => {
  page(
    cardCss,
    '<div class="card" id="card"><div class="child" id="child"></div></div>',
  );
  const card = byId('card');
  const child = byId('child');
  const binding = bindTo(card);
  card.classList.add('wide');
  await Promise.resolve();
  const handle = moving(binding);
  for (const share of SHARES) {
    seekAll(handle, card, share * handle.duration);
    const width = card.getBoundingClientRect().width;
    expect(width, `card width ${width} at ${share * 100} %`).toBeGreaterThan(
      200,
    );
    expectSize(child, 80, 20);
  }
});

it('[Review Focus 2] a centred child stays centred, and a child at the right keeps 20 px to the right edge', async () => {
  page(
    cardCss,
    '<div class="card" id="card-a"><div class="child centred" id="centred"></div></div><div class="card" id="card-b"><div class="child right" id="right"></div></div>',
  );
  const a = byId('card-a');
  const b = byId('card-b');
  const bindingA = bindTo(a);
  const bindingB = bindTo(b);
  a.classList.add('wide');
  b.classList.add('wide');
  await Promise.resolve();
  const handleA = moving(bindingA);
  const handleB = moving(bindingB);
  for (const share of SHARES) {
    seekAll(handleA, a, share * handleA.duration);
    seekAll(handleB, b, share * handleB.duration);
    const card = a.getBoundingClientRect();
    const centred = byId('centred').getBoundingClientRect();
    const offset =
      centred.left + centred.width / 2 - (card.left + card.width / 2);
    expect(
      Math.abs(offset),
      `centre offset ${offset} px at ${share * 100} %`,
    ).toBeLessThanOrEqual(1);
    const cardB = b.getBoundingClientRect();
    const right = byId('right').getBoundingClientRect();
    const gap = cardB.right - right.right;
    expect(
      Math.abs(gap - 20),
      `right gap ${gap} px at ${share * 100} %`,
    ).toBeLessThanOrEqual(1);
  }
});

it('a block title with text keeps its final width, and its start edge stays 20 px from the left', async () => {
  page(
    cardCss,
    '<div class="card" id="card"><h3 class="title" id="title">Title</h3></div>',
  );
  const card = byId('card');
  const title = byId('title');
  const binding = bindTo(card);
  card.classList.add('wide');
  await Promise.resolve();
  const handle = moving(binding);
  for (const share of SHARES) {
    seekAll(handle, card, share * handle.duration);
    const r = title.getBoundingClientRect();
    const c = card.getBoundingClientRect();
    expect(
      Math.abs(r.width - 360),
      `title width ${r.width} px at ${share * 100} %`,
    ).toBeLessThanOrEqual(0.5);
    expect(
      Math.abs(r.left - c.left - 20),
      `title edge ${r.left - c.left} px at ${share * 100} %`,
    ).toBeLessThanOrEqual(1);
  }
});

it('the innermost child of a nested box keeps its size', async () => {
  page(
    cardCss,
    '<div class="card" id="card"><div class="inner" id="inner"><div class="tiny" id="tiny"></div></div></div>',
  );
  const card = byId('card');
  const tiny = byId('tiny');
  const binding = bindTo(card);
  card.classList.add('wide');
  await Promise.resolve();
  const handle = moving(binding);
  for (const share of SHARES) {
    seekAll(handle, card, share * handle.duration);
    expectSize(tiny, 30, 10);
  }
});

it('[Review Focus 5] a text change seen without a move is in the cache before the next move', async () => {
  page(
    cardCss,
    '<div class="card" id="card"><span class="label" id="label">Short</span></div>',
  );
  const card = byId('card');
  const label = byId('label');
  const binding = bindTo(card);
  (label.firstChild as Text).data = 'A much longer label';
  await Promise.resolve();
  expect(binding.handle).toBeNull();
  const before = local(label, card);
  card.classList.add('wide');
  await Promise.resolve();
  const handle = moving(binding);
  const finalLeft = 380 - before.width; // right-aligned in a 400 px card with 20 px padding
  for (const share of SHARES) {
    seekAll(handle, card, share * handle.duration);
    const q = (card.getBoundingClientRect().width - 200) / 200;
    const expected = before.left + (finalLeft - before.left) * q;
    const actual = local(label, card).left;
    expect(
      Math.abs(actual - expected),
      `left ${actual} px, interpolation ${expected} px at ${share * 100} %`,
    ).toBeLessThanOrEqual(1);
  }
});

it('once finished, nothing under the card keeps an inline transform or an animation', async () => {
  page(
    cardCss,
    '<div class="card" id="card"><div class="child" id="child"></div><h3 class="title">Title</h3><div class="inner"><div class="tiny"></div></div></div>',
  );
  const card = byId('card');
  const binding = bindTo(card);
  card.classList.add('wide');
  await Promise.resolve();
  expect(byId('child').getAnimations()).toHaveLength(1);
  await moving(binding).finished;
  for (const element of [card, ...card.querySelectorAll<HTMLElement>('*')]) {
    expect(element.style.translate).toBe('');
    expect(element.style.scale).toBe('');
    expect(element.getAnimations()).toHaveLength(0);
  }
});

it('a card that only moves animates none of its children', async () => {
  page(
    css() + cardCss,
    '<div class="row" id="row"><div class="card" id="card"><div class="child" id="child"></div></div></div>',
  );
  const row = byId('row');
  const card = byId('card');
  const binding = bindTo(card);
  row.classList.add('end');
  await Promise.resolve();
  expect(binding.handle).not.toBeNull();
  expect(byId('child').getAnimations()).toHaveLength(0);
  await moving(binding).finished;
});

it('a card of 30 children animates at most 24 of them', async () => {
  const children = Array.from(
    { length: 30 },
    () => '<div class="child"></div>',
  ).join('');
  page(cardCss, `<div class="card" id="card">${children}</div>`);
  const card = byId('card');
  const binding = bindTo(card);
  card.classList.add('wide');
  await Promise.resolve();
  const animated = Array.from(card.querySelectorAll<HTMLElement>('*')).filter(
    (element) => element.getAnimations().length > 0,
  );
  expect(
    animated.length,
    `${animated.length} children animated`,
  ).toBeGreaterThan(0);
  expect(
    animated.length,
    `${animated.length} children animated`,
  ).toBeLessThanOrEqual(24);
  await moving(binding).finished;
});

/** On screen, the distance from the right edge of `child` to the right edge of `card`. */
const rightGap = (card: HTMLElement, child: HTMLElement): number =>
  card.getBoundingClientRect().right - child.getBoundingClientRect().right;

/** A card that grows, with a right-aligned child that must stay 20 px from its visual right edge. */
const syncPage = (): void =>
  page(
    cardCss,
    '<div class="card" id="card"><div class="child right" id="child"></div></div>',
  );

it('a card at rest scale one half keeps its right-aligned child at the same distance on screen', async () => {
  page(
    `${cardCss} .card.scaled { scale: 0.5; }`,
    '<div class="card scaled" id="card"><div class="child right" id="child"></div></div>',
  );
  const card = byId('card');
  const child = byId('child');
  const binding = bindTo(card);
  card.classList.add('wide');
  await Promise.resolve();
  const handle = moving(binding);
  for (const share of SHARES) {
    seekAll(handle, card, share * handle.duration);
    const gap = rightGap(card, child);
    expect(
      Math.abs(gap - 10),
      `gap ${gap} px at ${share * 100} %`,
    ).toBeLessThanOrEqual(1);
    expectSize(child, 40, 10);
  }
});

it('[sync] a right-aligned child stays 20 px from the visual right edge of its card, on a move from rest', async () => {
  syncPage();
  const card = byId('card');
  const child = byId('child');
  const binding = bindTo(card);
  card.classList.add('wide');
  await Promise.resolve();
  const handle = moving(binding);
  for (const share of SHARES) {
    seekAll(handle, card, share * handle.duration);
    const gap = rightGap(card, child);
    expect(
      Math.abs(gap - 20),
      `gap ${gap} px at ${share * 100} %`,
    ).toBeLessThanOrEqual(1);
  }
});

it('[sync] a right-aligned child stays 20 px from the visual right edge of its card, on a CurveTiming move', async () => {
  syncPage();
  const card = byId('card');
  const child = byId('child');
  const binding = motion(card, curved);
  bindings.push(binding);
  card.classList.add('wide');
  await Promise.resolve();
  const handle = moving(binding);
  for (const share of SHARES) {
    seekAll(handle, card, share * handle.duration);
    const gap = rightGap(card, child);
    expect(
      Math.abs(gap - 20),
      `gap ${gap} px at ${share * 100} %`,
    ).toBeLessThanOrEqual(1);
  }
});

it('[sync] a right-aligned child stays 20 px from the visual right edge of its card, on a carried move', async () => {
  syncPage();
  const card = byId('card');
  const child = byId('child');
  const binding = bindTo(card);
  card.classList.add('wide');
  await Promise.resolve();
  const first = moving(binding);
  seekAll(first, card, 0.15 * first.duration);
  card.classList.remove('wide');
  await Promise.resolve();
  const second = moving(binding);
  for (const share of SHARES) {
    seekAll(second, card, share * second.duration);
    const gap = rightGap(card, child);
    expect(
      Math.abs(gap - 20),
      `gap ${gap} px at ${share * 100} %`,
    ).toBeLessThanOrEqual(1);
  }
});

it('[Review Focus 4] an interrupted move hands its content over without a jump, and arrives exact', async () => {
  page(
    cardCss,
    '<div class="card" id="card"><h3 class="title" id="title">Title</h3><div class="inner" id="inner"><div class="tiny" id="tiny"></div></div><div class="child right" id="child"></div></div>',
  );
  const card = byId('card');
  const nodes = ['title', 'inner', 'tiny', 'child'].map(byId);
  const binding = bindTo(card);
  card.classList.add('wide');
  await Promise.resolve();
  const first = moving(binding);
  seekAll(first, card, 0.15 * first.duration);
  const before = nodes.map((node) => node.getBoundingClientRect());
  card.classList.remove('wide');
  await Promise.resolve();
  const after = nodes.map((node) => node.getBoundingClientRect());
  // A text node takes its destination width at once, by design: its glyphs are never stretched, so only its box changes.
  nodes.forEach((node, i) => {
    const keys =
      node.id === 'title'
        ? (['left', 'top', 'height'] as const)
        : (['left', 'top', 'width', 'height'] as const);
    for (const key of keys) {
      expect(
        Math.abs(after[i][key] - before[i][key]),
        `${node.id} ${key}: ${after[i][key]} after, ${before[i][key]} before`,
      ).toBeLessThanOrEqual(2);
    }
  });
  await moving(binding).finished;
  const child = byId('child');
  expectSize(child, 80, 20);
  expect(
    Math.abs(rightGap(card, child) - 20),
    `gap ${rightGap(card, child)} px at the end`,
  ).toBeLessThanOrEqual(0.5);
  for (const element of [card, ...card.querySelectorAll<HTMLElement>('*')]) {
    expect(element.style.translate).toBe('');
    expect(element.style.scale).toBe('');
    expect(element.getAnimations()).toHaveLength(0);
  }
});

it('a carried move that returns to the size the card looks like keeps its content undistorted', async () => {
  page(
    cardCss,
    '<div class="card" id="card"><div class="child" id="child"></div></div>',
  );
  const card = byId('card');
  const child = byId('child');
  const binding = bindTo(card);
  card.classList.add('wide');
  await Promise.resolve();
  const first = moving(binding);
  seekAll(first, card, 0.15 * first.duration);
  const width = card.getBoundingClientRect().width;
  // The observer ignores style attributes: the new size is set by a class, whose rule is added to the page first.
  style.textContent += `.card.match { width: ${width}px; }`;
  card.classList.remove('wide');
  card.classList.add('match');
  await Promise.resolve();
  const second = moving(binding);
  for (const ms of [0, 50, 100]) {
    seekAll(second, card, ms);
    expectSize(child, 80, 20);
  }
});

/** A followed card that grows, holding a followed item with a dot: a followed element inside a followed element that resizes. */
const nestedCss = `
  .scope { display: flex; justify-content: flex-start; width: 500px; }
  .scope.end { justify-content: flex-end; }
  .card { display: flex; align-items: center; width: 200px; height: 60px; padding: 0 20px; box-sizing: border-box; }
  .card.wide { width: 400px; }
  .item { width: 40px; height: 40px; margin-left: auto; }
  .item.start { margin-left: 0; margin-right: auto; }
  .dot { width: 10px; height: 10px; }
`;
const nestedMarkup =
  '<div class="scope" id="scope" data-motion-scope><div class="card" id="card"><div class="item" id="item"><div class="dot" id="dot"></div></div></div></div>';

it('[Review Focus 3] a followed child keeps its size and its place while its followed card resizes', async () => {
  page(nestedCss, nestedMarkup);
  const card = byId('card');
  const item = byId('item');
  const dot = byId('dot');
  const cardBinding = bindTo(card);
  bindTo(item);
  card.classList.add('wide');
  await Promise.resolve();
  const handle = moving(cardBinding);
  for (const share of SHARES) {
    seekAll(handle, card, share * handle.duration);
    expectSize(item, 40, 40);
    const gap = rightGap(card, item);
    expect(
      Math.abs(gap - 20),
      `gap ${gap} px at ${share * 100} %`,
    ).toBeLessThanOrEqual(1);
    expectSize(dot, 10, 10);
  }
});

it('a followed child centred in a followed card that resizes is, at each share, where a linear interpolation of its boxes puts it', async () => {
  page(
    nestedCss + '.item.centred { margin: 0 auto; }',
    nestedMarkup.replace('class="item"', 'class="item centred"'),
  );
  const scope = byId('scope');
  const card = byId('card');
  const item = byId('item');
  const cardBinding = bindTo(card);
  bindTo(item);
  // Centred in a card of 200 px (padding 20 px each side) the item is 80 px from the left; in one of 400 px, 180 px.
  const startLeft = local(item, scope).left;
  expect(startLeft).toBeCloseTo(80, 0);
  card.classList.add('wide');
  await Promise.resolve();
  const endLeft = 180;
  const handle = moving(cardBinding);
  for (const share of SHARES) {
    seekAll(handle, card, share * handle.duration);
    const q = (card.getBoundingClientRect().width - 200) / 200;
    const expected = startLeft + (endLeft - startLeft) * q;
    const actual = local(item, scope).left;
    expect(
      Math.abs(actual - expected),
      `left ${actual} px, interpolation ${expected} px at ${share * 100} %`,
    ).toBeLessThanOrEqual(2);
    expectSize(item, 40, 40);
  }
});

it('a followed child that also moves inside its resizing card is, at each share, where a linear interpolation of its boxes puts it', async () => {
  page(
    nestedCss + '.item.centred { margin: 0 auto; }',
    nestedMarkup.replace('class="item"', 'class="item centred"'),
  );
  const scope = byId('scope');
  const card = byId('card');
  const item = byId('item');
  const cardBinding = bindTo(card);
  bindTo(item);
  // Centred in the card, the item starts 80 px from its left edge; aligned to the start it ends 20 px from it.
  const startLeft = local(item, scope).left;
  expect(startLeft).toBeCloseTo(80, 0);
  card.classList.add('wide');
  item.classList.replace('centred', 'start');
  await Promise.resolve();
  const endLeft = 20;
  const handle = moving(cardBinding);
  for (const share of SHARES) {
    seekAll(handle, card, share * handle.duration);
    const q = (card.getBoundingClientRect().width - 200) / 200;
    const expected = startLeft + (endLeft - startLeft) * q;
    const actual = local(item, scope).left;
    expect(
      Math.abs(actual - expected),
      `left ${actual} px, interpolation ${expected} px at ${share * 100} %`,
    ).toBeLessThanOrEqual(2);
    expectSize(item, 40, 40);
  }
});

it('a followed child centred in a card that resizes on both axes is, at each share, where a linear interpolation of its boxes puts it', async () => {
  page(
    nestedCss +
      '.item.centred { margin: 0 auto; } .card.wide { height: 120px; }',
    nestedMarkup.replace('class="item"', 'class="item centred"'),
  );
  const scope = byId('scope');
  const card = byId('card');
  const item = byId('item');
  const cardBinding = bindTo(card);
  bindTo(item);
  // Centred on both axes: 80 px from the left and 10 px from the top in a card of 200 by 60 px; 180 px and 40 px in one of 400 by 120 px.
  const start = local(item, scope);
  expect(start.left).toBeCloseTo(80, 0);
  expect(start.top).toBeCloseTo(10, 0);
  card.classList.add('wide');
  await Promise.resolve();
  const handle = moving(cardBinding);
  for (const share of SHARES) {
    seekAll(handle, card, share * handle.duration);
    const r = card.getBoundingClientRect();
    const qx = (r.width - 200) / 200;
    const qy = (r.height - 60) / 60;
    const actual = local(item, scope);
    const expectedLeft = start.left + (180 - start.left) * qx;
    const expectedTop = start.top + (40 - start.top) * qy;
    expect(
      Math.abs(actual.left - expectedLeft),
      `left ${actual.left} px, interpolation ${expectedLeft} px at ${share * 100} %`,
    ).toBeLessThanOrEqual(2);
    expect(
      Math.abs(actual.top - expectedTop),
      `top ${actual.top} px, interpolation ${expectedTop} px at ${share * 100} %`,
    ).toBeLessThanOrEqual(2);
    expectSize(item, 40, 40);
  }
});

it('[Review Focus 3] once the card has finished, its followed child and its dot are at their natural places, with nothing inline', async () => {
  page(nestedCss, nestedMarkup);
  const card = byId('card');
  const item = byId('item');
  const dot = byId('dot');
  const cardBinding = bindTo(card);
  const itemBinding = bindTo(item);
  card.classList.add('wide');
  await Promise.resolve();
  await moving(cardBinding).finished;
  expectNear(
    local(item, card),
    { left: 340, top: 10, width: 40, height: 40 },
    0.5,
  );
  expectNear(
    local(dot, card),
    { left: 340, top: 10, width: 10, height: 10 },
    0.5,
  );
  for (const element of [card, item, dot]) {
    expect(element.style.translate).toBe('');
    expect(element.style.scale).toBe('');
    expect(element.getAnimations()).toHaveLength(0);
  }
  expect(itemBinding.handle).toBeNull();
});

it('[Review Focus 3] interrupted at 15 %, the child and its dot keep their places, then arrive exact', async () => {
  page(nestedCss, nestedMarkup);
  const card = byId('card');
  const item = byId('item');
  const dot = byId('dot');
  const cardBinding = bindTo(card);
  const itemBinding = bindTo(item);
  card.classList.add('wide');
  await Promise.resolve();
  const first = moving(cardBinding);
  seekAll(first, card, 0.15 * first.duration);
  const before = [item, dot].map((element) => element.getBoundingClientRect());
  card.classList.remove('wide');
  await Promise.resolve();
  const after = [item, dot].map((element) => element.getBoundingClientRect());
  [item, dot].forEach((element, i) => {
    for (const key of ['left', 'top', 'width', 'height'] as const) {
      expect(
        Math.abs(after[i][key] - before[i][key]),
        `${element.id} ${key}: ${after[i][key]} after, ${before[i][key]} before`,
      ).toBeLessThanOrEqual(2);
    }
  });
  await moving(cardBinding).finished;
  expectNear(
    local(item, card),
    { left: 140, top: 10, width: 40, height: 40 },
    0.5,
  );
  expectNear(
    local(dot, card),
    { left: 140, top: 10, width: 10, height: 10 },
    0.5,
  );
  expect(itemBinding.handle).toBeNull();
  for (const element of [card, item, dot]) {
    expect(element.style.translate).toBe('');
    expect(element.style.scale).toBe('');
    expect(element.getAnimations()).toHaveLength(0);
  }
});

it('[Review Focus 3] a card that only moves gives its followed child no move of its own', async () => {
  page(nestedCss, nestedMarkup);
  const scope = byId('scope');
  const card = byId('card');
  const item = byId('item');
  const cardBinding = bindTo(card);
  const itemBinding = bindTo(item);
  const before = local(item, card);
  scope.classList.add('end');
  await Promise.resolve();
  expect(cardBinding.handle).not.toBeNull();
  expect(itemBinding.handle).toBeNull();
  expect(item.getAnimations()).toHaveLength(0);
  const handle = moving(cardBinding);
  for (const share of [0.15, 0.6]) {
    seekAll(handle, card, share * handle.duration);
    expectNear(local(item, card), before, 0.5);
  }
});

it('[Review Focus 3] a child that moves alone inside a card at rest plays its own move, with two keyframes', async () => {
  page(nestedCss, nestedMarkup);
  const card = byId('card');
  const item = byId('item');
  bindTo(card);
  const itemBinding = bindTo(item);
  item.classList.add('start');
  await Promise.resolve();
  expect(itemBinding.handle).not.toBeNull();
  expect(keyframeCount(item)).toBe(2);
  await moving(itemBinding).finished;
  expectNear(
    local(item, card),
    { left: 20, top: 10, width: 40, height: 40 },
    0.5,
  );
});

/** Whether an animation is a layout move: it animates the translate or the scale of its element. */
function isMove(animation: Animation): boolean {
  return (animation.effect as KeyframeEffect)
    .getKeyframes()
    .some((frame) => frame.translate != null || frame.scale != null);
}

/** Two 50 px boxes of 40 px per column item, stacked in a 200 px column: `.stack.end` packs them to the bottom. */
const stackCss = `
  .stack { display: flex; flex-direction: column; justify-content: flex-start; align-items: flex-start; width: 100px; height: 200px; }
  .stack.end { justify-content: flex-end; }
`;
const stackMarkup =
  '<div class="stack" id="stack"><div class="box" id="a"></div><div class="box" id="b"></div><div class="box" id="c"></div></div>';

/** Bind an item to fade and to reflow, the two motions of a list item, and remember both so that cleanup destroys them. */
function bindItem(
  element: HTMLElement,
  options: { settled?: boolean },
): [MotionBinding, MotionBinding] {
  const presence = motion(element, fade, options);
  const layout = motion(element, reflow);
  bindings.push(presence, layout);
  return [presence, layout];
}

it('[Review Focus 1] an item inserted between two followed items fades in, moves nothing, and the items below it move', async () => {
  page(css() + stackCss, stackMarkup);
  const stack = byId('stack');
  const layouts = ['a', 'b', 'c'].map(
    (id) => bindItem(byId(id), { settled: true })[1],
  );
  const fresh = document.createElement('div');
  fresh.className = 'box';
  stack.insertBefore(fresh, byId('b'));
  const [freshFade, freshLayout] = bindItem(fresh, {});
  await Promise.resolve();

  expect(fresh.getAnimations()).toHaveLength(1);
  expect(isMove(fresh.getAnimations()[0])).toBe(false);
  expect(
    (fresh.getAnimations()[0].effect as KeyframeEffect)
      .getKeyframes()
      .every((frame) => frame.opacity != null),
  ).toBe(true);
  expect(freshLayout.handle).toBeNull();
  expect(byId('a').getAnimations()).toHaveLength(0);
  expect(byId('b').getAnimations().some(isMove)).toBe(true);
  expect(byId('c').getAnimations().some(isMove)).toBe(true);

  const moves = [moving(layouts[1]).finished, moving(layouts[2]).finished];
  expect(await Promise.all([freshFade.setPresent(true), ...moves])).toEqual([
    'finished',
    'finished',
    'finished',
  ]);
  expectNear(
    local(byId('a'), stack),
    { left: 0, top: 0, width: 50, height: 40 },
    0.5,
  );
  expectNear(
    local(fresh, stack),
    { left: 0, top: 40, width: 50, height: 40 },
    0.5,
  );
  expectNear(
    local(byId('b'), stack),
    { left: 0, top: 80, width: 50, height: 40 },
    0.5,
  );
  expectNear(
    local(byId('c'), stack),
    { left: 0, top: 120, width: 50, height: 40 },
    0.5,
  );
  for (const element of [byId('a'), fresh, byId('b'), byId('c')]) {
    expect(element.style.translate).toBe('');
    expect(element.style.scale).toBe('');
    expect(
      Array.from(element.style).filter((property) => property !== 'opacity'),
    ).toEqual([]);
  }
});

it('[Review Focus 1] an item that starts leaving gets no layout move while its container changes', async () => {
  page(css() + stackCss, stackMarkup);
  const stack = byId('stack');
  const [, layoutA] = bindItem(byId('a'), { settled: true });
  const [leavingFade, leavingLayout] = bindItem(byId('b'), { settled: true });
  const [, layoutC] = bindItem(byId('c'), { settled: true });
  const exit = leavingFade.setPresent(false);
  stack.classList.add('end');
  await Promise.resolve();
  expect(leavingLayout.handle).toBeNull();
  expect(byId('b').getAnimations()).toHaveLength(1);
  expect(byId('b').getAnimations().some(isMove)).toBe(false);
  const moves = [moving(layoutA).finished, moving(layoutC).finished];
  await Promise.all([exit, ...moves]);
  expectNear(
    local(byId('a'), stack),
    { left: 0, top: 80, width: 50, height: 40 },
    0.5,
  );
  expectNear(
    local(byId('c'), stack),
    { left: 0, top: 160, width: 50, height: 40 },
    0.5,
  );
});

it('[Review Focus 1] a move in flight stops at the next flush of an item that is leaving', async () => {
  page(css() + stackCss, stackMarkup);
  const stack = byId('stack');
  bindItem(byId('a'), { settled: true });
  const [leavingFade, leavingLayout] = bindItem(byId('b'), { settled: true });
  stack.classList.add('end');
  await Promise.resolve();
  const flight = moving(leavingLayout);
  flight.pause();
  flight.seek(flight.duration * 0.5);
  leavingFade.setPresent(false);
  stack.classList.remove('end');
  await Promise.resolve();
  expect(await flight.finished).toBe('cancelled');
  expect(leavingLayout.handle).toBeNull();
  expect(byId('b').getAnimations().some(isMove)).toBe(false);
});

/** A rounded card, and a rounded box inside it that takes the rest of the card's width. */
const roundCss = `${cardCss}
  .round { border-radius: 16px; }
  .pill { border-radius: 50%; }
  .panel { flex: 1; height: 40px; border-radius: 8px; }
`;

/** The top-left corner radius of `element` in px, horizontal then vertical: a computed value is `h`, or `h v`. */
function cornerOf(element: HTMLElement): [number, number] {
  const [h, v = h] = getComputedStyle(element)
    .borderTopLeftRadius.split(' ')
    .map((value) => parseFloat(value));
  return [h, v];
}

it('a rounded card keeps its corners round at each instant of its resize', async () => {
  page(roundCss, '<div class="card round" id="card"></div>');
  const card = byId('card');
  const binding = bindTo(card);
  card.classList.add('wide');
  await Promise.resolve();
  const handle = moving(binding);
  for (const share of SHARES) {
    seekAll(handle, card, share * handle.duration);
    const rect = card.getBoundingClientRect();
    const [h, v] = cornerOf(card);
    const kx = rect.width / 400;
    const ky = rect.height / 60;
    expect(
      Math.abs(h * kx - 16),
      `horizontal radius ${h * kx} px at ${share * 100} %`,
    ).toBeLessThanOrEqual(0.5);
    expect(
      Math.abs(v * ky - 16),
      `vertical radius ${v * ky} px at ${share * 100} %`,
    ).toBeLessThanOrEqual(0.5);
  }
});

it('a radius in percent is not corrected: the card keeps two keyframes and no radius animation', async () => {
  page(roundCss, '<div class="card pill" id="card"></div>');
  const card = byId('card');
  const binding = bindTo(card);
  card.classList.add('wide');
  await Promise.resolve();
  expect(keyframeCount(card)).toBe(2);
  expect(
    (card.getAnimations()[0].effect as KeyframeEffect)
      .getKeyframes()
      .some((frame) => frame.borderRadius !== undefined),
  ).toBe(false);
  await moving(binding).finished;
});

it('a card without a radius keeps the two keyframes of its move', async () => {
  page(roundCss, '<div class="card" id="card"></div>');
  const card = byId('card');
  const binding = bindTo(card);
  card.classList.add('wide');
  await Promise.resolve();
  expect(keyframeCount(card)).toBe(2);
  await moving(binding).finished;
});

it('a rounded box in a resizing card keeps its corners round as it widens', async () => {
  page(
    roundCss,
    '<div class="card" id="card"><div class="panel" id="panel"></div></div>',
  );
  const card = byId('card');
  const panel = byId('panel');
  const binding = bindTo(card);
  card.classList.add('wide');
  await Promise.resolve();
  const handle = moving(binding);
  for (const share of SHARES) {
    seekAll(handle, card, share * handle.duration);
    const [h] = cornerOf(panel);
    const k = panel.getBoundingClientRect().width / 360;
    expect(
      Math.abs(h * k - 8),
      `radius ${h * k} px at ${share * 100} %`,
    ).toBeLessThanOrEqual(0.5);
  }
});

it('once finished, the card and its content have their stylesheet radius and no inline one', async () => {
  page(
    roundCss,
    '<div class="card round" id="card"><div class="panel" id="panel"></div></div>',
  );
  const card = byId('card');
  const panel = byId('panel');
  const binding = bindTo(card);
  card.classList.add('wide');
  await Promise.resolve();
  await moving(binding).finished;
  expect(card.style.borderRadius).toBe('');
  expect(panel.style.borderRadius).toBe('');
  expect(cornerOf(card)).toEqual([16, 16]);
  expect(cornerOf(panel)).toEqual([8, 8]);
});

it('a plain box serialises its border-radius as zero, the value the planning pass takes as no radius', () => {
  page(roundCss, '<div id="plain"></div>');
  expect(['', '0px']).toContain(getComputedStyle(byId('plain')).borderRadius);
});

/** A padding of `height` px, put above the followed element by a test. */
function padding(height: number): HTMLElement {
  const el = document.createElement('div');
  el.style.cssText = `flex:none;height:${height}px`;
  return el;
}

// A flight holds the overflow anchoring of its scroller: the browser must not move the position while the move runs, so
// an element inserted above the viewport during a flight leaves the content where it is (scrollTop stays the same).
it('holds the overflow anchoring of a scrolling container while a flight runs, so an insertion above the viewport does not scroll it', async () => {
  page(
    css() +
      `
      .scroller { width: 300px; height: 100px; overflow: auto; }
      .column { display: flex; flex-direction: column; height: 800px; }
      .column > .after { flex: none; height: 400px; }
    `,
    '<div class="scroller" id="scroller" data-motion-scope><div class="column" id="column"><div class="box" id="box"></div><div class="after"></div></div></div>',
  );
  const scroller = byId('scroller');
  const column = byId('column');
  const binding = bindTo(byId('box'));
  scroller.scrollTop = 350;
  // The first insertion moves the followed box down: its flight runs, and the browser may still anchor this one.
  column.prepend(padding(50));
  await Promise.resolve();
  expect(binding.handle).not.toBeNull();
  const before = scroller.scrollTop;
  // The second insertion is above the viewport, during the flight: nothing may scroll.
  column.prepend(padding(50));
  await Promise.resolve();
  expect(binding.handle).not.toBeNull();
  expect(scroller.scrollTop).toBe(before);
  expect(scroller.style.overflowAnchor).toBe('none');
  await moving(binding).finished;
  expect(scroller.style.overflowAnchor).toBe('');
});

it('holds the overflow anchoring of the page while a flight runs, and gives it back once the flight has ended', async () => {
  page(
    css() +
      `
      .column { display: flex; flex-direction: column; height: 2400px; }
      .column > .after { flex: none; height: 2000px; }
    `,
    '<div class="column" id="column"><div class="box" id="box"></div><div class="after"></div></div>',
  );
  const column = byId('column');
  const binding = bindTo(byId('box'));
  window.scrollTo(0, 350);
  expect(window.scrollY).toBeCloseTo(350, 0);
  column.prepend(padding(50));
  await Promise.resolve();
  expect(binding.handle).not.toBeNull();
  const before = window.scrollY;
  expect(before).toBeGreaterThan(0);
  column.prepend(padding(50));
  await Promise.resolve();
  expect(binding.handle).not.toBeNull();
  expect(window.scrollY).toBe(before);
  await moving(binding).finished;
  expect(document.documentElement.style.overflowAnchor).toBe('');
});

/** A presence attached with the new trigger, present: the test takes its exit with `setPresent(false)`. */
function presenceOf(element: HTMLElement): Attachment {
  const attachment = attach(element, { presence: 'layout-present-fade' });
  attached.push(attachment);
  return attachment;
}

it('a new presence that is leaving is busy for the layout, as a legacy exit is: a container change gives it no move', async () => {
  page(css() + stackCss, stackMarkup);
  const stack = byId('stack');
  const layoutA = bindTo(byId('a'));
  const b = byId('b');
  const layoutB = bindTo(b);
  const exit = presenceOf(b).setPresent(false);
  const layoutC = bindTo(byId('c'));
  stack.classList.add('end');
  await Promise.resolve();
  expect(b.getAttribute('data-motion-phase')).toBe('exit');
  expect(layoutA.handle).not.toBeNull();
  expect(layoutC.handle).not.toBeNull();
  expect(layoutB.handle).toBeNull();
  expect(b.getAnimations().some(isMove)).toBe(false);
  const moves = [moving(layoutA).finished, moving(layoutC).finished];
  expect(await Promise.all([exit, ...moves])).toEqual([
    'finished',
    'finished',
    'finished',
  ]);
  expectNear(
    local(byId('a'), stack),
    { left: 0, top: 80, width: 50, height: 40 },
    0.5,
  );
  expectNear(
    local(byId('c'), stack),
    { left: 0, top: 160, width: 50, height: 40 },
    0.5,
  );
});

it('an authored data-motion-presence that names a trigger is not a presence mark: a container change moves the element', async () => {
  page(css() + stackCss, stackMarkup);
  const stack = byId('stack');
  const b = byId('b');
  b.dataset.motionPresence = 'rise';
  const layoutB = bindTo(b);
  stack.classList.add('end');
  await Promise.resolve();
  expect(layoutB.handle).not.toBeNull();
  await moving(layoutB).finished;
  expectNear(
    local(b, stack),
    { left: 0, top: 120, width: 50, height: 40 },
    0.5,
  );
});

it('a hidden change on an element in a presence is announced by the presence: the layout does not flush for it', async () => {
  page(css() + stackCss, stackMarkup);
  const layoutC = bindTo(byId('c'));
  presenceOf(byId('b')).setPresent(false);
  byId('b').hidden = true;
  await Promise.resolve();
  expect(layoutC.handle).toBeNull();
  // The control: a hidden change on an element with no presence moves its neighbours at once.
  byId('a').hidden = true;
  await Promise.resolve();
  expect(layoutC.handle).not.toBeNull();
});

it('[Y2] a play that writes transform on an element with a layout warns once per element, in development', () => {
  page(
    css(),
    '<div class="row" id="row"><div class="box" id="box"></div><div class="box" id="other"></div><div class="box" id="free"></div></div>',
  );
  const box = byId('box');
  const other = byId('other');
  bindTo(box);
  bindTo(other);
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const timing = { duration: 40, easing: 'linear' } as const;
  const first = animateStyle(
    box,
    [{ transform: 'translateX(0px)' }, { transform: 'translateX(4px)' }],
    { timing },
  );
  const second = animateStyle(
    box,
    [{ transform: 'translateX(4px)' }, { transform: 'translateX(8px)' }],
    { timing },
  );
  const free = animateStyle(
    byId('free'),
    [{ transform: 'translateX(0px)' }, { transform: 'translateX(4px)' }],
    { timing },
  );
  expect(warn).toHaveBeenCalledTimes(1);
  expect(String(warn.mock.calls[0]?.[0])).toContain(
    'the layout corrects translate and scale, not transform: use the shorthands',
  );
  animateStyle(
    other,
    [{ transform: 'translateX(0px)' }, { transform: 'translateX(4px)' }],
    { timing },
  );
  expect(warn).toHaveBeenCalledTimes(2);
  warn.mockRestore();
  for (const handle of [first, second, free]) handle.cancel();
});

it('retarget and isFlying on an element at rest: nothing is in flight, and the change runs alone and plans nothing', () => {
  page(
    css(),
    '<div class="row" id="row"><div class="box" id="box"></div></div>',
  );
  const box = byId('box');
  bindTo(box);
  expect(isFlying(box)).toBe(false);
  let ran = 0;
  retarget(box, () => {
    ran += 1;
  });
  expect(ran).toBe(1);
  expect(box.getAnimations()).toHaveLength(0);
});

it('retarget on an element removed while it is in flight: the change runs alone, and the flight is left to the next flush', async () => {
  page(
    css(),
    '<div class="row" id="row"><div class="box" id="gone"></div><div class="box" id="box"></div></div>',
  );
  const box = byId('box');
  const binding = bindTo(box);
  byId('gone').remove();
  await Promise.resolve();
  const handle = moving(binding);
  expect(isFlying(box)).toBe(true);
  box.remove();
  expect(isFlying(box)).toBe(false);
  let ran = 0;
  retarget(box, () => {
    ran += 1;
  });
  expect(ran).toBe(1);
  expect(binding.handle).toBe(handle);
});
