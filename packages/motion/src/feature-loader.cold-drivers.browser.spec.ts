import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { attach, getBinding, type Attachment } from './attach.js';
import { defineMotion } from './define-motion.js';
import { driversModule } from './feature-loader.js';
import {
  afterLoadCooldown,
  loadRequests,
  restoreLoads,
  watchLoads,
} from './test-utils/module-loads.js';

// The drivers entry is cold in this file: nothing here imports it, and the tests run in order, the last one
// loading the entry. The loads are requests the page makes to the dev server, so the browser fails them, as a lost network
// does (src/test-utils/module-loads.ts): each test sets the failures it needs, and restores the watch after it. A load starts
// in the call that asks for it, and the requests show a few frames later.
const DRIVERS = 'driver-entry';

defineMotion('cold-drivers-drift', { keyframes: { y: 20 } });

let root: HTMLElement;
let attachments: Attachment[];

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

/** A new element in the page. */
function element(): HTMLElement {
  const el = document.createElement('article');
  root.append(el);
  return el;
}

beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
  attachments = [];
});

afterEach(async () => {
  for (const attachment of attachments) attachment.detach();
  root.remove();
  await restoreLoads(DRIVERS);
  vi.restoreAllMocks();
});

it('[Drivers 2] a failed load of the drivers entry is reported once, naming it, and leaves the element at rest', async () => {
  await afterLoadCooldown();
  expect(driversModule()).toBeUndefined();
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  await watchLoads(DRIVERS, 1);
  const el = element();
  const before = el.getAttributeNames();

  attachments.push(attach(el, { scroll: 'cold-drivers-drift' }));

  // The entry loads its whole module graph from the dev server, which takes more than twenty frames in Firefox in a full run.
  expect(await until(() => warn.mock.calls.length > 0)).toBe(true);
  await frames(5);
  expect(await loadRequests(DRIVERS)).toBe(1);
  expect(warn).toHaveBeenCalledTimes(1);
  expect(String(warn.mock.calls[0]?.[0])).toContain('drivers entry');
  expect(driversModule()).toBeUndefined();
  expect(el.getAttributeNames()).toEqual(before);
  expect(el.getAttribute('style')).toBeNull();
  expect(el.getAnimations()).toHaveLength(0);
});

it('[Drivers 3] a scroll that an update adds starts the load, a scroll attached alone too; an update that keeps the trigger asks for nothing', async () => {
  await afterLoadCooldown();
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  await watchLoads(DRIVERS, 'all');
  const attachment = attach(element(), {});
  attachments.push(attachment);
  attachment.update({});
  await frames(10);
  expect(await loadRequests(DRIVERS)).toBe(0);

  attachment.update({ scroll: 'cold-drivers-drift' });
  expect(await until(async () => (await loadRequests(DRIVERS)) === 1, 20)).toBe(
    true,
  );
  expect(await until(() => warn.mock.calls.length === 1, 20)).toBe(true);
  attachment.update({ scroll: 'cold-drivers-drift' });
  await frames(10);
  expect(await loadRequests(DRIVERS)).toBe(1);

  await afterLoadCooldown();
  attachments.push(attach(element(), { scroll: 'cold-drivers-drift' }));
  expect(await until(async () => (await loadRequests(DRIVERS)) === 2, 20)).toBe(
    true,
  );
  expect(driversModule()).toBeUndefined();
});

it('[Drivers 4] a later attach tries the load again, and once the entry is loaded its scroll is bound', async () => {
  await afterLoadCooldown();
  expect(driversModule()).toBeUndefined();
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  await watchLoads(DRIVERS, 1);

  attachments.push(attach(element(), { scroll: 'cold-drivers-drift' }));
  expect(await until(() => warn.mock.calls.length === 1, 20)).toBe(true);
  expect(driversModule()).toBeUndefined();

  await afterLoadCooldown();
  const retried = element();
  attachments.push(attach(retried, { scroll: 'cold-drivers-drift' }));
  expect(await until(() => driversModule() !== undefined)).toBe(true);
  expect(await loadRequests(DRIVERS)).toBe(2);
  expect(warn).toHaveBeenCalledTimes(1);
  expect(await until(() => getBinding(retried, 'scroll') !== undefined)).toBe(
    true,
  );
});
