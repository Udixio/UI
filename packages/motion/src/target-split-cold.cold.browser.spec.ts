import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { attach, type Attachment } from './attach.js';
import { defineMotion } from './define-motion.js';
import { textModule } from './feature-loader.js';
import { getSplit } from './text.js';
import {
  afterLoadCooldown,
  restoreLoads,
  watchLoads,
} from './test-utils/module-loads.js';

// The text entry is cold in this file, and its load is a request to the dev server, which the browser fails while it is watched
// (src/test-utils/module-loads.ts). The tests run in order: the first asks for the entry while the network fails it, so the entry
// stays cold; the second waits for the cooldown of that failure, restores the network, and the entry loads.
const TEXT = 'text-entry';

defineMotion('split-cold-fade', {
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

it('an exit requested while the text entry is cold plays the element whole, at once, and is not held back by the load', async () => {
  expect(textModule()).toBeUndefined();
  await watchLoads(TEXT, 'all');
  const p = paragraph('Hello big world');
  const attachment = attached(
    attach(
      p,
      { presence: 'split-cold-fade', split: 'words' },
      { development: true },
    ),
  );
  // The entry holds the element in its first frame while the text entry loads.
  expect(getComputedStyle(p).opacity).toBe('0');

  const exit = attachment.setPresent(false);
  expect(p.getAnimations()).toHaveLength(1);
  expect(p.querySelector('[data-udx-split]')).toBeNull();
  expect(await exit).toBe('finished');
  expect(textModule()).toBeUndefined();
  expect(p.getAttribute('data-motion-phase')).toBe('exit');
});

// Finding (split-cold, see the table): the hold of an entry on a cold text is an animation in this model; the old test read none.
it.fails(
  'finding: the hold of an entry on a cold text runs no animation',
  async () => {
    await watchLoads(TEXT, 'all');
    const p = paragraph('Hello big world');
    attached(
      attach(
        p,
        { presence: 'split-cold-fade', split: 'words' },
        { development: true },
      ),
    );
    expect(getComputedStyle(p).opacity).toBe('0');
    expect(p.getAnimations()).toHaveLength(0);
  },
);

it('an entry requested while the text entry is cold holds the first frame until the module loads, then plays split', async () => {
  // The first test left the load failing: after its cooldown, the network is restored and the entry loads.
  await afterLoadCooldown();
  await restoreLoads(TEXT);
  expect(textModule()).toBeUndefined();
  const p = paragraph('Hello big world');
  attached(
    attach(
      p,
      { presence: 'split-cold-fade', split: 'words' },
      { development: true },
    ),
  );
  expect(getComputedStyle(p).opacity).toBe('0');
  expect(p.querySelector('[data-udx-split]')).toBeNull();

  expect(await until(() => textModule() !== undefined)).toBe(true);
  expect(await until(() => getSplit(p) !== undefined)).toBe(true);
  expect(getSplit(p)?.pieces.map((piece) => piece.textContent)).toEqual([
    'Hello',
    'big',
    'world',
  ]);
  expect(
    await until(() => p.getAttribute('data-motion-phase') === 'rest'),
  ).toBe(true);
  expect(getComputedStyle(p).opacity).toBe('1');
});
