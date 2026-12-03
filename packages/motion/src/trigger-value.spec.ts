import { describe, expect, it } from 'vitest';
import { statesKeyOf } from './trigger-value.js';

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
