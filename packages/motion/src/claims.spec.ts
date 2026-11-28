import { describe, expect, it } from 'vitest';
import {
  CLAIM_LEVELS,
  claimsOf,
  compareClaims,
  handBackAim,
} from './claims.js';
import type { TimingPlan } from './timing-plan.js';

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

describe('the verbs not implemented yet', () => {
  // The verbs throw before they read the element, so no element is needed.
  const registry = claimsOf({} as HTMLElement);
  const source = { level: CLAIM_LEVELS.event, name: 'event' };
  const plan: TimingPlan = { groups: [], delay: 0, scale: 1 };

  it('play names itself', () => {
    expect(() => registry.play(source, [{ x: 1 }], plan, 'release')).toThrow(
      'claims.play is not implemented yet',
    );
  });

  it('drive names itself', () => {
    expect(() => registry.drive(source, [{ x: 1 }], null)).toThrow(
      'claims.drive is not implemented yet',
    );
  });

  it('external names itself', () => {
    expect(() => registry.external(source, ['x'])).toThrow(
      'claims.external is not implemented yet',
    );
  });

  it('settle names itself', () => {
    expect(() => registry.settle(['x'])).toThrow(
      'claims.settle is not implemented yet',
    );
  });
});
