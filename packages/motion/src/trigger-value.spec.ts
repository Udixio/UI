import { describe, expect, it } from 'vitest';
import { defineMotion } from './define-motion.js';
import { isMotionSource, keyOf, statesKeyOf } from './trigger-value.js';

describe('statesKeyOf: the comparison key of the app states of an attachment', () => {
  it('does not depend on the order of the names', () => {
    expect(statesKeyOf({ open: 'app-open', busy: 'app-busy' })).toBe(
      statesKeyOf({ busy: 'app-busy', open: 'app-open' }),
    );
  });

  it('leaves out a name whose motion is undefined', () => {
    expect(statesKeyOf({ open: 'app-open', busy: undefined })).toBe(
      statesKeyOf({ open: 'app-open' }),
    );
  });

  it('changes with the motion of a name', () => {
    expect(statesKeyOf({ open: 'app-open' })).not.toBe(
      statesKeyOf({ open: 'app-busy' }),
    );
  });
});

describe('keyOf: the comparison key of a layout value', () => {
  it('is the same for true and for options that only watch, since watch is live', () => {
    expect(keyOf('layout', { watch: 1 })).toBe(keyOf('layout', true));
    expect(keyOf('layout', { watch: 2 })).toBe(keyOf('layout', { watch: 1 }));
  });

  it('changes with the timing of the flight', () => {
    expect(keyOf('layout', { timing: 'spring.slow.spatial' })).not.toBe(
      keyOf('layout', true),
    );
    expect(keyOf('layout', { timing: 'spring.slow.spatial' })).not.toBe(
      keyOf('layout', { timing: 'spring.fast.spatial' }),
    );
  });

  it('changes with the interrupt of the flight', () => {
    expect(keyOf('layout', { interrupt: 'restart' })).not.toBe(
      keyOf('layout', { interrupt: 'carry' }),
    );
  });

  it('keeps the timing when only the watch beside it changes', () => {
    expect(keyOf('layout', { timing: 'spring.slow.spatial', watch: 1 })).toBe(
      keyOf('layout', { timing: 'spring.slow.spatial', watch: 2 }),
    );
  });
});

describe('keyOf: the comparison key of a loop value', () => {
  it('does not change when paused is given, since paused is live: a bare loop and a paused one share a key', () => {
    expect(keyOf('loop', { motion: 'spin' })).toBe(
      keyOf('loop', { motion: 'spin', paused: false }),
    );
  });

  it('does not change with paused alone, which is live', () => {
    expect(keyOf('loop', { motion: 'spin', paused: false })).toBe(
      keyOf('loop', { motion: 'spin', paused: true }),
    );
  });
});

describe('isMotionSource: a presence value is a motion, or its options', () => {
  const definition = defineMotion('trigger-value-rise', {
    keyframes: [{ opacity: 0 }, { opacity: 1 }],
  });

  it.each([
    { label: 'a motion name', value: 'rise', expected: true },
    { label: 'a definition', value: definition, expected: true },
    {
      label: 'a spec with keyframes',
      value: { keyframes: { opacity: 0 } },
      expected: true,
    },
    {
      label: 'a removed field of a spec',
      value: { verb: 'appear' },
      expected: true,
    },
    { label: 'a removed field, repeat', value: { repeat: 2 }, expected: true },
    {
      label: 'the options with an enter and an exit',
      value: { enter: 'rise', exit: 'fade' },
      expected: false,
    },
    {
      label: 'the options with an exit alone',
      value: { exit: 'none' },
      expected: false,
    },
    {
      label: 'the options with a flow',
      value: { flow: 'release' },
      expected: false,
    },
    { label: 'no options', value: {}, expected: false },
  ])('$label reads as a motion: $expected', ({ value, expected }) => {
    expect(isMotionSource(value)).toBe(expected);
  });
});
