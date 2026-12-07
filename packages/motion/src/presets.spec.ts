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
import {
  blink,
  breathe,
  cascade,
  parallax,
  reflow,
  rise,
  rotate,
  shake,
  spin,
  trace,
} from './presets.js';
import * as presets from './presets.js';

/** The names of the presets, read from their types. */
type PresetName = {
  [K in keyof typeof presets]: (typeof presets)[K] extends MotionRef<infer N>
    ? N
    : never;
}[keyof typeof presets];

describe('presets', () => {
  it('defines reflow as a layout motion without keyframes', () => {
    expect(reflow.spec.verb).toBe('layout');
    expect(resolveMotion('reflow')).toBe(reflow);
  });

  it('defines cascade as a staggered entry that rises and fades', () => {
    expect(cascade.spec).toEqual({
      verb: 'appear',
      keyframes: [
        { opacity: 0, y: 24 },
        { opacity: 1, y: 0 },
      ],
      stagger: 'normal',
    });
    expect(resolveMotion('cascade')).toBe(cascade);
  });

  it('defines fade, slide, scale and press when the entry is imported', () => {
    expect(resolveMotion('fade')?.spec).toEqual({
      verb: 'appear',
      keyframes: [{ opacity: 0 }, { opacity: 1 }],
    });
    expect(resolveMotion('slide')?.spec).toEqual({
      verb: 'appear',
      keyframes: [
        { opacity: 0, y: 24 },
        { opacity: 1, y: 0 },
      ],
    });
    expect(resolveMotion('scale')?.spec).toEqual({
      verb: 'appear',
      keyframes: [
        { opacity: 0, scale: 0.8 },
        { opacity: 1, scale: 1 },
      ],
    });
    expect(resolveMotion('press')?.spec).toEqual({
      verb: 'emphasize',
      keyframes: [{ scale: 1 }, { scale: 0.96 }, { scale: 1 }],
    });
  });

  it('defines rise, parallax, rotate, breathe, blink and shake, each with its verb', () => {
    const verbs = {
      rise: 'reveal',
      parallax: 'scrub',
      rotate: 'loop',
      breathe: 'loop',
      blink: 'loop',
      shake: 'emphasize',
    };
    for (const ref of [rise, parallax, rotate, breathe, blink, shake]) {
      expect(ref.spec.verb).toBe(verbs[ref.name as keyof typeof verbs]);
      expect(resolveMotion(ref.name)).toBe(ref);
    }
  });

  it('defines spin as a verbless turn of one linear second, beside rotate', () => {
    expect(spin.spec).toEqual({
      keyframes: [{ rotate: 0 }, { rotate: 360 }],
      timing: { duration: 'duration.extraLong4', easing: 'easing.linear' },
    });
    expect('verb' in spin.spec).toBe(false);
    expect(resolveMotion('spin')).toBe(spin);
  });

  it('defines trace as a verbless motion that draws from 0 to 1', () => {
    expect(trace.spec).toEqual({ keyframes: [{ draw: 0 }, { draw: 1 }] });
    expect(resolveMotion('trace')).toBe(trace);
  });

  it('shakes on a 400 ms linear curve, so its 6 px peaks are reached', () => {
    expect(shake.spec.timing).toEqual({
      duration: 'duration.medium4',
      easing: 'easing.linear',
    });
  });

  it('gives each loop preset no pause: the loop trigger holds it, not the definition', () => {
    for (const ref of [rotate, breathe, blink]) expect(ref.spec).not.toHaveProperty('pause');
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
    expect(() =>
      defineMotion('fade', { verb: 'appear', keyframes: [{ opacity: 0 }] }),
    ).toThrow('Motion "fade" is already defined with a different spec');
  });
});
