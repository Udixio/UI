import { getDividerSemantics } from './divider.behavior.js';

describe('getDividerSemantics', () => {
  it('leaves the native separator, and names only a vertical orientation', () => {
    expect(getDividerSemantics({ orientation: 'horizontal' })).toEqual({});
    expect(getDividerSemantics({ orientation: 'vertical' })).toEqual({
      ariaOrientation: 'vertical',
    });
  });

  it('stays a separator among the commands of a menu', () => {
    expect(
      getDividerSemantics({
        orientation: 'horizontal',
        menuPurpose: 'actions',
      }),
    ).toEqual({});
  });

  it('is only drawn among the options of a selection menu', () => {
    expect(
      getDividerSemantics({
        orientation: 'vertical',
        menuPurpose: 'selection',
      }),
    ).toEqual({ role: 'presentation' });
  });
});
