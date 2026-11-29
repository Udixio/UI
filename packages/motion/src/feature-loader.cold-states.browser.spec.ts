import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { attach, type Attachment } from './attach.js';
import { defineMotion } from './define-motion.js';
import { statesModule } from './feature-loader.js';

// This file runs with the states entry cold: nothing here imports it, and its tests run in order. The load of the entry
// is failed once, at the loader, as split-load-failure.browser.spec.ts fails the text module (the network is outside the
// repository). The first test checks that an attachment with a hover starts that load at once, and that a failed load
// leaves the element at rest and is reported once. The second checks that a later attachment tries again, and that the
// entry is loaded when it lands.
const loads = vi.hoisted(() => ({ started: 0, failNext: true }));

vi.mock('./feature-loader.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./feature-loader.js')>();
  return {
    ...actual,
    loadStates: () => {
      loads.started += 1;
      if (loads.failNext) {
        loads.failNext = false;
        return Promise.reject(new Error('the states entry failed to load'));
      }
      return actual.loadStates();
    },
  };
});

defineMotion('cold-states-lift', { keyframes: { scale: 1.04 } });

let root: HTMLElement;
let attachments: Attachment[];

const nextFrame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/** Frames until `done` holds, at most `cap` of them; returns whether it holds. */
async function until(done: () => boolean, cap = 240): Promise<boolean> {
  for (let i = 0; i < cap && !done(); i++) await nextFrame();
  return done();
}

/** A new element in the page. */
function element(): HTMLElement {
  const el = document.createElement('article');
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
  vi.restoreAllMocks();
});

it('[States 1] a hover starts the load of the states entry as it is attached; a failed load leaves the element at rest, reported once', async () => {
  expect(statesModule()).toBeUndefined();
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const el = element();
  const before = el.getAttributeNames();

  attachments.push(attach(el, { hover: 'cold-states-lift' }));

  // The load is started by the call itself, not by a later frame.
  expect(loads.started).toBe(1);
  expect(await until(() => warn.mock.calls.length > 0, 20)).toBe(true);
  expect(warn).toHaveBeenCalledTimes(1);
  expect(statesModule()).toBeUndefined();
  expect(el.getAttributeNames()).toEqual(before);
  expect(el.getAttribute('style')).toBeNull();
  expect(el.getAnimations()).toHaveLength(0);
});

it('[States 2] a later attachment tries the load again, and the entry is loaded when it lands', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const started = loads.started;

  attachments.push(attach(element(), { hover: 'cold-states-lift' }));

  expect(loads.started).toBe(started + 1);
  expect(await until(() => statesModule() !== undefined)).toBe(true);
  expect(warn).not.toHaveBeenCalled();
  expect(typeof statesModule()?.press).toBe('function');
});
