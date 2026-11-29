import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getBinding } from './attach.js';
import { connectMotion } from './connect.js';
import { defineMotion } from './define-motion.js';
import { defineTrigger } from './trigger.js';

// This file imports neither the engine nor the attributes entry: a page that inserts its markup before they land. Each browser spec
// file is a page of its own, so the entries load here on the first trigger attribute the scanner meets.

defineMotion('trig-rise', {
  keyframes: [
    { opacity: 0, y: 24 },
    { opacity: 1, y: 0 },
  ],
});
defineTrigger('trig-boom', {
  contract: 'state',
  watch: () => {
    throw new Error('the trigger cannot watch');
  },
});

let root: HTMLElement;
let disconnect: (() => void) | undefined;

/** An element written as markup: its attributes are the ones the scanner reads. */
function markup(html: string): HTMLElement {
  const template = document.createElement('template');
  template.innerHTML = html;
  return template.content.firstElementChild as HTMLElement;
}

const nextFrame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/** Waits, frame by frame, until the condition holds: the scanner reads each change in the frames that follow. */
async function until(condition: () => boolean): Promise<void> {
  for (let frame = 0; frame < 90 && !condition(); frame++) await nextFrame();
  expect(condition()).toBe(true);
}

beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
});

afterEach(() => {
  disconnect?.();
  disconnect = undefined;
  root.remove();
  vi.restoreAllMocks();
});

describe('the scanner before the engine and the attributes entry have landed', () => {
  it('attaches an element inserted before they land with no entry: it is not hidden, and no animation plays', async () => {
    disconnect = connectMotion({ root });
    const item = markup('<li data-motion-presence="trig-rise">item</li>');
    root.append(item);
    await Promise.resolve();
    expect(getComputedStyle(item).opacity).toBe('1');
    expect(item.getAnimations()).toHaveLength(0);
    await until(() => getBinding(item, 'presence') !== undefined);
    expect(item.getAnimations()).toHaveLength(0);
    expect(item.getAttribute('data-motion-phase')).toBe('rest');
  });

  it('attaches the other waiting elements when one of them cannot be attached, and reports it in development', async () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    disconnect = connectMotion({ root, development: true });
    const bad = markup('<p data-motion-trig-boom="trig-rise">bad</p>');
    const good = markup('<p data-motion-presence="trig-rise">good</p>');
    root.append(bad, good);
    await until(() => getBinding(good, 'presence') !== undefined);
    expect(getBinding(bad, 'trig-boom')).toBeUndefined();
    expect(
      error.mock.calls.some(([message]) =>
        String(message).includes('could not be attached'),
      ),
    ).toBe(true);
  });
});
