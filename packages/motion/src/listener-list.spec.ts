import { describe, expect, it, vi } from 'vitest';
import { listenerSet, subscribe } from './listener-list.js';

describe('listenerSet', () => {
  it('gives the same list for the same symbol, and a list of its own to each other symbol', () => {
    const first = Symbol.for('udixio.motion.listener-list.spec.first');
    const second = Symbol.for('udixio.motion.listener-list.spec.second');
    expect(listenerSet(first)).toBe(listenerSet(first));
    expect(listenerSet(first)).not.toBe(listenerSet(second));
  });

  it('keeps the list on globalThis, so that another copy of the module shares it', async () => {
    const key = Symbol.for('udixio.motion.listener-list.spec.copies');
    const list = listenerSet(key);
    vi.resetModules();
    const copy = await import('./listener-list.js');
    expect(copy.listenerSet(key)).toBe(list);
    expect((globalThis as unknown as Record<symbol, unknown>)[key]).toBe(list);
  });
});

describe('subscribe', () => {
  it('adds the listener to the list, and the function it returns removes it', () => {
    const set = new Set<() => void>();
    const listener = () => undefined;
    const stop = subscribe(set, listener);
    expect(set.has(listener)).toBe(true);
    stop();
    expect(set.has(listener)).toBe(false);
  });
});
