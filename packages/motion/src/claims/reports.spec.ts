import { describe, expect, it } from 'vitest';
import { CLAIM_LEVELS } from '../built-in-triggers.js';
import type { ClaimSource } from './types.js';
import type { ClaimRecord } from './state.js';
import { isManualPlay } from './reports.js';

/** A claim with the source given: the predicate reads nothing else of it. */
function claimOf(source: Partial<ClaimSource>): ClaimRecord {
  return {
    source: { level: CLAIM_LEVELS.event, name: 'animateStyle', ...source },
  } as unknown as ClaimRecord;
}

describe('isManualPlay', () => {
  it('is the play of animateStyle, and not a legacy claim or an event of an attachment', () => {
    expect(isManualPlay(claimOf({ manual: true }))).toBe(true);
    expect(isManualPlay(claimOf({ manual: true, name: 'card' }))).toBe(true);
    expect(isManualPlay(claimOf({ name: 'legacy:emphasize' }))).toBe(false);
    expect(isManualPlay(claimOf({ name: 'legacy:reveal' }))).toBe(false);
    expect(isManualPlay(claimOf({ name: 'manual', owner: {} }))).toBe(false);
    expect(
      isManualPlay(claimOf({ level: CLAIM_LEVELS.hover, name: 'hover' })),
    ).toBe(false);
    expect(isManualPlay(undefined)).toBe(false);
  });
});
