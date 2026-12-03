import { describe, expect, it, vi } from 'vitest';
import { deferredHandle, settledHandle } from './compose.js';
import type { MotionElement } from './contract.js';
import type { LegacyClaimer } from './legacy-claims.js';

// Each case loads a fresh copy of the module: the claims it keeps are its state.

/** A claimer that records each claim it takes, and counts the calls of the releases it returns. */
function recordingClaimer() {
  const taken: Array<{
    element: MotionElement;
    verb: string;
    properties: readonly string[];
    name?: string;
    animations?: unknown;
  }> = [];
  let releases = 0;
  const claimer: LegacyClaimer = (element, verb, properties, play) => {
    taken.push({
      element,
      verb,
      properties,
      name: play.name,
      animations: play.animations,
    });
    return () => {
      releases += 1;
    };
  };
  return { claimer, taken, releases: () => releases };
}

async function load() {
  vi.resetModules();
  return import('./legacy-claims.js');
}

describe('legacy claims', () => {
  it('a claim made before any adoption returns a release, and is listed in the registry at its call', async () => {
    const { claimLegacy } = await load();
    const claims = await import('./claims.js');
    const element = {} as MotionElement;
    const release = claimLegacy(element, 'appear', ['opacity']);
    expect(typeof release).toBe('function');
    expect(
      claims
        .claimsOf(element)
        .claims()
        .map(({ source }) => source),
    ).toEqual(['legacy:appear']);
    release();
    expect(claims.claimsOf(element).claims()).toEqual([]);
  });

  it('a claim made after an adoption is taken by it at its call, in the order they were made, with its verb, properties, name and animations', async () => {
    const { claimLegacy, adoptLegacyClaims } = await load();
    const { claimer, taken } = recordingClaimer();
    adoptLegacyClaims(claimer);
    const first = {} as MotionElement;
    const second = {} as MotionElement;
    const animations = () => [];
    claimLegacy(first, 'appear', ['opacity', 'translate'], { name: 'fade' });
    claimLegacy(second, 'loop', ['scale'], { name: 'breathe', animations });
    expect(
      taken.map(({ verb, properties, name }) => [verb, properties, name]),
    ).toEqual([
      ['appear', ['opacity', 'translate'], 'fade'],
      ['loop', ['scale'], 'breathe'],
    ]);
    expect(taken[0].element).toBe(first);
    expect(taken[1].element).toBe(second);
    expect(taken[1].animations).toBe(animations);
  });

  it('a claim released before any adoption leaves no claim in the registry, and the adoption takes nothing', async () => {
    const { claimLegacy, adoptLegacyClaims } = await load();
    const claims = await import('./claims.js');
    const { claimer, taken } = recordingClaimer();
    const element = {} as MotionElement;
    const release = claimLegacy(element, 'appear', ['opacity']);
    release();
    expect(claims.claimsOf(element).claims()).toEqual([]);
    adoptLegacyClaims(claimer);
    expect(taken).toEqual([]);
  });

  it('a claim whose handle finished before any adoption is ended in the registry, and the adoption takes nothing', async () => {
    const { claimLegacy, adoptLegacyClaims } = await load();
    const claims = await import('./claims.js');
    const { claimer, taken } = recordingClaimer();
    const element = {} as MotionElement;
    const handle = settledHandle();
    claimLegacy(element, 'appear', ['opacity'], { handle });
    await handle.finished;
    expect(claims.claimsOf(element).claims()).toEqual([]);
    adoptLegacyClaims(claimer);
    expect(taken).toEqual([]);
  });

  it('a claim made after the adoption is claimed at once', async () => {
    const { claimLegacy, adoptLegacyClaims } = await load();
    const { claimer, taken } = recordingClaimer();
    adoptLegacyClaims(claimer);
    claimLegacy({} as MotionElement, 'emphasize', ['scale'], { name: 'press' });
    expect(taken.map(({ verb, name }) => [verb, name])).toEqual([
      ['emphasize', 'press'],
    ]);
  });

  it('the release of an adopted claim calls the registry release once, also when it is called twice or the handle finishes after it', async () => {
    const { claimLegacy, adoptLegacyClaims } = await load();
    const { claimer, releases } = recordingClaimer();
    adoptLegacyClaims(claimer);
    const pending = deferredHandle();
    const release = claimLegacy({} as MotionElement, 'loop', ['scale'], {
      handle: pending.handle,
    });
    release();
    release();
    pending.handle.cancel();
    await pending.handle.finished;
    expect(releases()).toBe(1);
  });

  it('a claimer that throws reaches the caller of its claim, and the claims after it are still made', async () => {
    const { claimLegacy, adoptLegacyClaims } = await load();
    const { claimer, taken } = recordingClaimer();
    adoptLegacyClaims((element, verb, properties, play) => {
      if (play.name === 'broken') throw new Error('the take failed');
      return claimer(element, verb, properties, play);
    });
    claimLegacy({} as MotionElement, 'appear', ['opacity'], { name: 'first' });
    expect(() =>
      claimLegacy({} as MotionElement, 'loop', ['scale'], { name: 'broken' }),
    ).toThrow('the take failed');
    claimLegacy({} as MotionElement, 'emphasize', ['scale'], { name: 'last' });
    expect(taken.map(({ name }) => name)).toEqual(['first', 'last']);
  });

  it('a second adoption replaces nothing: the claims that follow keep the first claimer', async () => {
    const { claimLegacy, adoptLegacyClaims } = await load();
    const first = recordingClaimer();
    const second = recordingClaimer();
    adoptLegacyClaims(first.claimer);
    adoptLegacyClaims(second.claimer);
    claimLegacy({} as MotionElement, 'disappear', ['opacity']);
    expect(first.taken.map(({ verb }) => verb)).toEqual(['disappear']);
    expect(second.taken).toEqual([]);
  });
});
