import { describe, expect, it, vi } from 'vitest';
import { claimExternally, legacyClaimer } from './claim-bridge.js';
import {
  CLAIM_LEVELS,
  claimsOf,
  settleClaims,
  type ClaimSource,
} from './claims.js';
import type { MotionElement } from './contract.js';
import * as engine from './engine-entry.js';
import * as motion from './index.js';

const LOOP: ClaimSource = { level: CLAIM_LEVELS.driver, name: 'legacy:loop' };

describe('claims that something else animates', () => {
  it('lists a claim from its claim until its release, on its element only', () => {
    const element = {} as MotionElement;
    const other = {} as MotionElement;
    const release = claimExternally(element, LOOP, ['scale']);

    expect(
      claimsOf(element)
        .claims()
        .map((view) => [view.channel, view.level, view.source]),
    ).toEqual([
      ['scaleX', CLAIM_LEVELS.driver, 'legacy:loop'],
      ['scaleY', CLAIM_LEVELS.driver, 'legacy:loop'],
    ]);
    expect(claimsOf(other).claims()).toEqual([]);

    release();
    expect(claimsOf(element).claims()).toEqual([]);
  });

  it('a second release does nothing', () => {
    const element = {} as MotionElement;
    const release = claimExternally(element, LOOP, ['opacity']);
    release();
    expect(() => release()).not.toThrow();
    expect(claimsOf(element).claims()).toEqual([]);
  });

  it('a legacy verb claims at the level of its verb: presence for the presence verbs, the event for an emphasis and a reveal, the driver for a scrub and a loop', () => {
    const levelOf = (verb: Parameters<typeof legacyClaimer>[1]) => {
      const element = {} as MotionElement;
      legacyClaimer(element, verb, ['opacity'], {});
      return claimsOf(element).claims()[0]?.level;
    };
    expect(levelOf('appear')).toBe(CLAIM_LEVELS.presence);
    expect(levelOf('disappear')).toBe(CLAIM_LEVELS.presence);
    expect(levelOf('emphasize')).toBe(CLAIM_LEVELS.event);
    expect(levelOf('reveal')).toBe(CLAIM_LEVELS.event);
    expect(levelOf('scrub')).toBe(CLAIM_LEVELS.driver);
    expect(levelOf('loop')).toBe(CLAIM_LEVELS.driver);
  });

  it('a legacy claim is listed under its verb, and its release takes it away', () => {
    const element = {} as MotionElement;
    const release = legacyClaimer(element, 'emphasize', ['scale'], {
      name: 'press',
    });
    expect(claimsOf(element).claims()[0]?.source).toBe('legacy:emphasize');
    release();
    expect(claimsOf(element).claims()).toEqual([]);
  });

  it('settleClaims does nothing for an element with no registry', () => {
    expect(() => settleClaims({} as MotionElement, ['x'])).not.toThrow();
    expect(claimsOf({} as MotionElement).claims()).toEqual([]);
  });

  it('the engine entry exports the claims of an element and the legacy claimer, and no longer the map of external claims', async () => {
    expect(engine.claimExternally).toBe(claimExternally);
    expect(engine.legacyClaimer).toBe(legacyClaimer);
    expect(engine.settleClaims).toBe(settleClaims);
    for (const name of [
      'externalClaimsOf',
      'onExternalClaims',
      'registerSettler',
      'claimLegacy',
    ]) {
      expect(name in engine).toBe(false);
    }
    for (const name of [
      'claimExternally',
      'legacyClaimer',
      'settleClaims',
      'CLAIM_LEVELS',
    ]) {
      expect(name in motion).toBe(false);
    }
    expect(typeof motion.claimLegacy).toBe('function');
    expect(typeof motion.adoptLegacyClaims).toBe('function');
  });
});

describe('the legacy claims a play adopts', () => {
  it('ensureLegacyClaims adopts once: a second call lists nothing twice, and reports nothing', async () => {
    vi.resetModules();
    const legacy = await import('./legacy-claims.js');
    const bridge = await import('./claim-bridge.js');
    const registry = await import('./claims.js');
    const warn = vi.spyOn(console, 'warn');
    const element = {} as MotionElement;
    legacy.claimLegacy(element, 'appear', ['opacity']);

    bridge.ensureLegacyClaims();
    bridge.ensureLegacyClaims();

    expect(
      registry
        .claimsOf(element)
        .claims()
        .map((view) => [view.channel, view.level, view.source]),
    ).toEqual([['opacity', CLAIM_LEVELS.presence, 'legacy:appear']]);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('the engine entry and a direct call give the same list', async () => {
    const listAdoptedBy = async (adopt: () => Promise<unknown>) => {
      vi.resetModules();
      const legacy = await import('./legacy-claims.js');
      const registry = await import('./claims.js');
      const element = {} as MotionElement;
      legacy.claimLegacy(element, 'loop', ['opacity']);
      legacy.claimLegacy(element, 'emphasize', ['scale'], { name: 'press' });
      await adopt();
      return registry
        .claimsOf(element)
        .claims()
        .map((view) => [view.channel, view.level, view.source]);
    };

    const viaEngine = await listAdoptedBy(() => import('./engine-entry.js'));
    const direct = await listAdoptedBy(async () =>
      (await import('./claim-bridge.js')).ensureLegacyClaims(),
    );

    expect(viaEngine).toHaveLength(3);
    expect(direct).toEqual(viaEngine);
  });
});
