import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { attach, type Attachment } from './attach.js';
import { defineMotion } from './define-motion.js';
import { textModule } from './feature-loader.js';
import { getSplit } from './text.js';
import {
  loadRequests,
  restoreLoads,
  watchLoads,
} from './test-utils/module-loads.js';

// The text entry is cold in this file, and its load fails on the network (`watchLoads`): an entry plays the element whole and makes
// no split. Nothing is mocked: the failure is the request's.
const TEXT = 'text-entry';

defineMotion('split-load-failure-fade', {
  keyframes: [{ opacity: 0 }, { opacity: 1 }],
});

let root: HTMLElement;
const made: Attachment[] = [];

beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
});

afterEach(async () => {
  for (const attachment of made.splice(0)) attachment.detach();
  root.remove();
  await restoreLoads(TEXT);
  vi.restoreAllMocks();
});

/** The next animation frame. */
const nextFrame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/** Frames until `done` holds, at most `cap` of them; resolves whether it holds. */
async function until(done: () => boolean, cap = 300): Promise<boolean> {
  for (let frame = 0; frame < cap && !done(); frame++) await nextFrame();
  return done();
}

/** Keeps an attachment the test made, so that it is detached after the test. */
function attached<T extends Attachment>(attachment: T): T {
  made.push(attachment);
  return attachment;
}

/** A paragraph under the root of the test, with its text. */
function paragraph(text: string): HTMLParagraphElement {
  const p = document.createElement('p');
  p.textContent = text;
  root.append(p);
  return p;
}

it('an entry whose text entry fails to load plays the element whole, and makes no split', async () => {
  expect(textModule()).toBeUndefined();
  await watchLoads(TEXT, 'all');
  const p = paragraph('Hello big world');
  attached(
    attach(
      p,
      { presence: 'split-load-failure-fade', split: 'words' },
      { development: true },
    ),
  );
  expect(getComputedStyle(p).opacity).toBe('0');
  expect(await until(() => getComputedStyle(p).opacity === '1')).toBe(true);
  expect(await loadRequests(TEXT)).toBe(1);
  expect(textModule()).toBeUndefined();
  expect(getSplit(p)).toBeUndefined();
  expect(p.querySelector('[data-udx-split]')).toBeNull();
  expect(p.getAnimations()).toHaveLength(0);
  expect(p.getAttribute('data-motion-phase')).toBe('rest');
});
