import { afterEach, describe, expect, it } from 'vitest';
import { connectMotion } from './connect.js';

// The scanner is the only static import of this file (spec §3.1, §7.6). The attributes entry loads when the scanner meets its first
// attribute, so a markup element is attached a few frames after the scan; a motion defined later is imported in the test, after the
// step it follows.

let disconnect: (() => void) | undefined;
let host: HTMLElement | undefined;

const nextFrame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/** Waits, frame by frame, until the condition holds: the scanner reads each change in the frames that follow. */
async function until(condition: () => boolean): Promise<void> {
  for (let frame = 0; frame < 90 && !condition(); frame++) await nextFrame();
  expect(condition()).toBe(true);
}

afterEach(() => {
  disconnect?.();
  disconnect = undefined;
  host?.remove();
  host = undefined;
});

describe('connect alone', () => {
  it('T7: markup with data-motion-presence is attached once the attributes entry lands, and a motion defined later binds in the statement after', async () => {
    host = document.createElement('div');
    host.innerHTML = '<p data-motion-presence="alone-markup-late">late</p>';
    document.body.append(host);
    const el = host.querySelector('p') as HTMLElement;
    disconnect = connectMotion();
    const { attachmentsOf, getBinding } = await import('./attach.js');
    await until(() => attachmentsOf(el).length === 1);
    expect(getBinding(el, 'presence')).toBeUndefined();
    const { defineMotion } = await import('./define-motion.js');
    defineMotion('alone-markup-late', {
      keyframes: [{ opacity: 0 }, { opacity: 1 }],
    });
    expect(getBinding(el, 'presence')).toBeDefined();
  });
});
