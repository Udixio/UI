import { afterEach, beforeEach, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { attach, type Attachment } from './attach.js';
import { defineMotion } from './define-motion.js';
import { statesModule } from './feature-loader.js';
import { setStateTween, stateTween } from './player.js';

// The states entry loads once per browser file, and the first test that loads it is the only one that meets it cold: this file is
// that test, so that the page choice is made before the load.

defineMotion('cold-null-lift', { keyframes: { scale: 1.04 } });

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

it("[Null] setStateTween(null) before the states entry loads is kept: the hover runs on the registry's own path, and no tween is in place", async () => {
  expect(statesModule()).toBeUndefined();
  setStateTween(null);
  const el = element();
  // The pointer is over the element before the attachment: the trigger reads it when it binds, once the entry has loaded.
  await userEvent.hover(el);
  attachments.push(attach(el, { hover: 'cold-null-lift' }));
  expect(await until(() => statesModule() !== undefined)).toBe(true);
  expect(stateTween()).toBeUndefined();
  expect(await until(() => el.getAnimations().length > 0)).toBe(true);
  const [animation] = el.getAnimations();
  const effect = animation.effect as KeyframeEffect;
  expect(effect.composite).not.toBe('add');
  // Candidate A: two keyframes, from the value shown to the target, with the spring's curve as its easing.
  expect(effect.getKeyframes()).toHaveLength(2);
  expect(String(effect.getTiming().easing)).toMatch(/^linear\(/);
});
