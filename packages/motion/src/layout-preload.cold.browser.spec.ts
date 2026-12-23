import { expect, it } from 'vitest';
import { attach, getBinding } from './attach.js';
import { layoutEngine } from './layout-loader.js';

// A cold page: nothing here loads the layout engine, and the one case is the first thing the page does. The row is inline-styled,
// so that the page needs no stylesheet.

const nextFrame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/** Waits, frame by frame, until the condition holds: the scanner and the engine land in the frames that follow. */
async function until(condition: () => boolean): Promise<void> {
  for (let frame = 0; frame < 240 && !condition(); frame++) await nextFrame();
  expect(condition()).toBe(true);
}

/** The left edge of `element` relative to `origin`, so that the page position does not matter. */
function leftOf(element: HTMLElement, origin: HTMLElement): number {
  return (
    element.getBoundingClientRect().left - origin.getBoundingClientRect().left
  );
}

const ROW = 'display:flex;justify-content:flex-start;width:300px;height:40px';
const ITEM = 'flex:none;width:50px;height:40px';

it('Y4: attach with layout asks for the layout entry in its call: it loads with no change of a box and no other call, and a change made once it has flies', async () => {
  const host = document.createElement('div');
  host.style.cssText = ROW;
  const sibling = document.createElement('div');
  sibling.style.cssText = ITEM;
  const box = document.createElement('div');
  box.style.cssText = ITEM;
  host.append(sibling, box);
  document.body.append(host);
  try {
    expect(layoutEngine()).toBeUndefined();
    const attachment = attach(box, { layout: true });
    expect(getBinding(box, 'layout')).toBeDefined();
    await until(() => layoutEngine() !== undefined);
    expect(leftOf(box, host)).toBe(50);
    expect(box.style.translate).toBe('');
    expect(box.getAnimations()).toHaveLength(0);

    sibling.remove();
    await until(() => getBinding(box, 'layout')?.active === true);
    const flight = getBinding(box, 'layout')?.handle;
    if (!flight) throw new Error('no move in flight');
    await flight.finished;
    expect(leftOf(box, host)).toBe(0);
    attachment.detach();
  } finally {
    host.remove();
  }
});
