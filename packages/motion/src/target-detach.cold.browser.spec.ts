import { expect, it } from 'vitest';
import { attach } from './attach.js';
import { defineMotion } from './define-motion.js';
import { textModule } from './feature-loader.js';

// This file is cold: no split is attached before its one test, so the text entry is still loading when the test detaches the attachment
// that plays the motion of a split. The entry loads, and nothing splits after the detach.

defineMotion('target-detach-rise', {
  keyframes: [{ opacity: 0 }, { opacity: 1 }],
});

/** Frames until `done` holds, at most `cap` of them; returns whether it holds. */
async function until(done: () => boolean, cap = 300): Promise<boolean> {
  for (let frame = 0; frame < cap && !done(); frame++)
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => resolve()),
    );
  return done();
}

it('a detach during the load of the text cancels a manual play with a split: nothing splits after it', async () => {
  expect(textModule()).toBeUndefined();
  const item = document.createElement('p');
  item.textContent = 'one two three';
  document.body.append(item);
  const attachment = attach(item, { split: 'words' });
  attachment.play('target-detach-rise');
  attachment.detach();

  expect(await until(() => textModule() !== undefined)).toBe(true);
  expect(textModule()?.getSplit(item)).toBeUndefined();
  expect(item.querySelectorAll('*')).toHaveLength(0);
  item.remove();
});
