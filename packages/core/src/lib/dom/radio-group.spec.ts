// @vitest-environment jsdom

import { describe, expect, it } from 'vitest';
import { syncRadioGroup } from './radio-group.js';

describe('syncRadioGroup', () => {
  it('selects the option of the value, and leaves a group inside the group alone', () => {
    document.body.innerHTML = `
      <div role="radiogroup" id="outer">
        <input type="radio" name="outer" value="a" checked>
        <input type="radio" name="outer" value="b">
        <div role="radiogroup"><input type="radio" name="inner" value="a" checked></div>
      </div>`;
    const group = document.getElementById('outer') as HTMLElement;
    const checked = () =>
      Array.from(group.querySelectorAll('input'), (input) => input.checked);

    syncRadioGroup(group, 'b');
    expect(checked()).toEqual([false, true, true]);
    syncRadioGroup(group, null);
    expect(checked()).toEqual([false, false, true]);
  });
});
