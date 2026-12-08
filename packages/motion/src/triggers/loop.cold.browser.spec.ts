import { afterEach, expect, it } from 'vitest';
import { attach, getBinding, type Attachment } from '../attach.js';
import { driversModule } from '../feature-loader.js';
import { spin } from '../presets.js';

// The loop binder comes with the drivers entry, which nothing here imports: the entry loads once per page, so this file has one
// test, and every check that needs the entry cold comes before its load.

const attachments: Attachment[] = [];
let host: HTMLElement | undefined;

/** An element of the page, under one host that the test removes. */
function element(): HTMLElement {
  if (!host) {
    host = document.createElement('div');
    document.body.append(host);
  }
  const el = document.createElement('div');
  host.append(el);
  return el;
}

/** The next animation frame. */
const nextFrame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/** Frames until `done` holds, at most `cap` of them; returns whether it holds. */
async function until(done: () => boolean, cap = 240): Promise<boolean> {
  for (let i = 0; i < cap && !done(); i++) await nextFrame();
  return done();
}

afterEach(() => {
  for (const attachment of attachments.splice(0)) attachment.detach();
  host?.remove();
  host = undefined;
});

it('a loop attached before its drivers entry loads waits for it: it shows nothing meanwhile, a pause holds, a detach cancels, and a bare loop plays once the entry loads', async () => {
  expect(driversModule()).toBeUndefined();
  const looping = element();
  const paused = element();
  const destroyed = element();
  const before = looping.getAttribute('style');
  attachments.push(attach(looping, { loop: spin }));
  attachments.push(attach(paused, { loop: { motion: spin, paused: true } }));
  attach(destroyed, { loop: spin }).detach();
  expect(getBinding(looping, 'loop')).toBeUndefined();

  await nextFrame();
  await nextFrame();
  expect(looping.getAnimations()).toHaveLength(0);
  expect(getComputedStyle(looping).rotate).toBe('none');
  expect(looping.getAttribute('style')).toBe(before);
  expect(driversModule()).toBeUndefined();

  expect(await until(() => driversModule() !== undefined)).toBe(true);
  expect(await until(() => looping.getAnimations().length === 1)).toBe(true);
  expect(looping.getAnimations()[0].playState).toBe('running');
  expect(getBinding(looping, 'loop')?.handle).toBeDefined();
  expect(paused.getAnimations()[0].playState).toBe('paused');
  expect(destroyed.getAnimations()).toHaveLength(0);
});
