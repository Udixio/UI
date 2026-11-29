import { describe, expect, it, vi } from 'vitest';
import {
  claimExternally,
  claimLegacy,
  externalClaimsOf,
  onExternalClaims,
  registerSettler,
  settleClaims,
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

  it('the engine entry exports the bridge, and the package index exports none of it', async () => {
    const engine = await import('./engine-entry.js');
    expect(engine.claimExternally).toBe(claimExternally);
    expect(engine.externalClaimsOf).toBe(externalClaimsOf);
    expect(engine.onExternalClaims).toBe(onExternalClaims);
    expect(engine.claimLegacy).toBe(claimLegacy);
    expect(engine.registerSettler).toBe(registerSettler);
    expect(engine.settleClaims).toBe(settleClaims);
    for (const name of [
      'claimExternally',
      'externalClaimsOf',
      'onExternalClaims',
      'CLAIM_LEVELS',
    ]) {
      expect(name in motion).toBe(false);
    }
  });

  it('settleClaims does nothing for an element with no registry, and calls the settle of its own element only', () => {
    const element = {} as Element;
    const other = {} as Element;
    expect(() => settleClaims(element, ['x'])).not.toThrow();
    const settle = vi.fn();
    const unregister = registerSettler(element, settle);
    settleClaims(element, ['x', 'y']);
    settleClaims(other, ['x']);
    expect(settle).toHaveBeenCalledTimes(1);
    expect(settle).toHaveBeenCalledWith(['x', 'y']);
    unregister();
    settleClaims(element, ['x']);
    expect(settle).toHaveBeenCalledTimes(1);
  });
});
