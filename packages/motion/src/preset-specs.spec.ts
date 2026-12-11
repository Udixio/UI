import { describe, expect, it } from 'vitest';
import { defineMotion } from './index.js';
import { blinkSpec, fadeSpec } from './preset-specs.js';

describe('the preset specs', () => {
  it('import no preset: every preset name stays free for the page', () => {
    expect(fadeSpec.keyframes).toEqual([{ opacity: 0 }, { opacity: 1 }]);
    expect(blinkSpec.timing).toEqual({
      duration: 'duration.extraLong4',
      easing: 'easing.standard',
    });
    for (const name of ['fade', 'blink']) {
      expect(() =>
        defineMotion(name, { keyframes: [{ opacity: 0.5 }, { opacity: 1 }] }),
      ).not.toThrow();
    }
  });
});
