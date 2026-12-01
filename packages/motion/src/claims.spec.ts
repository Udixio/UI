import { describe, expect, it } from 'vitest';
import { CLAIM_LEVELS, compareClaims, handBackAim } from './claims.js';
import { mergeable } from './claims/split-merge.js';
import type { ClaimRecord, RegistryState, Visible } from './claims/state.js';
import type { PlayedAnimations } from './player.js';

/** Every level of the model. */
const LEVELS = Object.values(CLAIM_LEVELS);

describe('the order of claims', () => {
  it("the levels are the model's", () => {
    expect(CLAIM_LEVELS).toEqual({
      kept: 2,
      driver: 3,
      state: 4,
      hover: 5,
      focus: 6,
      press: 7,
      event: 8,
      presence: 9,
    });
  });

  it.each(
    LEVELS.flatMap((a) => LEVELS.filter((b) => b !== a).map((b) => [a, b])),
  )(
    'the top of a channel for levels %i and %i is the higher level, whatever the rank and the start',
    (a, b) => {
      const higher = { level: Math.max(a, b), order: 0, sequence: 1 };
      // The later claim, with the higher rank, sits on the lower level: the level decides first.
      const lower = { level: Math.min(a, b), order: 5, sequence: 2 };
      expect([lower, higher].sort(compareClaims).at(-1)).toBe(higher);
    },
  );

  it('at one level, the higher rank is above, whatever started first', () => {
    const started = { level: CLAIM_LEVELS.state, order: 1, sequence: 1 };
    const ranked = { level: CLAIM_LEVELS.state, order: 0, sequence: 2 };
    expect(compareClaims(started, ranked)).toBeGreaterThan(0);
    expect(compareClaims(ranked, started)).toBeLessThan(0);
  });

  it('at one level and one rank, the later start is above', () => {
    const earlier = { level: CLAIM_LEVELS.hover, order: 3, sequence: 1 };
    const later = { level: CLAIM_LEVELS.hover, order: 3, sequence: 2 };
    expect([later, earlier].sort(compareClaims)).toEqual([earlier, later]);
    expect(compareClaims(later, earlier)).toBeGreaterThan(0);
  });
});

describe('the aim of a hand-back', () => {
  it.each([
    ['a covered state', [{ level: CLAIM_LEVELS.hover, runs: false }], 'state'],
    ['a kept frame only', [{ level: CLAIM_LEVELS.kept, runs: false }], 'kept'],
    ['a driver', [{ level: CLAIM_LEVELS.driver, runs: true }], 'running'],
    [
      'a driver above a kept frame',
      [
        { level: CLAIM_LEVELS.kept, runs: false },
        { level: CLAIM_LEVELS.driver, runs: true },
      ],
      'running',
    ],
    [
      'a state above a kept frame',
      [
        { level: CLAIM_LEVELS.kept, runs: false },
        { level: CLAIM_LEVELS.press, runs: false },
      ],
      'state',
    ],
    ['nothing under', [], 'rest'],
  ] as const)('over %s', (_name, under, aim) => {
    expect(handBackAim(under)).toBe(aim);
    expect(handBackAim([...under].reverse())).toBe(aim);
  });

  it('at one level, what runs is the aim, in either order', () => {
    const under = [
      { level: CLAIM_LEVELS.press, runs: false },
      { level: CLAIM_LEVELS.press, runs: true },
    ];
    expect(handBackAim(under)).toBe('running');
    expect(handBackAim([...under].reverse())).toBe('running');
  });
});

/** An animation of an axis, as the registry reads it: the offsets of its keyframes and its timing. A stand-in for the browser's one. */
function axisAnimation(
  timing: EffectTiming,
  offsets: readonly number[] = [0, 1],
): Animation {
  return {
    effect: {
      getKeyframes: () => offsets.map((computedOffset) => ({ computedOffset })),
      getTiming: () => timing,
    },
  } as unknown as Animation;
}

/** The registry of a split translate, whose two axes each show the transition given, owned by one claim. */
function splitWith(x: Animation[], y: Animation[]): RegistryState {
  const owner = {
    level: CLAIM_LEVELS.hover,
    order: 0,
    sequence: 0,
    properties: new Map([['translate', new Set(['x', 'y'])]]),
  } as unknown as ClaimRecord;
  const showing = (animations: Animation[]): Visible => ({
    owner,
    start: true,
    transition: { animations } as unknown as PlayedAnimations,
    listed: undefined,
    cancel: () => undefined,
  });
  return {
    claims: [owner],
    visible: new Map([
      ['--udx-motion-axis-x', showing(x)],
      ['--udx-motion-axis-y', showing(y)],
    ]),
  } as unknown as RegistryState;
}

describe('mergeable: the axes of a split merge into one transition only when their animations match (spec §4.1)', () => {
  const timing: EffectTiming = {
    duration: 300,
    delay: 0,
    iterations: 1,
    direction: 'normal',
    easing: 'linear',
  };

  it('merges two transitions with the same offsets and timing', () => {
    expect(
      mergeable(
        splitWith([axisAnimation(timing)], [axisAnimation(timing)]),
        'translate',
      ),
    ).toBe(true);
  });

  it.each([
    ['duration', { ...timing, duration: 500 }],
    ['delay', { ...timing, delay: 100 }],
    ['iterations', { ...timing, iterations: 2 }],
    ['direction', { ...timing, direction: 'alternate' as const }],
    ['easing', { ...timing, easing: 'ease-in' }],
  ])('does not merge when the %s of the two axes differ', (_, other) => {
    expect(
      mergeable(
        splitWith([axisAnimation(timing)], [axisAnimation(other)]),
        'translate',
      ),
    ).toBe(false);
  });

  it('does not merge when the offsets of the keyframes differ, or the count of the animations', () => {
    expect(
      mergeable(
        splitWith(
          [axisAnimation(timing, [0, 1])],
          [axisAnimation(timing, [0, 0.5, 1])],
        ),
        'translate',
      ),
    ).toBe(false);
    expect(
      mergeable(
        splitWith(
          [axisAnimation(timing), axisAnimation(timing)],
          [axisAnimation(timing)],
        ),
        'translate',
      ),
    ).toBe(false);
  });
});
