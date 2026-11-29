import { afterEach, beforeEach, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { attach, type Attachment } from './attach.js';
import { defineMotion } from './define-motion.js';
import { statesModule } from './feature-loader.js';
import { settledHandle } from './compose.js';
import { setStateTween, stateTween, type StateTween } from './player.js';

// The states entry loads once per browser file, and the first test that loads it is the only one that meets it cold: this file is
// that test, so that the page choice is made before the load.

defineMotion('cold-tween-lift', { keyframes: { scale: 1.04 } });

let root: HTMLElement;
let attachments: Attachment[];

const nextFrame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/** Frames until `done` holds, at most `cap` of them; returns whether it holds. */
async function until(done: () => boolean, cap = 240): Promise<boolean> {
  for (let i = 0; i < cap && !done(); i++) await nextFrame();
  return done();
}

/** A new element in the page, sized so that the pointer can reach it. */
function element(): HTMLElement {
  const el = document.createElement('article');
  el.style.display = 'block';
  el.style.width = '200px';
  el.style.height = '120px';
  root.append(el);
  return el;
}

beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
  attachments = [];
});

afterEach(() => {
  for (const attachment of attachments) attachment.detach();
  root.remove();
});

it('[Tween] a tween set before the states entry loads is kept once the entry loads', async () => {
  expect(statesModule()).toBeUndefined();
  const calls: unknown[] = [];
  const tween: StateTween = (request) => {
    calls.push(request);
    return settledHandle();
  };
  setStateTween(tween);
  const el = element();
  // The pointer is over the element before the attachment: the trigger reads it when it binds, once the entry has loaded.
  await userEvent.hover(el);
  attachments.push(attach(el, { hover: 'cold-tween-lift' }));
  expect(await until(() => statesModule() !== undefined)).toBe(true);
  expect(stateTween()).toBe(tween);
  expect(await until(() => calls.length > 0)).toBe(true);
});
