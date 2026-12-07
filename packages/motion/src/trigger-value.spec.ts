import { describe, expect, it } from 'vitest';
import { keyOf, statesKeyOf } from './trigger-value.js';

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
