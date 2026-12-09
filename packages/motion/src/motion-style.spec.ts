import { describe, expect, it } from 'vitest';
import { motionDisabled } from './motion-style.js';

/** An element whose window computes the given `--udx-motion` policy: a stand-in for the DOM, which the unit run does not have. */
function elementWithPolicy(
  policy: string,
): Parameters<typeof motionDisabled>[0] {
  const style = {
    getPropertyValue: (name: string) => (name === '--udx-motion' ? policy : ''),
  };
  const window = { getComputedStyle: () => style };
  return { ownerDocument: { defaultView: window } } as unknown as Parameters<
    typeof motionDisabled
  >[0];
}

describe('motionDisabled', () => {
  it('is exported by motion-style and reads the policy: --udx-motion none turns the motions off', () => {
    expect(motionDisabled(elementWithPolicy('none'))).toBe(true);
    expect(motionDisabled(elementWithPolicy(' none '))).toBe(true);
    expect(motionDisabled(elementWithPolicy(''))).toBe(false);
    expect(motionDisabled(elementWithPolicy('fade'))).toBe(false);
  });
});
