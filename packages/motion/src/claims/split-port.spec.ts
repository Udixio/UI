import { describe, expect, it, vi } from 'vitest';
import type { TimingPlan } from '../timing-plan.js';
import type { AxisSplitApi } from '../axis-split-loader.js';
import type { MotionElement } from '../contract.js';
import type { RegistryState } from './state.js';
import type { ClaimSource } from './types.js';
import {
  expectAxes,
  maySplit,
  reconcileSplits,
  reconsiderSplits,
  refreshBridges,
  splitBaseOf,
  splitForClaim,
  splitKeyframes,
} from './split-port.js';

// The axis-split entry is not imported here: the port's notes are its own, and the answers are those of a registry with nothing split.
const elementOf = (): MotionElement => ({}) as MotionElement;

describe('the axes a motion writes, noted on an element', () => {
  it('one motion on one axis makes no split possible', () => {
    const el = elementOf();
    expectAxes(el, ['x']);
    expect(maySplit(el)).toBe(false);
  });

  it('the same axis twice makes none', () => {
    const el = elementOf();
    expectAxes(el, ['x']);
    expectAxes(el, ['x']);
    expect(maySplit(el)).toBe(false);
  });

  it('one axis, then the other, makes one possible', () => {
    const el = elementOf();
    expectAxes(el, ['x']);
    expectAxes(el, ['y']);
    expect(maySplit(el)).toBe(true);
  });

  it('one axis, then both, makes one possible', () => {
    const el = elementOf();
    expectAxes(el, ['x']);
    expectAxes(el, ['x', 'y']);
    expect(maySplit(el)).toBe(true);
  });

  it('both axes twice makes none', () => {
    const el = elementOf();
    expectAxes(el, ['x', 'y']);
    expectAxes(el, ['x', 'y']);
    expect(maySplit(el)).toBe(false);
  });

  it('a motion that times its axes apart makes one possible alone', () => {
    const el = elementOf();
    expectAxes(el, ['x', 'y'], true);
    expect(maySplit(el)).toBe(true);
  });

  it('translate and scale are noted apart: x and scaleY make none', () => {
    const el = elementOf();
    expectAxes(el, ['x']);
    expectAxes(el, ['scaleY']);
    expect(maySplit(el)).toBe(false);
  });
});

describe('without the entry, the port answers for a registry in which nothing is split', () => {
  const state = { element: elementOf() } as RegistryState;
  const source = {} as ClaimSource;
  const plan = {} as TimingPlan;

  it('the four functions that do nothing return, and splitBaseOf is undefined', () => {
    expect(splitBaseOf(state, 'translate')).toBeUndefined();
    expect(() =>
      splitForClaim(state, source, plan, [], new Set()),
    ).not.toThrow();
    expect(() => reconsiderSplits(state)).not.toThrow();
    expect(() => reconcileSplits(state)).not.toThrow();
    expect(() => refreshBridges(state)).not.toThrow();
  });

  it('splitKeyframes returns the keyframes it was given, as copies', () => {
    const frames = [{ translate: '10px 0px' }, { translate: '20px 0px' }];
    const split = splitKeyframes(
      frames,
      new Set(['x']),
      new Set(['translate']),
    );
    expect(split).toEqual(frames);
    expect(split[0]).not.toBe(frames[0]);
  });
});

describe('on a server, a claim that may split does not wait for the entry', () => {
  it('the entry, when it lands, reconciles no registry that a claim left waiting', async () => {
    vi.resetModules();
    const port = await import('./split-port.js');
    const loader = await import('../axis-split-loader.js');
    const el = elementOf();
    const state = {
      element: el,
      queue: [],
      working: false,
      reconcile: () => port.reconcileSplits(state),
    } as unknown as RegistryState;
    port.expectAxes(el, ['x']);
    port.expectAxes(el, ['y']);
    port.expectClaim(state, new Set(['y']), {
      groups: [],
    } as unknown as TimingPlan);
    const reconcile = vi.fn();
    loader.provideAxisSplit({
      reconcileSplits: reconcile,
    } as unknown as AxisSplitApi);
    expect(reconcile).not.toHaveBeenCalled();
  });
});
