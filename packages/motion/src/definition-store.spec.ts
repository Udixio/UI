import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  onMotionDefined,
  onMotionDefinedFirst,
  register,
  sharedCanonical,
} from './definition-store.js';

// The lists of the store live on globalThis: a listener a test leaves there is told by every later test of the run, so each
// subscription is undone in `afterEach`, by the function it returned.
const stops: (() => void)[] = [];

afterEach(() => {
  for (const stop of stops.splice(0)) stop();
  vi.restoreAllMocks();
});

/** A canonical spec of one keyframe, as `register` takes it. */
const spec = () => sharedCanonical({ keyframes: { opacity: 1 } });

describe("the engine's list of defined motions", () => {
  it("a listener of the engine's list is told before the public listeners, whatever the order they subscribed in", () => {
    const order: string[] = [];
    stops.push(onMotionDefined(() => order.push('public')));
    stops.push(onMotionDefinedFirst(() => order.push('first')));
    register('store-order', spec());
    expect(order).toEqual(['first', 'public']);
  });

  it('the function it returns unsubscribes', () => {
    const heard: string[] = [];
    const stop = onMotionDefinedFirst((ref) => heard.push(ref.name));
    register('store-unsubscribe-a', spec());
    stop();
    register('store-unsubscribe-b', spec());
    expect(heard).toEqual(['store-unsubscribe-a']);
  });

  it("a listener of the engine's list that throws is reported, and the others are still told", () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const told: string[] = [];
    stops.push(
      onMotionDefinedFirst(() => {
        throw new Error('the engine listener');
      }),
    );
    stops.push(onMotionDefined((ref) => told.push(ref.name)));
    register('store-throws', spec());
    expect(told).toEqual(['store-throws']);
    expect(error).toHaveBeenCalledTimes(1);
  });

  it("two copies of the store share the engine's list", async () => {
    const first = await import('./definition-store.js');
    vi.resetModules();
    const second = await import('./definition-store.js');
    const order: string[] = [];
    stops.push(second.onMotionDefinedFirst(() => order.push('first')));
    stops.push(first.onMotionDefined(() => order.push('public')));
    first.register('store-copies', spec());
    expect(order).toEqual(['first', 'public']);
  });
});
