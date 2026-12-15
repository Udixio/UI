import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MotionElement } from './contract.js';
import type { Channel, StyleKeyframe } from './keyframes.js';
import { motionScaleIn, timeScaleIn } from './motion-style.js';
import { springEasing } from './spring-easing.js';
import {
  groupsOnePerProperty,
  planTiming,
  resolveWaapiTiming,
  type TimingGroup,
} from './timing-plan.js';
import type { CurveTiming, Timing } from './tokens.js';
import { waapiTarget } from './test-utils/waapi-target.js';

const rise: StyleKeyframe[] = [
  { opacity: 0, y: 24 },
  { opacity: 1, y: 0 },
];

describe('planTiming', () => {
  it('gives an event the default spring of each property, spatial first', () => {
    const plan = planTiming(rise, { contract: 'event', scale: 1 });
    expect(plan.groups).toEqual([
      { channels: new Set(['y']), timing: 'spring.default.spatial' },
      { channels: new Set(['opacity']), timing: 'spring.default.effects' },
    ]);
  });

  it('gives a state the fast springs', () => {
    const plan = planTiming(rise, { contract: 'state', scale: 1 });
    expect(plan.groups).toEqual([
      { channels: new Set(['y']), timing: 'spring.fast.spatial' },
      { channels: new Set(['opacity']), timing: 'spring.fast.effects' },
    ]);
  });

  it('gives every property of an exit the effects spring', () => {
    const plan = planTiming(rise, { contract: 'event', exit: true, scale: 1 });
    expect(plan.groups).toEqual([
      { channels: new Set(['opacity', 'y']), timing: 'spring.default.effects' },
    ]);
  });

  it('applies a timing of its own to every property', () => {
    const plan = planTiming(rise, {
      contract: 'event',
      timing: 'spring.default.spatial',
      scale: 1,
    });
    expect(plan.groups).toEqual([
      { channels: new Set(['opacity', 'y']), timing: 'spring.default.spatial' },
    ]);
  });

  it('counts an unknown property as an effect', () => {
    const plan = planTiming(
      [
        { '--glow': 0, y: 0 },
        { '--glow': 1, y: 8 },
      ],
      { contract: 'event', scale: 1 },
    );
    expect(plan.groups).toEqual([
      { channels: new Set(['y']), timing: 'spring.default.spatial' },
      { channels: new Set(['--glow']), timing: 'spring.default.effects' },
    ]);
  });

  it('multiplies the delay by the scale, and only the delay', () => {
    expect(
      planTiming(rise, { contract: 'event', delay: 100, scale: 0.5 }).delay,
    ).toBe(50);
    expect(
      planTiming(rise, { contract: 'event', delay: 100, scale: 2 }).delay,
    ).toBe(200);
    expect(
      planTiming(rise, { contract: 'event', delay: 100, scale: 10 }).delay,
    ).toBe(1000);
    expect(planTiming(rise, { contract: 'event', scale: 1 }).delay).toBe(0);
  });

  it('gives a driver one linear group, with no delay', () => {
    const plan = planTiming(rise, { contract: 'driver', delay: 100, scale: 2 });
    expect(plan.delay).toBe(0);
    expect(plan.groups).toEqual([
      {
        channels: new Set(['opacity', 'y']),
        timing: { duration: 'duration.extraLong4', easing: 'easing.linear' },
      },
    ]);
  });
  it('echoes the scale it was planned at', () => {
    expect(planTiming(rise, { contract: 'event', scale: 0.5 }).scale).toBe(0.5);
    expect(planTiming(rise, { contract: 'driver', scale: 2 }).scale).toBe(2);
  });

  it('has no group, on any path, for frames that write nothing', () => {
    const empty: StyleKeyframe[] = [{ opacity: null, y: null }];
    expect(planTiming(empty, { contract: 'event', scale: 1 }).groups).toEqual(
      [],
    );
    expect(planTiming(empty, { contract: 'state', scale: 1 }).groups).toEqual(
      [],
    );
    expect(
      planTiming(empty, {
        contract: 'event',
        timing: 'spring.default.spatial',
        scale: 1,
      }).groups,
    ).toEqual([]);
    expect(
      planTiming(empty, { contract: 'event', exit: true, scale: 1 }).groups,
    ).toEqual([]);
    expect(planTiming(empty, { contract: 'driver', scale: 1 }).groups).toEqual(
      [],
    );
  });

  it('a timingBy key overrides timing and the default', () => {
    const plan = planTiming(rise, {
      contract: 'event',
      timing: 'spring.fast.effects',
      timingBy: { y: 'spring.default.effects' },
      scale: 1,
    });
    expect(plan.groups).toEqual([
      { channels: new Set(['y']), timing: 'spring.default.effects' },
      { channels: new Set(['opacity']), timing: 'spring.fast.effects' },
    ]);
  });

  it('translate names x and y, and scaleX wins over scale', () => {
    const plan = planTiming(
      [
        { translate: 0, scale: 1 },
        { translate: 10, scale: 1.2 },
      ],
      {
        contract: 'event',
        timingBy: {
          translate: 'spring.default.spatial',
          scale: 'spring.fast.spatial',
          scaleX: 'spring.default.effects',
        },
        scale: 1,
      },
    );
    expect(plan.groups).toEqual([
      { channels: new Set(['x', 'y']), timing: 'spring.default.spatial' },
      { channels: new Set(['scaleX']), timing: 'spring.default.effects' },
      { channels: new Set(['scaleY']), timing: 'spring.fast.spatial' },
    ]);
  });

  it('equal timings are one group', () => {
    const plan = planTiming(rise, {
      contract: 'event',
      timingBy: {
        opacity: 'spring.default.effects',
        y: 'spring.default.effects',
      },
      scale: 1,
    });
    expect(plan.groups).toEqual([
      { channels: new Set(['y', 'opacity']), timing: 'spring.default.effects' },
    ]);
  });

  it('compares free springs by their content, whatever the order of their keys', () => {
    const plan = planTiming(rise, {
      contract: 'event',
      timingBy: {
        opacity: { stiffness: 300, dampingRatio: 1 },
        y: { dampingRatio: 1, stiffness: 300 },
      },
      scale: 1,
    });
    expect(plan.groups).toEqual([
      {
        channels: new Set(['y', 'opacity']),
        timing: { stiffness: 300, dampingRatio: 1 },
      },
    ]);
  });

  it('x and y with two timings are two groups', () => {
    const plan = planTiming(
      [
        { x: 0, y: 0 },
        { x: 10, y: 20 },
      ],
      {
        contract: 'event',
        timingBy: { x: 'spring.default.spatial', y: 'spring.fast.spatial' },
        scale: 1,
      },
    );
    expect(plan.groups).toEqual([
      { channels: new Set(['x']), timing: 'spring.default.spatial' },
      { channels: new Set(['y']), timing: 'spring.fast.spatial' },
    ]);
  });

  it('an exit without a timing keeps its timingBy and takes the exit spring for the rest', () => {
    const plan = planTiming(rise, {
      contract: 'event',
      exit: true,
      timingBy: { opacity: 'spring.fast.effects' },
      scale: 1,
    });
    expect(plan.groups).toEqual([
      { channels: new Set(['y']), timing: 'spring.default.effects' },
      { channels: new Set(['opacity']), timing: 'spring.fast.effects' },
    ]);
  });

  it('the scale multiplies the delay, and the plan carries the scale for the durations', () => {
    // A play multiplies each duration by the scale it carries: player.browser.spec.ts checks that.
    const curve = {
      duration: 'duration.medium2',
      easing: 'easing.standard',
    } as const;
    const plan = planTiming(rise, {
      contract: 'event',
      timing: curve,
      delay: 100,
      scale: 4,
    });
    expect(plan.delay).toBe(400);
    expect(plan.scale).toBe(4);
    expect(plan.groups).toEqual([
      { channels: new Set(['opacity', 'y']), timing: curve },
    ]);
  });
});

describe('timeScaleIn', () => {
  const style = (value: string) =>
    ({ getPropertyValue: () => value }) as unknown as CSSStyleDeclaration;

  it('reads the scale with no upper bound, a negative value as 0, and an absent one as 1', () => {
    expect(timeScaleIn(style('4'))).toBe(4);
    expect(timeScaleIn(style('10'))).toBe(10);
    expect(timeScaleIn(style('0.5'))).toBe(0.5);
    expect(timeScaleIn(style('-1'))).toBe(0);
    expect(timeScaleIn(style('0'))).toBe(0);
    expect(timeScaleIn(style(''))).toBe(1);
    expect(timeScaleIn(style('fast'))).toBe(1);
  });

  it('motionScaleIn reads the same time factor, with no upper bound either', () => {
    expect(motionScaleIn(style('4'))).toBe(4);
    expect(motionScaleIn(style('-1'))).toBe(0);
    expect(motionScaleIn(style('fast'))).toBe(1);
  });
});

describe('resolveWaapiTiming', () => {
  it('gives a free spring no WAAPI route on an element that cannot probe linear()', () => {
    expect(
      resolveWaapiTiming(
        {} as MotionElement,
        { stiffness: 800, dampingRatio: 0.6 },
        'expressive',
      ),
    ).toBeNull();
  });

  it('routes a free spring on the linear() that its probe accepts, at its settle duration', () => {
    const { target, made } = waapiTarget();
    const spring = { stiffness: 1234, dampingRatio: 0.6 };
    const expected = springEasing(spring);
    expect(resolveWaapiTiming(target, spring, 'expressive')).toEqual({
      duration: expected.duration * 1000,
      easing: expected.easing,
    });
    expect(made).toContain(expected.easing);
  });

  it('gives a free spring no route when its probe refuses linear(): there is no fallback curve', () => {
    const { target } = waapiTarget(() => true);
    expect(
      resolveWaapiTiming(
        target,
        { stiffness: 1235, dampingRatio: 0.6 },
        'expressive',
      ),
    ).toBeNull();
  });

  it('two free springs with the same params in another key order are one cached route', () => {
    const { target } = waapiTarget();
    const first = resolveWaapiTiming(
      target,
      { stiffness: 1300, dampingRatio: 0.6 },
      'expressive',
    );
    expect(first).not.toBeNull();
    expect(
      resolveWaapiTiming(
        target,
        { dampingRatio: 0.6, stiffness: 1300 },
        'expressive',
      ),
    ).toBe(first);
  });

  it('an invalid free spring does not poison the route of a valid one, whichever is resolved first', () => {
    const { target } = waapiTarget();
    const invalid = {
      stiffness: '777',
      dampingRatio: '0.6',
    } as unknown as Timing;
    const valid = { stiffness: 777, dampingRatio: 0.6 };
    const expected = springEasing(valid);
    expect(resolveWaapiTiming(target, invalid, 'expressive')).toBeNull();
    expect(resolveWaapiTiming(target, valid, 'expressive')).toEqual({
      duration: expected.duration * 1000,
      easing: expected.easing,
    });
    expect(resolveWaapiTiming(target, invalid, 'expressive')).toBeNull();
  });

  it('a valid free spring resolved first does not give an invalid one its route', () => {
    const { target } = waapiTarget();
    const invalid = {
      stiffness: '777',
      dampingRatio: '0.6',
    } as unknown as Timing;
    const valid = { stiffness: 777, dampingRatio: 0.6 };
    expect(resolveWaapiTiming(target, valid, 'expressive')).not.toBeNull();
    expect(resolveWaapiTiming(target, invalid, 'expressive')).toBeNull();
  });

  it('a free spring and a curve never share a key', () => {
    const { target } = waapiTarget();
    const curve: CurveTiming = {
      duration: 'duration.short1',
      easing: 'easing.linear',
    };
    const spring = { stiffness: 1300, dampingRatio: 0.6 };
    const expected = springEasing(spring);
    resolveWaapiTiming(target, curve, 'expressive');
    expect(resolveWaapiTiming(target, spring, 'expressive')).toEqual({
      duration: expected.duration * 1000,
      easing: expected.easing,
    });
  });

  it('bounds its routes: a timing resolved again after more distinct timings than the bound is probed again', () => {
    const { target, made } = waapiTarget();
    for (let stiffness = 2000; stiffness < 2200; stiffness++)
      resolveWaapiTiming(
        target,
        { stiffness, dampingRatio: 0.5 },
        'expressive',
      );
    const probes = made.length;
    resolveWaapiTiming(
      target,
      { stiffness: 2199, dampingRatio: 0.5 },
      'expressive',
    );
    expect(made.length).toBe(probes);
    resolveWaapiTiming(
      target,
      { stiffness: 2000, dampingRatio: 0.5 },
      'expressive',
    );
    expect(made.length).toBeGreaterThan(probes);
  });
});

describe('planTiming: the repeat of a play, and the two timings of one property', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('an event plays its iterations and alternate as its repeat, and runs once by default', () => {
    expect(planTiming(rise, { contract: 'event', scale: 1 }).repeat).toEqual({
      iterations: 1,
      alternate: false,
    });
    expect(
      planTiming(rise, {
        contract: 'event',
        iterations: 3,
        alternate: true,
        scale: 1,
      }).repeat,
    ).toEqual({ iterations: 3, alternate: true });
  });

  it('a state and a driver do not read iterations or alternate, and development reports it once per motion', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const repeating: StyleKeyframe[] = [{ opacity: 0 }, { opacity: 1 }];
    expect(
      planTiming(repeating, {
        contract: 'state',
        iterations: 3,
        alternate: true,
        scale: 1,
      }).repeat,
    ).toEqual({ iterations: 1, alternate: false });
    expect(
      planTiming(repeating, { contract: 'driver', iterations: 3, scale: 1 })
        .repeat,
    ).toEqual({ iterations: 1, alternate: false });
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('a state given no repeat reports nothing', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    planTiming([{ opacity: 0 }, { opacity: 1 }], {
      contract: 'state',
      iterations: 1,
      scale: 1,
    });
    expect(warn).not.toHaveBeenCalled();
  });

  it("two timings of one property are one property on the first group's timing, until its split (spec §4.1 (b))", () => {
    const groups: TimingGroup[] = [
      {
        channels: new Set<Channel>(['x']),
        timing: { duration: 100, easing: 'linear' },
      },
      {
        channels: new Set<Channel>(['y']),
        timing: 'spring.default.spatial',
      },
    ];
    expect(groupsOnePerProperty(groups)).toEqual([
      {
        channels: new Set<Channel>(['x', 'y']),
        timing: { duration: 100, easing: 'linear' },
      },
    ]);
  });

  it('groups of properties that have one timing each are kept as they are', () => {
    const groups: TimingGroup[] = [
      { channels: new Set<Channel>(['y']), timing: 'spring.default.spatial' },
      {
        channels: new Set<Channel>(['opacity']),
        timing: 'spring.default.effects',
      },
    ];
    expect(groupsOnePerProperty(groups)).toEqual(groups);
  });
});
