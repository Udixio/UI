import type { MotionHandle } from '@udixio/motion/animate';
import { describe, expect, it } from 'vitest';
import { createIndeterminatePolicyController } from './progress-policy.js';

/**
 * A motion handle that records its cancellation. With `stuck`, its cancel throws: the one way to reach the branch of the policy
 * controller that cannot stop what it began. It stands in for the motion's handle, which the controller only cancels.
 */
function pulse(options: { stuck?: boolean } = {}) {
  const calls = { cancelled: 0 };
  const stub = {
    cancel: () => {
      calls.cancelled++;
      if (options.stuck) throw new Error('cannot cancel');
    },
  } as unknown as MotionHandle;
  return { stub, calls };
}

describe('createIndeterminatePolicyController', () => {
  it('when the policy is not reduced, writes the rest frame and starts the loops, and plays no reduced loop', () => {
    const calls: string[] = [];
    const loop = pulse();
    const stop = createIndeterminatePolicyController({
      staticFrame: (reduced) => calls.push(`static ${reduced}`),
      start: (animations) => {
        calls.push('start');
        animations.push(loop.stub);
      },
      reducedLoop: () => calls.push('reduced loop'),
      restore: () => calls.push('restore'),
    });
    expect(calls).toEqual(['static false', 'start']);
    stop();
    expect(loop.calls.cancelled).toBe(1);
    expect(calls).toEqual(['static false', 'start', 'restore']);
  });

  it('when the policy is reduced, writes the reduced frame, then plays the reduced loop and not the loops', () => {
    const calls: string[] = [];
    const reduced = pulse();
    const stop = createIndeterminatePolicyController({
      reducedMotion: () => true,
      staticFrame: (isReduced) => calls.push(`static ${isReduced}`),
      start: () => calls.push('start'),
      reducedLoop: (animations) => {
        calls.push('reduced loop');
        animations.push(reduced.stub);
      },
      restore: () => calls.push('restore'),
    });
    expect(calls).toEqual(['static true', 'reduced loop']);
    stop();
    expect(reduced.calls.cancelled).toBe(1);
    expect(calls).toEqual(['static true', 'reduced loop', 'restore']);
  });

  it('when the policy is reduced and the indicator has no reduced loop, writes the reduced frame and plays nothing', () => {
    const calls: string[] = [];
    const stop = createIndeterminatePolicyController({
      reducedMotion: () => true,
      staticFrame: (reduced) => calls.push(`static ${reduced}`),
      start: () => calls.push('start'),
      restore: () => calls.push('restore'),
    });
    expect(calls).toEqual(['static true']);
    stop();
    expect(calls).toEqual(['static true', 'restore']);
  });

  it('when the reduced loop fails, rolls back to the reduced frame, cancels what it began, and rethrows the error', () => {
    const calls: string[] = [];
    const failure = new Error('no pulse');
    const began = pulse();
    expect(() =>
      createIndeterminatePolicyController({
        reducedMotion: () => true,
        staticFrame: (reduced) => calls.push(`static ${reduced}`),
        start: () => calls.push('start'),
        reducedLoop: (animations) => {
          animations.push(began.stub);
          throw failure;
        },
        restore: () => calls.push('restore'),
      }),
    ).toThrow(failure);
    expect(began.calls.cancelled).toBe(1);
    expect(calls).toEqual(['static true', 'static true', 'restore']);
  });

  it('when the loops fail to start, rolls back to the rest frame and rethrows the error, as the reduced loop does', () => {
    const calls: string[] = [];
    const failure = new Error('no loop');
    expect(() =>
      createIndeterminatePolicyController({
        staticFrame: (reduced) => calls.push(`static ${reduced}`),
        start: () => {
          throw failure;
        },
        restore: () => calls.push('restore'),
      }),
    ).toThrow(failure);
    expect(calls).toEqual(['static false', 'static false', 'restore']);
  });

  it('when the rollback cannot cancel what the reduced loop began, reports the failure with the rollback error', () => {
    const failure = new Error('no pulse');
    let thrown: unknown;
    try {
      createIndeterminatePolicyController({
        reducedMotion: () => true,
        staticFrame: () => undefined,
        start: () => undefined,
        reducedLoop: (animations) => {
          animations.push(pulse({ stuck: true }).stub);
          throw failure;
        },
        restore: () => undefined,
      });
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(AggregateError);
    const [startAndStop] = (thrown as AggregateError)
      .errors as AggregateError[];
    expect(startAndStop).toBeInstanceOf(AggregateError);
    expect(startAndStop.message).toBe(
      'Failed to start and stop progress animations',
    );
    expect(startAndStop.errors[0]).toBe(failure);
  });

  it('cleanup cancels the reduced loop and restores once, and a second cleanup does nothing', () => {
    const calls: string[] = [];
    const reduced = pulse();
    const stop = createIndeterminatePolicyController({
      reducedMotion: () => true,
      staticFrame: (isReduced) => calls.push(`static ${isReduced}`),
      start: () => undefined,
      reducedLoop: (animations) => {
        animations.push(reduced.stub);
      },
      restore: () => calls.push('restore'),
    });
    stop();
    stop();
    expect(reduced.calls.cancelled).toBe(1);
    expect(calls).toEqual(['static true', 'restore']);
  });
});
