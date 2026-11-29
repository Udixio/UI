import { afterEach, describe, expect, it, vi } from 'vitest';
import { settledHandle } from './compose.js';
import * as player from './player.js';
import type { StateTween } from './player.js';

/** The slot of the state tween on globalThis, under the name every copy of the package shares. */
const SLOT = Symbol.for('udixio.motion.state-tween.2');

describe('the state tween slot', () => {
  afterEach(() => {
    Reflect.deleteProperty(globalThis, SLOT);
  });

  it('is empty until a tween is set or a default is given', () => {
    expect(player.stateTween()).toBeUndefined();
  });

  it('setStateTween writes the page choice to the global slot, and stateTween reads it back', () => {
    const tween: StateTween = () => settledHandle();

    player.setStateTween(tween);

    expect(
      (globalThis as unknown as Record<symbol, { page?: unknown }>)[SLOT]?.page,
    ).toBe(tween);
    expect(player.stateTween()).toBe(tween);
  });

  it("null is the page choice of the registry's own path: stateTween reads undefined, even with a default", () => {
    player.defaultStateTween(() => settledHandle());

    player.setStateTween(null);

    expect(player.stateTween()).toBeUndefined();
  });

  it('a default is read while the page has chosen nothing, and a choice made before or after it wins', () => {
    const fallback: StateTween = () => settledHandle();
    const chosen: StateTween = () => settledHandle();

    player.defaultStateTween(fallback);
    expect(player.stateTween()).toBe(fallback);
    player.setStateTween(chosen);
    player.defaultStateTween(fallback);
    expect(player.stateTween()).toBe(chosen);
  });

  it('setStateTween no longer accepts undefined', () => {
    expect(() => player.setStateTween(undefined as unknown as null)).toThrow(
      TypeError,
    );
  });

  it('a second copy of the module sees the page choice that the first one sets', async () => {
    vi.resetModules();
    const copy = await import('./player.js');
    expect(copy.setStateTween).not.toBe(player.setStateTween);
    const tween: StateTween = () => settledHandle();

    copy.setStateTween(tween);

    expect(player.stateTween()).toBe(tween);
  });
});
