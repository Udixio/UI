import { afterAll, afterEach, beforeAll, expect, it } from 'vitest';
import { attach, getBinding, type Attachment } from './attach.js';
import { motion, type MotionBinding } from './bind.js';
import { CLAIM_LEVELS, claimsOf, type ClaimView } from './claims.js';
import { defineMotion } from './define-motion.js';
import { engineModule, loadContinuous } from './feature-loader.js';
import {
  loadRequests,
  restoreLoads,
  watchLoads,
} from './test-utils/module-loads.js';

// X7 (spec §7.2): the engine lands while legacy plays run, and the claims those plays made before it are kept (spec §5.1). The engine's
// load is held for the whole file, and nothing here imports the engine: the legacy plays of the cold phase start while it is held. The
// cases run in order: the first one lands the engine, and the others check what the landing did to the plays of the cold phase.
const ENGINE = 'engine-entry';

defineMotion('cold-slide', {
  verb: 'appear',
  keyframes: [
    { opacity: 0, y: 24 },
    { opacity: 1, y: 0 },
  ],
  timing: { duration: 'duration.extraLong4', easing: 'easing.linear' },
});
defineMotion('cold-quick', {
  verb: 'appear',
  keyframes: [{ opacity: 0 }, { opacity: 1 }],
  timing: { duration: 'duration.short1', easing: 'easing.linear' },
});
defineMotion('cold-breathe', {
  verb: 'loop',
  keyframes: [{ scale: 1 }, { scale: 1.1 }, { scale: 1 }],
  pause: 'control',
});
defineMotion('cold-lift', { keyframes: { scale: 1.1 } });
defineMotion('cold-dim', { keyframes: { opacity: 0.5 } });
defineMotion('cold-pulse', { keyframes: { scale: 1.2 } });

let root: HTMLElement;
const bindings: MotionBinding[] = [];
const attachments: Attachment[] = [];

/** An element of the test, under its root. */
function element(): HTMLElement {
  const el = document.createElement('div');
  root.append(el);
  return el;
}

/** Remembers a binding, so that the file's cleanup destroys it. */
function kept(binding: MotionBinding): MotionBinding {
  bindings.push(binding);
  return binding;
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
const legacyClaimsOf = (el: HTMLElement): ClaimView[] =>
  claimsOf(el)
    .claims()
    .filter((view) => view.source.startsWith('legacy:'));

// The cold phase: every legacy play below starts before the engine lands.
let slide: HTMLElement;
let covered: HTMLElement;
let breathing: HTMLElement;
let quick: HTMLElement;
let destroyed: HTMLElement;
let twin: HTMLElement;
let slideBinding: MotionBinding;
let coveredBinding: MotionBinding;

beforeAll(async () => {
  root = document.createElement('div');
  document.body.append(root);
  // The loop binds at once once its module is there: its module loads no engine.
  await loadContinuous();
  await watchLoads(ENGINE, 'all');
  slide = element();
  covered = element();
  breathing = element();
  quick = element();
  destroyed = element();
  twin = element();
  // Paused, so that the entry is still running when the engine lands.
  slideBinding = kept(motion(slide, 'cold-slide'));
  slideBinding.handle!.pause();
  coveredBinding = kept(motion(covered, 'cold-slide'));
  coveredBinding.handle!.pause();
  kept(motion(breathing, 'cold-breathe'));
  // Finished before the engine lands.
  await kept(motion(quick, 'cold-quick')).handle!.finished;
  // Destroyed before the engine lands.
  kept(motion(destroyed, 'cold-slide')).destroy();
});

afterEach(() => {
  for (const attachment of attachments.splice(0)) attachment.detach();
});

afterAll(async () => {
  for (const binding of bindings) binding.destroy();
  await restoreLoads(ENGINE);
  root.remove();
});

it('a legacy play started before the engine lands is claimed when it lands', async () => {
  // Nothing claims the play before the engine, and the legacy plays asked for no engine: its module has no request.
  expect(engineModule()).toBeUndefined();
  expect(legacyClaimsOf(slide)).toEqual([]);
  expect(await loadRequests(ENGINE)).toBe(0);

  await restoreLoads(ENGINE);
  attachments.push(attach(twin, { hover: 'cold-lift' }));
  expect(await until(() => getBinding(twin, 'hover') !== undefined)).toBe(true);
  expect(engineModule()).toBeDefined();

  // The engine took the claim of the paused entry, at the level of a presence, on its channels.
  const claims = legacyClaimsOf(slide);
  expect(claims.length).toBeGreaterThan(0);
  expect(claims.every((view) => view.level === CLAIM_LEVELS.presence)).toBe(
    true,
  );

  // Once the entry has finished, its claim is gone.
  slideBinding.handle!.play();
  expect(await slideBinding.handle!.finished).toBe('finished');
  expect(legacyClaimsOf(slide)).toEqual([]);
});

it('a manual play made when the engine lands is covered by a legacy entry that started before it', () => {
  expect(
    engineModule(),
    'case 1 lands the engine: run the file whole',
  ).toBeDefined();
  const attachment = attach(covered, {});
  attachments.push(attachment);
  attachment.play('cold-dim');
  const opacity = claimsOf(covered)
    .claims()
    .filter((view) => view.channel === 'opacity');
  const legacy = opacity.find((view) => view.source === 'legacy:appear');
  const manual = opacity.find((view) => view.source === 'manual');
  // Listed, not the top: the legacy entry's claim is the one seen.
  expect(legacy).toMatchObject({ level: CLAIM_LEVELS.presence, top: true });
  expect(manual).toBeDefined();
  expect(manual?.top).toBe(false);
});

it("a legacy loop that started before the engine is claimed at the driver's level, and a manual play is the top above it", () => {
  expect(
    engineModule(),
    'case 1 lands the engine: run the file whole',
  ).toBeDefined();
  const loop = legacyClaimsOf(breathing);
  expect(loop.length).toBeGreaterThan(0);
  expect(loop.every((view) => view.level === CLAIM_LEVELS.driver)).toBe(true);

  const attachment = attach(breathing, {});
  attachments.push(attachment);
  attachment.play('cold-pulse');
  const scale = claimsOf(breathing)
    .claims()
    .filter((view) => view.channel === 'scaleX');
  expect(scale.find((view) => view.source === 'legacy:loop')?.top).toBe(false);
  expect(scale.find((view) => view.source === 'manual')?.top).toBe(true);
});

it('a legacy play that ended, and a binding destroyed, before the engine leave no claim', () => {
  expect(engineModule()).toBeDefined();
  expect(legacyClaimsOf(quick)).toEqual([]);
  expect(legacyClaimsOf(destroyed)).toEqual([]);
});
