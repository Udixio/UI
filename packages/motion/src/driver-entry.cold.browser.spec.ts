import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { attach, getBinding, type Attachment } from './attach.js';
import { defineMotion } from './define-motion.js';
import { driversModule } from './feature-loader.js';

// The drivers entry is imported directly, in a page where nothing has imported it: it must leave no unhandled rejection, and register its
// trigger as it evaluates (spec §3.1). There is no engine chunk to wait for.

defineMotion('cold-entry-drift', { keyframes: { y: 20 } });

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

it('the drivers entry imported leaves no unhandled rejection, and registers its trigger as it evaluates', async () => {
  await import('./driver-entry.js');
  await frames(10);
  expect(rejections).toHaveLength(0);
  expect(driversModule()).toBeDefined();

  const el = document.createElement('article');
  root.append(el);
  attachments.push(attach(el, { scroll: 'cold-entry-drift' }));
  expect(await until(() => getBinding(el, 'scroll') !== undefined)).toBe(true);
  await frames(3);
  expect(rejections).toHaveLength(0);
});
