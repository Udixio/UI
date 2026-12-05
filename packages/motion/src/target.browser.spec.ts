import { afterEach, beforeEach, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { attach, type Attachment } from './attach.js';
import { defineMotion } from './define-motion.js';
import { textModule } from './feature-loader.js';
import { rise } from './presets.js';
import { getSplit } from './text.js';

// The target of an element (spec §3.10): a `stagger` on the element cascades the event plays of its presence and of its in-view, among
// the elements that start with it in the same task, by visual rank. Hover, change and manual plays have no delay.

defineMotion('tgt-rise', {
  keyframes: [
    { opacity: 0, y: 16 },
    { opacity: 1, y: 0 },
  ],
});
defineMotion('tgt-other', {
  keyframes: [
    { opacity: 0, y: -16 },
    { opacity: 1, y: 0 },
  ],
});
defineMotion('tgt-delayed', {
  keyframes: [
    { opacity: 0, y: 16 },
    { opacity: 1, y: 0 },
  ],
  delay: 200,
});

let root: HTMLElement;
const made: Attachment[] = [];

beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
});

afterEach(() => {
  for (const attachment of made.splice(0)) attachment.detach();
  root.remove();
  delete document.documentElement.dataset.motionPolicy;
});

/** Keeps an attachment the test made, so that it is detached after the test. */
function attached<T extends Attachment>(attachment: T): T {
  made.push(attachment);
  return attachment;
}

/** A column of `count` items, 20px high, one above the other. */
function column(count: number): HTMLElement[] {
  const container = document.createElement('div');
  container.style.cssText =
    'position: absolute; top: 0; left: 0; width: 120px;';
  root.append(container);
  return Array.from({ length: count }, () => {
    const item = document.createElement('div');
    item.style.height = '20px';
    container.append(item);
    return item;
  });
}

/** The next animation frame. */
const nextFrame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/** Frames until `done` holds, at most `cap` of them; resolves whether it holds. */
async function until(done: () => boolean, cap = 300): Promise<boolean> {
  for (let frame = 0; frame < cap && !done(); frame++) await nextFrame();
  return done();
}

/**
 * Records whether the element has sent `motion-start`: its play sends it when the play starts, and the hold made at attach sends nothing.
 */
function recordStart(element: HTMLElement): { sent: boolean } {
  const record = { sent: false };
  element.addEventListener(
    'motion-start',
    () => {
      record.sent = true;
    },
    { once: true },
  );
  return record;
}

/** The delay of the first animation of an element, in milliseconds. */
function delayOf(element: Element): number | undefined {
  return element.getAnimations()[0]?.effect?.getTiming().delay;
}

/** Whether every item shows its rest opacity. */
const allShown = (items: HTMLElement[]) =>
  items.every((item) => getComputedStyle(item).opacity === '1');

it('cascades five items that enter in one task by visual rank, two of them with another motion', async () => {
  const items = column(5);
  for (const [index, item] of [...items.entries()].reverse())
    attached(
      attach(item, {
        presence: index === 1 || index === 3 ? 'tgt-other' : 'tgt-rise',
        stagger: 'tight',
      }),
    );
  await Promise.resolve();
  expect(items.map(delayOf)).toEqual([0, 20, 40, 60, 80]);
});

it('cascades the exits of five items as another cascade', async () => {
  const items = column(5);
  const bound = items.map((item) =>
    attached(attach(item, { presence: 'tgt-rise', stagger: 'tight' })),
  );
  await Promise.resolve();
  for (const attachment of bound) void attachment.setPresent(false);
  await Promise.resolve();
  expect(items.map(delayOf)).toEqual([0, 20, 40, 60, 80]);
});

it('gives an exit played backwards the delay of the cascade, and none of its entry', async () => {
  const items = column(3);
  const bound = items.map((item) =>
    attached(attach(item, { presence: 'tgt-delayed', stagger: 'tight' })),
  );
  await Promise.resolve();
  expect(items.map(delayOf)).toEqual([200, 220, 240]);
  await until(() => allShown(items));
  for (const attachment of bound) void attachment.setPresent(false);
  await Promise.resolve();
  expect(items.map(delayOf)).toEqual([0, 20, 40]);
});

it('gives a hover on a staggered element no delay', async () => {
  const items = column(3);
  for (const item of items)
    attached(attach(item, { hover: 'tgt-rise', stagger: 'tight' }));
  for (const item of items) await userEvent.hover(item);
  expect(
    await until(() => items.every((item) => item.getAnimations().length > 0)),
  ).toBe(true);
  expect(items.map(delayOf)).toEqual([0, 0, 0]);
});

it('cascades the elements that enter the view in one task', async () => {
  const items = column(4);
  const records = items.map(recordStart);
  for (const item of items)
    attached(
      attach(item, {
        inView: { motion: 'tgt-rise', playWhenVisible: true },
        stagger: 'tight',
      }),
    );
  expect(await until(() => records.every((record) => record.sent))).toBe(true);
  expect(items.map(delayOf)).toEqual([0, 20, 40, 60]);
});

it('reads no stagger of the motion for inView: without one on the element, the play has no delay', async () => {
  const items = column(3);
  const records = items.map(recordStart);
  for (const item of items)
    attached(attach(item, { inView: { motion: rise, playWhenVisible: true } }));
  expect(await until(() => records.every((record) => record.sent))).toBe(true);
  expect(items.map(delayOf)).toEqual([0, 0, 0]);
});

it('reverses a staggered play: each item of the cascade runs backwards from where it is', async () => {
  const items = column(3);
  const bound = items.map((item) =>
    attached(attach(item, { presence: 'tgt-rise', stagger: 'tight' })),
  );
  await Promise.resolve();
  expect(items.map(delayOf)).toEqual([0, 20, 40]);
  const handles = bound.map(
    (attachment) => attachment.binding('presence')?.handle,
  );
  for (const handle of handles) {
    handle?.pause();
    handle?.seek(100);
    handle?.reverse();
  }
  await nextFrame();
  expect(items.map((item) => item.getAnimations()[0]?.playbackRate)).toEqual([
    -1, -1, -1,
  ]);
  expect(items.map(delayOf)).toEqual([0, 20, 40]);
});

it('sends motion-start once per element of a cascade', async () => {
  const items = column(4);
  const starts = items.map(() => 0);
  items.forEach((item, index) =>
    item.addEventListener('motion-start', () => {
      starts[index] += 1;
    }),
  );
  for (const item of items)
    attached(attach(item, { presence: 'tgt-rise', stagger: 'tight' }));
  expect(await until(() => allShown(items))).toBe(true);
  expect(starts).toEqual([1, 1, 1, 1]);
});

/** The pieces the text entry cut an element into, in text order: none before the element is split. */
const piecesOf = (element: HTMLElement): HTMLElement[] => [
  ...(getSplit(element)?.pieces ?? []),
];

/** Whether every element is split, and each of its pieces has an animation. */
const allPiecesAnimated = (elements: HTMLElement[]): boolean =>
  elements.every(
    (element) =>
      piecesOf(element).length > 0 &&
      piecesOf(element).every((piece) => piece.getAnimations().length > 0),
  );

it('while the text entry loads, the whole element is held in the first keyframe', async () => {
  // The first split of this file: the text entry is cold until a split is attached, so this test runs before the others that split.
  expect(textModule()).toBeUndefined();
  const [item] = column(1);
  item.textContent = 'one two three';
  attached(attach(item, { presence: 'tgt-rise', split: 'words' }));
  expect(textModule()).toBeUndefined();
  expect(getComputedStyle(item).opacity).toBe('0');
  expect(piecesOf(item)).toHaveLength(0);
  expect(await until(() => allPiecesAnimated([item]))).toBe(true);
  expect(piecesOf(item).map(delayOf)).toEqual([0, 20, 40]);
  expect(item.getAnimations()).toHaveLength(0);
});

it('split words with inView: the words play in cascade at tight', async () => {
  const [item] = column(1);
  item.textContent = 'one two three';
  attached(
    attach(item, {
      inView: { motion: 'tgt-rise', playWhenVisible: true },
      split: 'words',
    }),
  );
  expect(await until(() => allPiecesAnimated([item]))).toBe(true);
  expect(piecesOf(item).map(delayOf)).toEqual([0, 20, 40]);
  expect(item.getAnimations()).toHaveLength(0);
});

it('a hover on the same element moves the element whole', async () => {
  const [item] = column(1);
  item.textContent = 'one two three';
  attached(attach(item, { hover: 'tgt-rise', split: 'words' }));
  await userEvent.hover(item);
  expect(await until(() => item.getAnimations().length > 0)).toBe(true);
  expect(getSplit(item)).toBeUndefined();
});

it('with stagger normal the pieces are ordered at normal, and the element has no delay among its siblings', async () => {
  const [first, second] = column(2);
  first.textContent = 'one two three';
  second.textContent = 'four five six';
  for (const item of [first, second])
    attached(
      attach(item, { presence: 'tgt-rise', split: 'words', stagger: 'normal' }),
    );
  expect(await until(() => allPiecesAnimated([first, second]))).toBe(true);
  expect(piecesOf(first).map(delayOf)).toEqual([0, 50, 100]);
  expect(piecesOf(second).map(delayOf)).toEqual([0, 50, 100]);
});

it('change replays on the pieces', async () => {
  const [item] = column(1);
  item.textContent = 'one two three';
  const attachment = attached(
    attach(item, { change: { motion: 'tgt-rise', watch: 1 }, split: 'words' }),
  );
  attachment.update({
    change: { motion: 'tgt-rise', watch: 2 },
    split: 'words',
  });
  expect(await until(() => allPiecesAnimated([item]))).toBe(true);
  expect(item.getAnimations()).toHaveLength(0);
});

it('a manual play goes to the pieces', async () => {
  const [item] = column(1);
  item.textContent = 'one two three';
  const attachment = attached(attach(item, { split: 'words' }));
  attachment.play('tgt-rise');
  expect(await until(() => allPiecesAnimated([item]))).toBe(true);
  expect(item.getAnimations()).toHaveLength(0);
});

it('detach leaves no animation on any piece', async () => {
  const [item] = column(1);
  item.textContent = 'one two three';
  const attachment = attach(item, { presence: 'tgt-rise', split: 'words' });
  expect(await until(() => allPiecesAnimated([item]))).toBe(true);
  const words = piecesOf(item);
  attachment.detach();
  expect(words.every((word) => word.getAnimations().length === 0)).toBe(true);
});

it('sends motion-start and motion-end once on the element, not per piece', async () => {
  const [item] = column(1);
  item.textContent = 'one two three';
  const events: string[] = [];
  item.addEventListener('motion-start', () => events.push('start'));
  item.addEventListener('motion-end', () => events.push('end'));
  attached(attach(item, { presence: 'tgt-rise', split: 'words' }));
  expect(await until(() => events.includes('end'))).toBe(true);
  expect(events).toEqual(['start', 'end']);
});
