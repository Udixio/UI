import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { attach, getBinding, type Attachment } from './attach.js';
import { defineMotion } from './define-motion.js';
import { statesModule } from './feature-loader.js';

// The states entry is imported directly, in a page where nothing has imported it: it must leave no unhandled rejection, and register its
// triggers as it evaluates (spec §3.1). A page that imports it gets the triggers at once: there is no engine chunk to wait for.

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
  vi.restoreAllMocks();
});

it('the states entry imported leaves no unhandled rejection, and registers its triggers as it evaluates', async () => {
  await import('./state-entry.js');
  await frames(10);
  expect(rejections).toHaveLength(0);
  expect(statesModule()?.press).toBeDefined();

  const el = document.createElement('article');
  el.style.display = 'block';
  el.style.width = '200px';
  el.style.height = '120px';
  root.append(el);
  attachments.push(attach(el, { hover: 'cold-entry-lift' }));
  expect(await until(() => getBinding(el, 'hover') !== undefined)).toBe(true);
  await userEvent.hover(el);
  expect(
    await until(
      () =>
        Math.abs(Number.parseFloat(getComputedStyle(el).scale) - 1.04) < 1e-3,
    ),
  ).toBe(true);
  expect(rejections).toHaveLength(0);
});
