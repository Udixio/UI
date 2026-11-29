import { afterEach, beforeEach, expect, it } from 'vitest';
import { attach, getBinding, type Attachment } from './attach.js';
import { motion, type MotionBinding } from './bind.js';
import { CLAIM_LEVELS, claimsOf } from './claims.js';
import { defineMotion } from './define-motion.js';
import { engineModule } from './feature-loader.js';
import { restoreLoads, watchLoads } from './test-utils/module-loads.js';

// A legacy play that starts before the engine has landed claims nothing for the rest of that play; the next play, started once the
// engine is there, claims its channels (spec §5.1: the accepted loss). Nothing in this file imports the engine: the test blocks its
// load until the engine is needed, so the engine is not there when the first play starts.
const ENGINE = 'engine-entry';

defineMotion('cold-slide', {
  verb: 'appear',
  keyframes: [
    { opacity: 0, y: 24 },
    { opacity: 1, y: 0 },
  ],
  timing: { duration: 'duration.extraLong4', easing: 'easing.linear' },
});
defineMotion('cold-lift', { keyframes: { scale: 1.1 } });

let root: HTMLElement;
let attachments: Attachment[];
let bindings: MotionBinding[];

beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
  attachments = [];
  bindings = [];
});

afterEach(async () => {
  for (const attachment of attachments) attachment.detach();
  for (const binding of bindings) binding.destroy();
  await restoreLoads(ENGINE);
  root.remove();
});

/** An element of the test, under its root. */
function element(): HTMLElement {
  const el = document.createElement('div');
  root.append(el);
  return el;
}

/** The next animation frame. */
const nextFrame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/** Frames until `done` holds, at most `cap` of them; resolves whether it holds. */
async function until(done: () => boolean, cap = 300): Promise<boolean> {
  for (let frame = 0; frame < cap && !done(); frame++) await nextFrame();
  return done();
}

/** The views of the legacy claims that an element holds now. */
const legacyClaimsOf = (el: HTMLElement) =>
  claimsOf(el)
    .claims()
    .filter((view) => view.source.startsWith('legacy:'));

it('a legacy play started before the engine lands is not claimed, and the next one is', async () => {
  const el = element();
  const twin = element();
  expect(engineModule()).toBeUndefined();
  await watchLoads(ENGINE, 'all');
  try {
    const entry = motion(el, 'cold-slide');
    bindings.push(entry);
    // Paused, so that the play is still running when the engine lands. Nothing claims it: no engine was there when it started.
    entry.handle!.pause();
    expect(legacyClaimsOf(el)).toEqual([]);

    await restoreLoads(ENGINE);
    attachments.push(attach(twin, { hover: 'cold-lift' }));
    expect(await until(() => getBinding(twin, 'hover') !== undefined)).toBe(
      true,
    );
    expect(engineModule()).toBeDefined();
    expect(legacyClaimsOf(el)).toEqual([]);

    entry.handle!.play();
    expect(await entry.handle!.finished).toBe('finished');
    expect(legacyClaimsOf(el)).toEqual([]);

    // The next play starts with the engine there: its channels are claimed at the level of a presence.
    const exit = entry.setPresent(false);
    expect(legacyClaimsOf(el).length).toBeGreaterThan(0);
    expect(
      legacyClaimsOf(el).every((view) => view.level === CLAIM_LEVELS.presence),
    ).toBe(true);
    await exit;
  } finally {
    await restoreLoads(ENGINE);
  }
});
