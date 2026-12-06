import { afterEach, describe, expect, it } from 'vitest';
import { attach, type Attachment } from './attach.js';

// The engine is in the main entry (spec §3.1, §7.6): this file imports nothing of `src` but `attach`, and every test binds in the
// statement that calls `attach`, with no `await` before it.

const made: Attachment[] = [];
const elements: HTMLElement[] = [];

/** An element under the body, detached again after the test. */
function element(): HTMLElement {
  const el = document.createElement('div');
  document.body.append(el);
  elements.push(el);
  return el;
}

afterEach(() => {
  for (const attachment of made.splice(0)) attachment.detach();
  for (const el of elements.splice(0)) el.remove();
});

describe('attach alone', () => {
  it('T1: presence, change, in-view and layout are bound in the statement after attach', () => {
    const el = element();
    const attachment = attach(el, {
      presence: { keyframes: [{ opacity: 0 }, { opacity: 1 }] },
      change: { motion: { keyframes: { scale: 1.1 } }, watch: 0 },
      inView: { keyframes: { opacity: 1 } },
      layout: true,
    });
    made.push(attachment);
    expect(attachment.binding('presence')).toBeDefined();
    expect(attachment.binding('change')).toBeDefined();
    expect(attachment.binding('in-view')).toBeDefined();
    expect(attachment.binding('layout')).toBeDefined();
  });

  it('T2: a present element plays its entry in the task of the attach', () => {
    const el = element();
    made.push(
      attach(el, { presence: { keyframes: [{ opacity: 0 }, { opacity: 1 }] } }),
    );
    expect(el.getAnimations().length).toBeGreaterThan(0);
  });
});
