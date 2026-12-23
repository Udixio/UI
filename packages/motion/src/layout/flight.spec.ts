import { describe, expect, it } from 'vitest';
import type { NumericVisualFrame } from '../contract.js';
import { springEasing } from '../spring-easing.js';
import { waapiTarget } from '../test-utils/waapi-target.js';
import { playbackOf } from './flight.js';
import type { Item, PlannedMove, Velocity } from './types.js';

/** A planned move of an element with a free spring as its timing, from rest or with a velocity. */
function moveOf(stiffness: number, velocity: Velocity | null): PlannedMove {
  const { target } = waapiTarget();
  const frames: [NumericVisualFrame, NumericVisualFrame] = [
    { x: 0, y: 0, scaleX: 1, scaleY: 1 },
    { x: 0, y: 100, scaleX: 1, scaleY: 1 },
  ];
  const item = {
    spec: { timing: { stiffness, dampingRatio: 0.6 } },
    rest: { x: 0, y: 0, sx: 1, sy: 1 },
  } as unknown as Item;
  return {
    element: target as unknown as HTMLElement,
    item,
    frames,
    velocity,
    disabled: false,
    scale: 1,
    content: null,
    radii: null,
    morph: false,
  };
}

describe('playbackOf with a free spring (spec §3.2)', () => {
  it('plays a move from rest as the linear() of the spring, at its settle time, and follows the spring', () => {
    const playback = playbackOf(moveOf(801, null), 'expressive');
    const expected = springEasing({ stiffness: 801, dampingRatio: 0.6 });
    expect(playback?.easing).toBe(expected.easing);
    expect(playback?.duration).toBeCloseTo(expected.duration * 1000, 6);
    expect(playback?.flight?.params).toEqual({
      stiffness: 801,
      dampingRatio: 0.6,
    });
  });

  it('samples a move with a velocity from the spring, and ends it exactly at its target', () => {
    const playback = playbackOf(
      moveOf(802, { x: 0, y: 500, scaleX: 0, scaleY: 0 }),
      'expressive',
    );
    expect(playback?.easing).toBe('linear');
    expect(playback?.flight?.params).toEqual({
      stiffness: 802,
      dampingRatio: 0.6,
    });
    const frames = playback?.keyframes ?? [];
    expect(frames[frames.length - 1]).toEqual({
      x: 0,
      y: 100,
      scaleX: 1,
      scaleY: 1,
    });
  });

  it('gives no playback when the probe refuses the linear() of the spring', () => {
    const move = moveOf(803, null);
    const refused = waapiTarget(() => true).target;
    expect(
      playbackOf(
        { ...move, element: refused as unknown as HTMLElement },
        'expressive',
      ),
    ).toBeNull();
  });
});
