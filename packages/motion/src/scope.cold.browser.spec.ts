import { afterEach, expect, it, vi } from 'vitest';
import { attach, getBinding, triggerNamesOf } from './attach.js';
import { defineMotion } from './define-motion.js';
import { statesModule } from './feature-loader.js';
import { inspect, revert } from './scope-entry.js';
import {
  afterLoadCooldown,
  restoreLoads,
  watchLoads,
} from './test-utils/module-loads.js';

// The states entry's load is held until the one case that lands it: before it, `inspect` lists the attachments whose hover waits for it.
const STATES = 'state-entry';

defineMotion('scope-enter', { keyframes: [{ opacity: 0 }, { opacity: 1 }] });
defineMotion('scope-lift', { keyframes: { scale: 1.04 } });

const pages: HTMLElement[] = [];

afterEach(async () => {
  for (const page of pages.splice(0)) {
    revert(page);
    page.remove();
  }
  await restoreLoads(STATES);
});

/** Frames until `done` holds, at most `cap` of them; resolves whether it holds. */
async function until(done: () => boolean, cap = 300): Promise<boolean> {
  for (let frame = 0; frame < cap && !done(); frame++)
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => resolve()),
    );
  return done();
}

it('inspect lists an attachment whose hover waits for its states entry, with its names and no hover claim, and binds the hover once the entry lands', async () => {
  const page = document.createElement('div');
  document.body.append(page);
  pages.push(page);
  const card = document.createElement('div');
  page.append(card);
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  await watchLoads(STATES, 'all');
  try {
    const attachment = attach(card, {
      presence: 'scope-enter',
      hover: 'scope-lift',
    });
    expect(statesModule()).toBeUndefined();
    expect(triggerNamesOf(attachment)).toEqual(['presence', 'hover']);
    // The load fails, and the states entry reports it: only then is the next attach allowed to start the load again.
    expect(await until(() => warn.mock.calls.length > 0)).toBe(true);
    // The presence is bound at once; the hover waits for its entry, and has no claim while it waits.
    const [waiting] = inspect(card).attachments;
    expect(waiting).toMatchObject({
      element: expect.any(String),
      bound: true,
      triggers: ['presence', 'hover'],
    });
    expect(waiting?.claims.filter((claim) => claim.source === 'hover')).toEqual(
      [],
    );
  } finally {
    await restoreLoads(STATES);
    warn.mockRestore();
  }

  // Another attachment starts the load of the states entry again once its cooldown has passed: it lands, and binds the hover of the first.
  await afterLoadCooldown();
  const other = document.createElement('div');
  page.append(other);
  attach(other, { hover: 'scope-lift' });
  expect(await until(() => getBinding(card, 'hover') !== undefined)).toBe(true);
  expect(statesModule()).toBeDefined();
  expect(inspect(card).attachments[0]).toEqual({
    element: expect.any(String),
    bound: true,
    triggers: ['presence', 'hover'],
    bindings: expect.any(Array),
    // The exit of the presence has ended within the cooldown: its claim is gone, and only the hover's would be listed.
    claims: [],
  });
  expect(
    inspect(card).attachments[0]?.bindings.map((binding) => binding.trigger),
  ).toEqual(['presence', 'hover']);

  // The hover is bound once its states entry has landed: the pointer enters once it is.
  card.dispatchEvent(
    new PointerEvent('pointerenter', { pointerType: 'mouse', bubbles: false }),
  );
  expect(
    await until(() => inspect(card).attachments[0]?.claims.length === 2),
  ).toBe(true);
  expect(inspect(card).attachments[0]?.claims).toEqual([
    { channel: 'scaleX', level: 5, source: 'hover', top: true },
    { channel: 'scaleY', level: 5, source: 'hover', top: true },
  ]);
  expect(JSON.parse(JSON.stringify(inspect(card)))).toEqual(inspect(card));
});
