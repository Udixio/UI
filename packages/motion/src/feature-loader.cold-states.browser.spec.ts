import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { attach, type Attachment } from './attach.js';
import { defineMotion } from './define-motion.js';
import { engineModule, statesModule } from './feature-loader.js';
import {
  afterLoadCooldown,
  loadRequests,
  restoreLoads,
  watchLoads,
} from './test-utils/module-loads.js';

// The engine and the states entry are cold in this file: nothing here imports them, and the tests run in order, the last one
// loading the entry. The loads are requests the page makes to the dev server, so the browser fails them, as a lost network
// does (src/test-utils/module-loads.ts): each test sets the failures it needs, and restores the watch after it. A load starts
// in the call that asks for it, and the requests show a few frames later.
const STATES = 'state-entry';
const ENGINE = 'engine-entry';

defineMotion('cold-states-lift', { keyframes: { scale: 1.04 } });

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
  await restoreLoads(STATES);
  await restoreLoads(ENGINE);
  vi.restoreAllMocks();
});

it('[States 1] an engine that fails to load is the one reported: the states entry is not requested, and says nothing', async () => {
  expect(engineModule()).toBeUndefined();
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  await watchLoads(ENGINE, 1);

  attachments.push(attach(element(), { hover: 'cold-states-lift' }));

  expect(await until(() => warn.mock.calls.length > 0, 20)).toBe(true);
  await frames(5);
  expect(warn).toHaveBeenCalledTimes(1);
  expect(String(warn.mock.calls[0]?.[0])).toContain('engine');
  expect(String(warn.mock.calls[0]?.[0])).not.toContain('states');
  expect(await loadRequests(STATES)).toBe(0);
  expect(statesModule()).toBeUndefined();
});

it('[States 2] a failed load of the states entry is reported once, naming it, and leaves the element at rest', async () => {
  await afterLoadCooldown();
  expect(statesModule()).toBeUndefined();
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  await watchLoads(STATES, 1);
  const el = element();
  const before = el.getAttributeNames();

  attachments.push(attach(el, { hover: 'cold-states-lift' }));

  // The engine loads first, its whole module graph from the dev server, which takes more than twenty frames in Firefox in a full run.
  expect(await until(() => warn.mock.calls.length > 0)).toBe(true);
  await frames(5);
  expect(await loadRequests(STATES)).toBe(1);
  expect(warn).toHaveBeenCalledTimes(1);
  expect(String(warn.mock.calls[0]?.[0])).toContain('states entry');
  expect(statesModule()).toBeUndefined();
  expect(el.getAttributeNames()).toEqual(before);
  expect(el.getAttribute('style')).toBeNull();
  expect(el.getAnimations()).toHaveLength(0);
});

it('[States 3] a hover or a press that an update adds starts the load, a press attached alone too; an update that keeps the trigger asks for nothing', async () => {
  await afterLoadCooldown();
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  await watchLoads(STATES, 'all');
  const attachment = attach(element(), {});
  attachments.push(attachment);
  attachment.update({});
  await frames(10);
  expect(await loadRequests(STATES)).toBe(0);

  attachment.update({ hover: 'cold-states-lift' });
  expect(await until(async () => (await loadRequests(STATES)) === 1, 20)).toBe(
    true,
  );
  expect(await until(() => warn.mock.calls.length === 1, 20)).toBe(true);
  attachment.update({ hover: 'cold-states-lift' });
  await frames(10);
  expect(await loadRequests(STATES)).toBe(1);

  await afterLoadCooldown();
  attachments.push(attach(element(), { press: 'cold-states-lift' }));
  expect(await until(async () => (await loadRequests(STATES)) === 2, 20)).toBe(
    true,
  );
  expect(await until(() => warn.mock.calls.length === 2, 20)).toBe(true);

  await afterLoadCooldown();
  const pressed = attach(element(), {});
  attachments.push(pressed);
  pressed.update({ press: 'cold-states-lift' });
  expect(await until(async () => (await loadRequests(STATES)) === 3, 20)).toBe(
    true,
  );
  expect(statesModule()).toBeUndefined();
});

it('[States 4] a later attach tries the load again, and once the entry is loaded the engine is too', async () => {
  await afterLoadCooldown();
  expect(statesModule()).toBeUndefined();
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  await watchLoads(STATES, 1);

  attachments.push(attach(element(), { hover: 'cold-states-lift' }));
  expect(await until(() => warn.mock.calls.length === 1, 20)).toBe(true);
  expect(statesModule()).toBeUndefined();

  await afterLoadCooldown();
  attachments.push(attach(element(), { hover: 'cold-states-lift' }));
  expect(await until(() => statesModule() !== undefined)).toBe(true);
  expect(await loadRequests(STATES)).toBe(2);
  expect(warn).toHaveBeenCalledTimes(1);
  expect(typeof statesModule()?.press).toBe('function');
  expect(engineModule()).toBeDefined();
});
