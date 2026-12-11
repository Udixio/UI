import { defineMotion } from '@udixio/motion';
import { describe, expect, it } from 'vitest';
import { createLinearIndeterminateController } from '../../dom';

describe('the progress code of @udixio/core', () => {
  it('registers no preset, so an application may define a motion under a preset name', () => {
    // The indeterminate indicators read the `blink` spec without registering it: the names of the presets stay free for the page.
    expect(createLinearIndeterminateController).toBeTypeOf('function');
    expect(() =>
      defineMotion('blink', { keyframes: [{ opacity: 0.5 }, { opacity: 1 }] }),
    ).not.toThrow();
    expect(() =>
      defineMotion('fade', { keyframes: [{ opacity: 0.5 }, { opacity: 1 }] }),
    ).not.toThrow();
  });
});
