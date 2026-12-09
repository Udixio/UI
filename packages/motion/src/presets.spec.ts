import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  checkSpec,
  defineMotion,
  resolveMotion,
  validateMotionSpec,
  type MotionName,
  type MotionRef,
  type MotionRegistry,
} from './define-motion.js';
import * as presets from './presets.js';

/** The ten presets of the model's §2.5, by name. */
const TEN = [
  'fade',
  'rise',
  'grow',
  'trace',
  'dip',
  'shake',
  'parallax',
  'spin',
  'breathe',
  'blink',
] as const;

/** The names of the presets, read from their types. */
type PresetName = {
  [K in keyof typeof presets]: (typeof presets)[K] extends MotionRef<infer N>
    ? N
    : never;
}[keyof typeof presets];

const LOOP_TIMING = {
  duration: 'duration.extraLong4',
  easing: 'easing.standard',
} as const;

describe('presets', () => {
  it('are the ten of the model, and no other', () => {
    expect(Object.keys(presets).sort()).toEqual([...TEN].sort());
  });

  it('defines fade as an entry that fades in', () => {
    expect(presets.fade.spec).toEqual({
      keyframes: [{ opacity: 0 }, { opacity: 1 }],
    });
    expect(resolveMotion('fade')).toBe(presets.fade);
  });

  it('defines rise as a fade that rises 24px', () => {
    expect(presets.rise.spec).toEqual({
      keyframes: [
        { opacity: 0, y: 24 },
        { opacity: 1, y: 0 },
      ],
    });
    expect(resolveMotion('rise')).toBe(presets.rise);
  });

  it('defines grow as a fade that grows from 80%', () => {
    expect(presets.grow.spec).toEqual({
      keyframes: [
        { opacity: 0, scale: 0.8 },
        { opacity: 1, scale: 1 },
      ],
    });
    expect(resolveMotion('grow')).toBe(presets.grow);
  });

  it('defines trace as a draw from 0 to 1', () => {
    expect(presets.trace.spec).toEqual({
      keyframes: [{ draw: 0 }, { draw: 1 }],
    });
    expect(resolveMotion('trace')).toBe(presets.trace);
  });

  it('defines dip as one frame: a press holds it at 96%', () => {
    // A single keyframe is stored as a list of one frame.
    expect(presets.dip.spec).toEqual({ keyframes: [{ scale: 0.96 }] });
    expect(resolveMotion('dip')).toBe(presets.dip);
  });

  it('defines shake as six x frames on a 400 ms linear curve, so its 6 px peaks are reached', () => {
    expect(presets.shake.spec).toEqual({
      keyframes: [{ x: 0 }, { x: -6 }, { x: 6 }, { x: -4 }, { x: 4 }, { x: 0 }],
      timing: { duration: 'duration.medium4', easing: 'easing.linear' },
    });
    expect(resolveMotion('shake')).toBe(presets.shake);
  });

  it('defines parallax as a drift from 48px below to 48px above, with no timing', () => {
    expect(presets.parallax.spec).toEqual({
      keyframes: [{ y: 48 }, { y: -48 }],
    });
    expect(resolveMotion('parallax')).toBe(presets.parallax);
  });

  it('defines spin as a turn of one linear second', () => {
    expect(presets.spin.spec).toEqual({
      keyframes: [{ rotate: 0 }, { rotate: 360 }],
      timing: { duration: 'duration.extraLong4', easing: 'easing.linear' },
    });
    expect(resolveMotion('spin')).toBe(presets.spin);
  });

  it('defines breathe as a swell to 104% and back, on the standard curve', () => {
    expect(presets.breathe.spec).toEqual({
      keyframes: [{ scale: 1 }, { scale: 1.04 }, { scale: 1 }],
      timing: LOOP_TIMING,
    });
    expect(resolveMotion('breathe')).toBe(presets.breathe);
  });

  it('defines blink as one dim flash, on the standard curve', () => {
    expect(presets.blink.spec).toEqual({
      keyframes: [{ opacity: 1 }, { opacity: 0.4 }, { opacity: 1 }],
      timing: LOOP_TIMING,
    });
    expect(resolveMotion('blink')).toBe(presets.blink);
  });

  it('holds no verb, no stagger, no range and no pause in any preset', () => {
    const forbidden = ['verb', 'stagger', 'range', 'pause', 'reason'];
    for (const name of TEN) {
      const spec = presets[name].spec as Record<string, unknown>;
      for (const key of forbidden) {
        expect(spec, `${name} holds ${key}`).not.toHaveProperty(key);
      }
    }
  });
});

describe('motion names', () => {
  it('lists every preset in the registry of motion names, and only the presets, so that they autocomplete', () => {
    expectTypeOf<keyof MotionRegistry>().toEqualTypeOf<PresetName>();
  });

  it('types a motion name as a registered name or as any string, so that untyped names keep working', () => {
    expectTypeOf<'fade'>().toMatchTypeOf<MotionName>();
    expectTypeOf<'not-registered-yet'>().toMatchTypeOf<MotionName>();
    expectTypeOf<MotionName>().toMatchTypeOf<string>();
  });
});

/** Every preset the entry exports, with the name it exports it under. */
const presetRefs = Object.entries(presets) as [string, MotionRef][];

describe('preset validity', () => {
  // The presets register without the validator (`registerPreset`): these tests are what keeps them valid.
  for (const [exported, ref] of presetRefs) {
    it(`passes the full validator: ${ref.name} (exported as ${exported})`, () => {
      expect(() => checkSpec(ref.spec, ref.name)).not.toThrow();
    });

    it(`is registered as defineMotion registers it: ${ref.name}`, () => {
      expect(Object.isFrozen(ref)).toBe(true);
      expect(validateMotionSpec(ref.spec)).toBe(ref.spec);
      expect(defineMotion(ref.name, ref.spec)).toBe(ref);
    });
  }

  it('refuses a second definition of a preset name with another spec, as a definition is refused', () => {
    expect(() => defineMotion('fade', { keyframes: [{ opacity: 0 }] })).toThrow(
      'Motion "fade" is already defined with a different spec',
    );
  });
});
