import { describe, expect, it, vi } from 'vitest';
import type { MotionElement } from '../contract.js';
import type { StateTrigger } from '../trigger.js';
import { eventOf } from './event-of.js';

/**
 * A state trigger whose setter the test drives: `set` calls the setter that `watch` received, and `watch` and `stop` are spies, so
 * that the test sees the options it was given and the stop it returned.
 */
function stateTrigger() {
  let setter: ((active: boolean) => void) | undefined;
  const stop = vi.fn();
  const watch = vi.fn(
    (_element: MotionElement, set: (active: boolean) => void) => {
      setter = set;
      return stop;
    },
  );
  const trigger: StateTrigger<{ tag: string }> = { contract: 'state', watch };
  return {
    trigger,
    watch,
    stop,
    set: (active: boolean) => setter?.(active),
  };
}

/** The element a watch is given: the pure functions of this module never read it. */
const element = {} as MotionElement;

describe('eventOf', () => {
  it('fires on false to true only', () => {
    const state = stateTrigger();
    const fire = vi.fn();
    eventOf(state.trigger).watch(element, fire, { tag: 'a' });
    state.set(false);
    expect(fire).not.toHaveBeenCalled();
    state.set(true);
    expect(fire).toHaveBeenCalledTimes(1);
    state.set(false);
    expect(fire).toHaveBeenCalledTimes(1);
    state.set(true);
    expect(fire).toHaveBeenCalledTimes(2);
  });

  it('the first set fires nothing, true or false', () => {
    const onTrue = stateTrigger();
    const firstTrue = vi.fn();
    eventOf(onTrue.trigger).watch(element, firstTrue, { tag: 'a' });
    onTrue.set(true);
    expect(firstTrue).not.toHaveBeenCalled();

    const onFalse = stateTrigger();
    const firstFalse = vi.fn();
    eventOf(onFalse.trigger).watch(element, firstFalse, { tag: 'a' });
    onFalse.set(false);
    expect(firstFalse).not.toHaveBeenCalled();
  });

  it('true then true fires once', () => {
    const state = stateTrigger();
    const fire = vi.fn();
    eventOf(state.trigger).watch(element, fire, { tag: 'a' });
    state.set(false);
    state.set(true);
    state.set(true);
    expect(fire).toHaveBeenCalledTimes(1);
  });

  it('stopping stops the watch of the state', () => {
    const state = stateTrigger();
    const stop = eventOf(state.trigger).watch(element, vi.fn(), {
      tag: 'a',
    });
    stop();
    expect(state.stop).toHaveBeenCalledTimes(1);
  });

  it('the options reach the watch of the state', () => {
    const state = stateTrigger();
    const options = { tag: 'given' };
    eventOf(state.trigger).watch(element, vi.fn(), options);
    expect(state.watch).toHaveBeenCalledWith(
      element,
      expect.any(Function),
      options,
    );
  });
});
