import { describe, expect, it } from 'vitest';
import { CLAIM_LEVELS, compareClaims, handBackAim } from './claims.js';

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
    'the top of a channel for levels %i and %i is the higher level, whatever the order',
    (a, b) => {
      const higher = { level: Math.max(a, b), order: 1 };
      // The later claim sits on the lower level: the level decides, not the order.
      const lower = { level: Math.min(a, b), order: 2 };
      expect([lower, higher].sort(compareClaims).at(-1)).toBe(higher);
    },
  );

  it('at the same level the later order wins', () => {
    const earlier = { level: CLAIM_LEVELS.hover, order: 1 };
    const later = { level: CLAIM_LEVELS.hover, order: 2 };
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
});
