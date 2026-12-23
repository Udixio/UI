import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { attach, type Attachment } from './attach.js';
import { defineMotion } from './define-motion.js';
import { statesModule, textModule } from './feature-loader.js';
import { layoutEngine } from './layout-loader.js';
import {
  afterLoadCooldown,
  loadRequests,
  restoreLoads,
  watchLoads,
} from './test-utils/module-loads.js';

// The text, layout and states entries are cold in this file: nothing here imports them. Their loads are requests the page makes to the
// dev server, which the browser fails while watched (src/test-utils/module-loads.ts). The first test checks that the requests are made and nothing loads; the others are the reports of their entries, each after the
// cooldown of its failure. The report with `development: false` is a finding (bind-load table, F-7).
const TEXT = 'text-entry';
const LAYOUT = 'layout\\.ts';
const STATES = 'state-entry';

defineMotion('acl-rise', {
  keyframes: [
    { opacity: 0, y: 24 },
    { opacity: 1, y: 0 },
  ],
});
defineMotion('acl-fade', { keyframes: [{ opacity: 0 }, { opacity: 1 }] });
defineMotion('acl-sink', {
  keyframes: [
    { opacity: 1, y: 0 },
    { opacity: 0, y: 24 },
  ],
});

let root: HTMLElement;
let made: Attachment[];
let warn: ReturnType<typeof vi.spyOn>;

const nextFrame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/** Frames, `count` of them. */
async function frames(count: number): Promise<void> {
  for (let i = 0; i < count; i++) await nextFrame();
}

/** Frames until `done` holds, at most `cap` of them; returns whether it holds. */
async function until(
  done: () => boolean | Promise<boolean>,
  cap = 240,
): Promise<boolean> {
  for (let i = 0; i < cap && !(await done()); i++) await nextFrame();
  return await done();
}

/** A new paragraph with a text, in the page. */
function element(text = ''): HTMLElement {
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
  await restoreLoads(LAYOUT);
  await restoreLoads(STATES);
  vi.restoreAllMocks();
});
it('F-7: development false: a split attach whose text entry fails reports nothing, and the text plays whole', async () => {
  expect(textModule()).toBeUndefined();
  await watchLoads(TEXT, 'all');
  const el = element('Hello big world');
  made.push(
    attach(
      el,
      { presence: 'acl-rise', split: 'words' },
      { development: false },
    ),
  );
  expect(await until(async () => (await loadRequests(TEXT)) >= 1)).toBe(true);
  await afterLoadCooldown();
  expect(textModule()).toBeUndefined();
  expect(warn).not.toHaveBeenCalled();
  expect(await until(() => getComputedStyle(el).opacity === '1')).toBe(true);
  expect(el.querySelector('[data-udx-split]')).toBeNull();
});

it('a failed text entry is reported only in a build that keeps the checks, whatever development says', async () => {
  expect(textModule()).toBeUndefined();
  await afterLoadCooldown();
  await watchLoads(TEXT, 'all');
  vi.stubGlobal('__MOTION_CHECKS__', false);
  try {
    const el = element('Hello big world');
    made.push(
      attach(
        el,
        { presence: 'acl-rise', split: 'words' },
        { development: true },
      ),
    );
    expect(await until(async () => (await loadRequests(TEXT)) >= 1)).toBe(true);
    await afterLoadCooldown();
    expect(await until(() => getComputedStyle(el).opacity === '1')).toBe(true);
    expect(warn).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
});

it('the text entry failing: a split attach reports it once and plays whole, and a later split attach plays whole without reporting it again', async () => {
  expect(textModule()).toBeUndefined();
  await afterLoadCooldown();
  await watchLoads(TEXT, 'all');
  const first = element('Hello big world');
  made.push(
    attach(
      first,
      { presence: 'acl-rise', split: 'words' },
      { development: true },
    ),
  );
  expect(await until(() => warn.mock.calls.length > 0)).toBe(true);
  expect(await until(() => getComputedStyle(first).opacity === '1')).toBe(true);
  expect(warn).toHaveBeenCalledTimes(1);
  expect(String(warn.mock.calls[0]?.[0])).toContain(
    'The text entry did not load',
  );
  expect(first.querySelector('[data-udx-split]')).toBeNull();

  await afterLoadCooldown();
  const second = element('Another line');
  const later = attach(
    second,
    { presence: 'acl-rise', present: false, split: 'words' },
    { development: true },
  );
  made.push(later);
  expect(await until(async () => (await loadRequests(TEXT)) >= 2)).toBe(true);
  await frames(5);
  expect(await later.setPresent(true)).toBe('finished');
  expect(getComputedStyle(second).opacity).toBe('1');
  expect(second.querySelector('[data-udx-split]')).toBeNull();
  expect(warn).toHaveBeenCalledTimes(1);
});

it('development false: a split attach and a layout attach request their entries, and neither entry loads or is reported', async () => {
  expect(textModule()).toBeUndefined();
  expect(layoutEngine()).toBeUndefined();
  await afterLoadCooldown();
  await watchLoads(TEXT, 'all');
  await watchLoads(LAYOUT, 'all');
  const split = element('Hello big world');
  const layout = element();
  made.push(
    attach(
      split,
      { presence: 'acl-rise', present: false, split: 'words' },
      { development: false },
    ),
    attach(layout, { layout: true }, { development: false }),
  );
  expect(
    await until(
      async () =>
        (await loadRequests(TEXT)) >= 1 && (await loadRequests(LAYOUT)) >= 1,
    ),
  ).toBe(true);
  await afterLoadCooldown();
  await frames(5);
  expect(textModule()).toBeUndefined();
  expect(layoutEngine()).toBeUndefined();
  expect(warn).not.toHaveBeenCalled();
});

it('F-7: development false: an attach that binds a hover, whose states entry fails, reports nothing', async () => {
  expect(statesModule()).toBeUndefined();
  await afterLoadCooldown();
  await watchLoads(STATES, 'all');
  made.push(
    attach(element('Hover me'), { hover: 'acl-fade' }, { development: false }),
  );
  expect(await until(async () => (await loadRequests(STATES)) >= 1)).toBe(true);
  await afterLoadCooldown();
  expect(statesModule()).toBeUndefined();
  expect(warn).not.toHaveBeenCalled();
});

it('F-7: development false: an update that adds a hover asks for the states entry, and its failed load reports nothing', async () => {
  expect(statesModule()).toBeUndefined();
  await afterLoadCooldown();
  await watchLoads(STATES, 'all');
  const attachment = attach(
    element('Hover me'),
    { presence: 'acl-fade' },
    { development: false },
  );
  made.push(attachment);
  expect(await loadRequests(STATES)).toBe(0);
  attachment.update({ presence: 'acl-fade', hover: 'acl-fade' });
  expect(await until(async () => (await loadRequests(STATES)) >= 1)).toBe(true);
  await afterLoadCooldown();
  expect(statesModule()).toBeUndefined();
  expect(warn).not.toHaveBeenCalled();
});

it('development true: an attach whose hover needs a states entry that fails reports it', async () => {
  expect(statesModule()).toBeUndefined();
  await afterLoadCooldown();
  await watchLoads(STATES, 'all');
  made.push(
    attach(element('Hover me'), { hover: 'acl-fade' }, { development: true }),
  );
  expect(await until(() => warn.mock.calls.length > 0)).toBe(true);
  expect(String(warn.mock.calls[0]?.[0])).toContain(
    'The states entry did not load',
  );
});

it('a layout trigger whose layout entry does not load is not followed, and development says so', async () => {
  expect(layoutEngine()).toBeUndefined();
  await afterLoadCooldown();
  await watchLoads(LAYOUT, 'all');
  root.innerHTML =
    '<div id="row" style="display:flex;justify-content:flex-start;width:300px;height:40px"><div id="box" style="flex:none;width:50px;height:40px"></div></div>';
  const row = root.querySelector('#row') as HTMLElement;
  const box = root.querySelector('#box') as HTMLElement;
  made.push(attach(box, { layout: true }, { development: true }));
  expect(await until(() => warn.mock.calls.length > 0)).toBe(true);
  row.style.justifyContent = 'flex-end';
  await frames(5);
  expect(box.getAnimations()).toHaveLength(0);
  expect(warn).toHaveBeenCalledTimes(1);
  expect(String(warn.mock.calls[0]?.[0])).toContain(
    'The layout entry did not load',
  );
});

it('a later attach loads the text entry once the network is back, and the split motion plays', async () => {
  expect(textModule()).toBeUndefined();
  await afterLoadCooldown();
  await restoreLoads(TEXT);
  const el = element('Hello big world');
  const attachment = attach(
    el,
    { presence: 'acl-rise', present: false, split: 'words' },
    { development: true },
  );
  made.push(attachment);
  expect(await attachment.setPresent(true)).toBe('finished');
  expect(textModule()).toBeDefined();
  expect(warn).not.toHaveBeenCalled();
});

it('a failed states entry is reported only in a build that keeps the checks, whatever development says', async () => {
  expect(statesModule()).toBeUndefined();
  await afterLoadCooldown();
  await watchLoads(STATES, 'all');
  vi.stubGlobal('__MOTION_CHECKS__', false);
  try {
    made.push(
      attach(element('Hover me'), { hover: 'acl-fade' }, { development: true }),
    );
    expect(await until(async () => (await loadRequests(STATES)) >= 1)).toBe(
      true,
    );
    await afterLoadCooldown();
    expect(warn).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
});
