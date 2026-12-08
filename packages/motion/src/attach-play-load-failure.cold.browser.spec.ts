import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { attach, type Attachment } from './attach.js';
import { defineMotion } from './define-motion.js';
import { textModule } from './feature-loader.js';
import {
  loadRequests,
  restoreLoads,
  watchLoads,
} from './test-utils/module-loads.js';

// The text entry is cold in this file. A split is a description option of the attachment, and the text is asked for when the
// attachment is made (spec 3.10); the failure is reported once, and the presence plays whole.
const TEXT = 'text-entry';

defineMotion('acl-fade', { keyframes: [{ opacity: 0 }, { opacity: 1 }] });

let root: HTMLElement;
let made: Attachment[];
let warn: ReturnType<typeof vi.spyOn>;

/** Frames until `done` holds, at most `cap` of them; returns whether it holds. */
async function until(
  done: () => boolean | Promise<boolean>,
  cap = 240,
): Promise<boolean> {
  for (let i = 0; i < cap && !(await done()); i++)
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => resolve()),
    );
  return await done();
}

/** A new paragraph with a text, in the page. */
function element(text: string): HTMLElement {
  const el = document.createElement('p');
  el.textContent = text;
  root.append(el);
  return el;
}

beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
  made = [];
  warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(async () => {
  for (const attachment of made.splice(0)) attachment.detach();
  root.remove();
  await restoreLoads(TEXT);
  vi.restoreAllMocks();
});

it('a split presence whose text entry fails: the text is asked for at attach, the failure is reported once, and the element is shown whole', async () => {
  expect(textModule()).toBeUndefined();
  await watchLoads(TEXT, 'all');
  const el = element('Hello big world');
  const attachment = attach(
    el,
    {
      presence: { enter: 'acl-fade', exit: 'acl-fade' },
      present: false,
      split: 'words',
    },
    { development: true },
  );
  made.push(attachment);
  expect(await until(async () => (await loadRequests(TEXT)) >= 1)).toBe(true);
  expect(await attachment.setPresent(true)).toBe('finished');
  expect(await until(() => warn.mock.calls.length > 0)).toBe(true);
  expect(warn).toHaveBeenCalledTimes(1);
  expect(String(warn.mock.calls[0]?.[0])).toContain(
    'The text entry did not load',
  );
  expect(getComputedStyle(el).opacity).toBe('1');
  expect(el.querySelector('[data-udx-split]')).toBeNull();
});
