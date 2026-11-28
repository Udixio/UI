import { describe, expect, it, vi } from 'vitest';
import {
  claimExternally,
  externalClaimsOf,
  onExternalClaims,
} from './claim-bridge.js';
import { CLAIM_LEVELS, type ClaimSource } from './claims.js';
import * as motion from './index.js';

const LOOP: ClaimSource = { level: CLAIM_LEVELS.driver, name: 'legacy:loop' };

describe('the bridge of external claims', () => {
  it('lists a claim from its claim until its release, and keeps each element apart', () => {
    const element = {} as Element;
    const other = {} as Element;
    const release = claimExternally(element, LOOP, ['scale']);

    const [claim] = externalClaimsOf(element);
    expect(claim.source).toBe(LOOP);
    expect([...claim.properties]).toEqual(['scale']);
    expect(externalClaimsOf(other)).toEqual([]);

    release();
    expect(externalClaimsOf(element)).toEqual([]);
  });

  it('tells each listener of a claim and of its release, and a second release does nothing', () => {
    const element = {} as Element;
    const listener = vi.fn();
    onExternalClaims(element, listener);

    const release = claimExternally(element, LOOP, ['opacity']);
    expect(listener).toHaveBeenCalledTimes(1);
    release();
    release();
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('stops telling a listener that unsubscribed', () => {
    const element = {} as Element;
    const listener = vi.fn();
    const unsubscribe = onExternalClaims(element, listener);

    unsubscribe();
    claimExternally(element, LOOP, ['opacity']);
    expect(listener).not.toHaveBeenCalled();
  });

  it('keeps the animations a claim gives, for the registry to read', () => {
    const element = {} as Element;
    const animation = { id: 'loop' } as unknown as Animation;
    claimExternally(element, LOOP, ['scale'], () => [animation]);

    const [claim] = externalClaimsOf(element);
    expect(claim.animations?.()).toEqual([animation]);
  });

  it('the package index exports the bridge', () => {
    expect(motion.claimExternally).toBe(claimExternally);
    expect(motion.externalClaimsOf).toBe(externalClaimsOf);
    expect(motion.onExternalClaims).toBe(onExternalClaims);
  });
});
