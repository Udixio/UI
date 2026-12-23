import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Attachment } from './attach.js';
import { CLAIM_LEVELS, claimsOf, type ClaimSource } from './claims.js';
import { axisSplitModule } from './axis-split-loader.js';
import { readKeyframes, type StyleKeyframe } from './keyframes.js';
import {
  afterLoadCooldown,
  loadRequests,
  restoreLoads,
  watchLoads,
} from './test-utils/module-loads.js';
import { planTiming } from './timing-plan.js';

// The axis-split entry is cold in this file, and its load fails while the page watches it (src/test-utils/module-loads.ts). The tests
// run in order: the first one checks that production says nothing, and the second is the first failure of the entry on the page, so
// the once-per-entry report is seen by the test that makes it. The third makes a claim inside the cooldown of that failure, which asks
// for nothing. The last one waits out the cooldown, restores the network and makes a claim again.
const AXIS = 'axis-split-entry';
const SENTENCE =
  '[@udixio/motion] The axis-split entry did not load: two motions on the two axes of translate or scale cover each other, and the next motion on such an element tries again after a short wait.';

const HOVER: ClaimSource = { level: CLAIM_LEVELS.hover, name: 'hover' };
const PRESS: ClaimSource = { level: CLAIM_LEVELS.press, name: 'press' };

const planFor = (
  frames: readonly StyleKeyframe[],
  contract: 'state' | 'event',
) => planTiming(readKeyframes(frames), { contract, scale: 1 });

let root: HTMLElement;
let warn: ReturnType<typeof vi.spyOn>;
/** The two elements the second test leaves covered: the third test claims them again. */
let covered: [HTMLElement, HTMLElement];
const made: Attachment[] = [];

const nextFrame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/** Frames, `count` of them. */
async function frames(count: number): Promise<void> {
  for (let frame = 0; frame < count; frame++) await nextFrame();
}

/** Frames until `done` holds, at most `cap` of them; resolves whether it holds. */
async function until(
  done: () => boolean | Promise<boolean>,
  cap = 240,
): Promise<boolean> {
  for (let frame = 0; frame < cap && !(await done()); frame++)
    await nextFrame();
  return await done();
}

/** Whether a claim of the element shows a channel on top, by the name of its source; undefined when no such claim is there. */
function topOf(
  el: HTMLElement,
  source: ClaimSource,
  channel: string,
): boolean | undefined {
  const views = claimsOf(el)
    .claims()
    .filter((view) => view.source === source.name && view.channel === channel);
  return views.length === 0 ? undefined : views.some((view) => view.top);
}

/** A 200 by 120 px element under the root. */
function element(): HTMLElement {
  const el = document.createElement('article');
  el.style.display = 'block';
  el.style.width = '200px';
  el.style.height = '120px';
  root.append(el);
  return el;
}

/** A hover on y and a press on x, both held on the element: the two axes of one property, from two claims. */
function holdBothAxes(el: HTMLElement): void {
  const hover = [{ y: -40 }];
  const press = [{ x: 8 }];
  claimsOf(el).hold(HOVER, hover, planFor(hover, 'state'));
  claimsOf(el).hold(PRESS, press, planFor(press, 'state'));
}

beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
  warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(async () => {
  vi.unstubAllGlobals();
  for (const attachment of made.splice(0)) attachment.detach();
  root.remove();
  await restoreLoads(AXIS);
  vi.restoreAllMocks();
});

it('[Load 1] production says nothing: the two claims cover each other, and nothing is reported', async () => {
  // The development checks are off for this test, as they are in a production build (src/build-flags.d.ts).
  vi.stubGlobal('__MOTION_CHECKS__', false);
  try {
    await watchLoads(AXIS, 'all');
    const el = element();
    holdBothAxes(el);
    expect(await until(async () => (await loadRequests(AXIS)) > 0, 120)).toBe(
      true,
    );
    await frames(10);
    expect(warn).not.toHaveBeenCalled();
    expect(topOf(el, PRESS, 'x')).toBe(true);
    expect(topOf(el, HOVER, 'y')).toBe(false);
  } finally {
    vi.unstubAllGlobals();
  }
});

it('[Load 2] a split entry that does not load is reported once, with its error, and the claims cover each other', async () => {
  await watchLoads(AXIS, 'all');
  const a = element();
  const b = element();
  covered = [a, b];
  holdBothAxes(a);
  holdBothAxes(b);
  expect(await until(() => warn.mock.calls.length > 0, 120)).toBe(true);
  await frames(5);
  expect(warn).toHaveBeenCalledTimes(1);
  expect(warn.mock.calls[0]?.[0]).toBe(SENTENCE);
  expect(warn.mock.calls[0]?.[1]).toBeDefined();
  expect(axisSplitModule()).toBeUndefined();
  for (const el of [a, b]) {
    expect(topOf(el, PRESS, 'x')).toBe(true);
    expect(topOf(el, HOVER, 'y')).toBe(false);
  }
});

it('[Load 3] a claim inside the cooldown of the failed load asks for nothing: no request reaches the network, and the claim stays covered', async () => {
  const [a] = covered;
  const requests = await loadRequests(AXIS);
  const hover = [{ y: -40 }];
  claimsOf(a).hold(HOVER, hover, planFor(hover, 'state'));
  await frames(10);
  expect(await loadRequests(AXIS)).toBe(requests);
  expect(axisSplitModule()).toBeUndefined();
  expect(topOf(a, PRESS, 'x')).toBe(true);
  expect(topOf(a, HOVER, 'y')).toBe(false);
});

it('[Load 4] once the cooldown has passed, the next claim on such an element asks again, and splits it once the network is back; the other element splits at its next claim', async () => {
  const [a, b] = covered;
  await afterLoadCooldown();
  await restoreLoads(AXIS);
  // One more hover on a asks again: the load succeeds, and the landing splits a in its task.
  const hover = [{ y: -40 }];
  claimsOf(a).hold(HOVER, hover, planFor(hover, 'state'));
  expect(await until(() => axisSplitModule() !== undefined, 300)).toBe(true);
  expect(topOf(a, HOVER, 'y')).toBe(true);
  expect(topOf(a, PRESS, 'x')).toBe(true);
  // b was covered since the second test, and no claim has touched it: it stays covered until its next claim.
  expect(topOf(b, HOVER, 'y')).toBe(false);
  holdBothAxes(b);
  expect(topOf(b, HOVER, 'y')).toBe(true);
  expect(topOf(b, PRESS, 'x')).toBe(true);
});
