import { afterEach, expect, it, vi } from 'vitest';
import { attach, getBinding, triggerNamesOf } from './attach.js';
import { defineMotion } from './define-motion.js';
import { engineModule } from './feature-loader.js';
import { inspect, revert } from './scope-entry.js';
import {
  afterLoadCooldown,
  restoreLoads,
  watchLoads,
} from './test-utils/module-loads.js';

// The engine's load is held until the one case that lands it: before it, `inspect` lists the attachments the engine has not bound.
const ENGINE = 'engine-entry';

defineMotion('scope-enter', { keyframes: [{ opacity: 0 }, { opacity: 1 }] });
defineMotion('scope-lift', { keyframes: { scale: 1.04 } });

const pages: HTMLElement[] = [];

afterEach(async () => {
  for (const page of pages.splice(0)) {
    revert(page);
    page.remove();
  }
  await restoreLoads(ENGINE);
});

/** Frames until `done` holds, at most `cap` of them; resolves whether it holds. */
async function until(done: () => boolean, cap = 300): Promise<boolean> {
  for (let frame = 0; frame < cap && !done(); frame++)
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => resolve()),
    );
  return done();
}

it('inspect lists an attachment the engine has not bound, with its names and no claim, and binds it once the engine lands', async () => {
  const page = document.createElement('div');
  document.body.append(page);
  pages.push(page);
  const card = document.createElement('div');
  page.append(card);
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  await watchLoads(ENGINE, 'all');
  try {
    const attachment = attach(card, {
      presence: 'scope-enter',
      hover: 'scope-lift',
    });
    expect(engineModule()).toBeUndefined();
    expect(triggerNamesOf(attachment)).toEqual(['presence', 'hover']);
    // The load fails, and the engine reports it: only then is the next attach allowed to start the load again.
    expect(await until(() => warn.mock.calls.length > 0)).toBe(true);
    expect(inspect(card).attachments).toEqual([
      {
        element: expect.any(String),
        bound: false,
        triggers: ['presence', 'hover'],
        claims: [],
      },
    ]);
  } finally {
    await restoreLoads(ENGINE);
    warn.mockRestore();
  }

  // Another attachment starts the engine's load again once its cooldown has passed: it lands, and binds the first attachment with it.
  await afterLoadCooldown();
  const other = document.createElement('div');
  page.append(other);
  attach(other, { hover: 'scope-lift' });
  expect(await until(() => inspect(card).attachments[0]?.bound === true)).toBe(
    true,
  );
  expect(engineModule()).toBeDefined();
  expect(inspect(card).attachments[0]).toEqual({
    element: expect.any(String),
    bound: true,
    triggers: ['presence', 'hover'],
    claims: [],
  });

  // The hover is bound once its states entry has landed: the pointer enters once it is.
  expect(await until(() => getBinding(card, 'hover') !== undefined)).toBe(true);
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
