import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { attach, getBinding, type Attachment } from './attach.js';
import { defineMotion } from './define-motion.js';
import { engineModule, loadEngine } from './feature-loader.js';
import {
  afterLoadCooldown,
  loadRequests,
  restoreLoads,
  watchLoads,
} from './test-utils/module-loads.js';

// The states entry is imported directly while the engine chunk fails to load: nothing in this file imports the engine, and the import
// of the entry is the first thing it does. The engine's request is a page request to the dev server, which the browser fails (see
// src/test-utils/module-loads.ts). The entry must leave no unhandled rejection, and the triggers it registers once a later load of the
// engine succeeds.
const ENGINE = 'engine-entry';

defineMotion('cold-entry-lift', { keyframes: { scale: 1.04 } });

let root: HTMLElement;
let attachments: Attachment[];
let rejections: unknown[];

const onRejection = (event: PromiseRejectionEvent): void => {
  rejections.push(event.reason);
};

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

beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
  attachments = [];
  rejections = [];
  window.addEventListener('unhandledrejection', onRejection);
});

afterEach(async () => {
  for (const attachment of attachments) attachment.detach();
  root.remove();
  window.removeEventListener('unhandledrejection', onRejection);
  await restoreLoads(ENGINE);
  vi.restoreAllMocks();
});

it('the states entry imported with the engine failing to load leaves no unhandled rejection, and registers its triggers when the engine loads', async () => {
  expect(engineModule()).toBeUndefined();
  await watchLoads(ENGINE, 'all');

  await import('./state-entry.js');

  expect(await until(async () => (await loadRequests(ENGINE)) >= 1, 20)).toBe(
    true,
  );
  await frames(10);
  expect(rejections).toHaveLength(0);
  expect(engineModule()).toBeUndefined();

  await afterLoadCooldown();
  await restoreLoads(ENGINE);
  await loadEngine();
  expect(engineModule()).toBeDefined();

  const el = document.createElement('article');
  el.style.display = 'block';
  el.style.width = '200px';
  el.style.height = '120px';
  root.append(el);
  attachments.push(attach(el, { hover: 'cold-entry-lift' }));
  await userEvent.hover(el);
  expect(
    await until(
      () =>
        Math.abs(Number.parseFloat(getComputedStyle(el).scale) - 1.04) < 1e-3,
    ),
  ).toBe(true);
  expect(getBinding(el, 'hover')).toBeDefined();
  expect(rejections).toHaveLength(0);
});
