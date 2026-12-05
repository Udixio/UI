import { expect, it } from 'vitest';
import { attachmentsOf } from './attach.js';
import { connectMotion } from './connect.js';
import { layoutEngine } from './layout-loader.js';

// A cold page: the element is in the markup when the scanner connects, and nothing else loads the layout engine.

const nextFrame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/** Waits, frame by frame, until the condition holds: the scanner and the engine land in the frames that follow. */
async function until(condition: () => boolean): Promise<void> {
  for (let frame = 0; frame < 240 && !condition(); frame++) await nextFrame();
  expect(condition()).toBe(true);
}

it('Y4: an element with data-motion-layout present at connectMotion asks for it', async () => {
  const root = document.createElement('div');
  const item = document.createElement('div');
  item.setAttribute('data-motion-layout', '');
  root.append(item);
  document.body.append(root);
  expect(layoutEngine()).toBeUndefined();
  const disconnect = connectMotion({ root });
  try {
    await until(() => attachmentsOf(item).length === 1);
    await until(() => layoutEngine() !== undefined);
    expect(item.getAnimations()).toHaveLength(0);
  } finally {
    disconnect();
    root.remove();
  }
});
