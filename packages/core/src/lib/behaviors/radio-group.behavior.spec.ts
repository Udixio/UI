import { describe, expect, it } from 'vitest';
import { getRadioGroupChangeTransition } from './radio-group.behavior';

describe('getRadioGroupChangeTransition', () => {
  it('selects the activated option', () => {
    expect(
      getRadioGroupChangeTransition({
        disabled: false,
        selectedValue: null,
        value: 'pickup',
      }),
    ).toEqual({ blocked: false, nextValue: 'pickup' });
  });

  it('keeps the selected option selected when it is activated again', () => {
    expect(
      getRadioGroupChangeTransition({
        disabled: false,
        selectedValue: 'pickup',
        value: 'pickup',
      }),
    ).toEqual({ blocked: true });
  });

  it('blocks a disabled option', () => {
    expect(
      getRadioGroupChangeTransition({
        disabled: true,
        selectedValue: null,
        value: 'pickup',
      }),
    ).toEqual({ blocked: true });
  });
});
