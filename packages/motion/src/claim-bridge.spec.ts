import { describe, expect, it } from 'vitest';
import { claimExternally, claimLegacy } from './claim-bridge.js';
import {
  CLAIM_LEVELS,
  claimsOf,
  settleClaims,
  type ClaimSource,
} from './claims.js';
import { settledHandle } from './compose.js';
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
    const levelOf = (verb: Parameters<typeof claimLegacy>[1]) => {
      const element = {} as MotionElement;
      claimLegacy(element, verb, ['opacity']);
      return claimsOf(element).claims()[0]?.level;
    };
    expect(levelOf('appear')).toBe(CLAIM_LEVELS.presence);
    expect(levelOf('disappear')).toBe(CLAIM_LEVELS.presence);
    expect(levelOf('emphasize')).toBe(CLAIM_LEVELS.event);
    expect(levelOf('reveal')).toBe(CLAIM_LEVELS.event);
    expect(levelOf('scrub')).toBe(CLAIM_LEVELS.driver);
    expect(levelOf('loop')).toBe(CLAIM_LEVELS.driver);
  });

  it('a legacy play that ends leaves nothing in the registry: its claim ends and no kept frame remains', async () => {
    const element = {} as MotionElement;
    const handle = settledHandle();
    claimLegacy(element, 'appear', ['opacity', 'translate'], { handle });
    await handle.finished;
    expect(claimsOf(element).claims()).toEqual([]);
  });

  it('settleClaims does nothing for an element with no registry', () => {
    expect(() => settleClaims({} as MotionElement, ['x'])).not.toThrow();
    expect(claimsOf({} as MotionElement).claims()).toEqual([]);
  });

  it('the engine entry exports the claims of an element, and no longer the map of external claims', async () => {
    expect(engine.claimExternally).toBe(claimExternally);
    expect(engine.claimLegacy).toBe(claimLegacy);
    expect(engine.settleClaims).toBe(settleClaims);
    for (const name of [
      'externalClaimsOf',
      'onExternalClaims',
      'registerSettler',
    ]) {
      expect(name in engine).toBe(false);
    }
    for (const name of [
      'claimExternally',
      'claimLegacy',
      'settleClaims',
      'CLAIM_LEVELS',
    ]) {
      expect(name in motion).toBe(false);
    }
  });
});
