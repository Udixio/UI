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
  it('a claim made before the engine returns a release, and no claimer is called for it', async () => {
    const { claimLegacy } = await load();
    const { taken } = recordingClaimer();
    const release = claimLegacy({} as MotionElement, 'appear', ['opacity']);
    expect(typeof release).toBe('function');
    expect(taken).toEqual([]);
  });

  it('adoption claims every live claim once, in the order they were made, with its verb, properties, name and animations', async () => {
    const { claimLegacy, adoptLegacyClaims } = await load();
    const { claimer, taken } = recordingClaimer();
    const first = {} as MotionElement;
    const second = {} as MotionElement;
    const animations = () => [];
    claimLegacy(first, 'appear', ['opacity', 'translate'], { name: 'fade' });
    claimLegacy(second, 'loop', ['scale'], { name: 'breathe', animations });
    adoptLegacyClaims(claimer);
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

  it('a claim released before the adoption is not claimed', async () => {
    const { claimLegacy, adoptLegacyClaims } = await load();
    const { claimer, taken } = recordingClaimer();
    const release = claimLegacy({} as MotionElement, 'appear', ['opacity']);
    release();
    adoptLegacyClaims(claimer);
    expect(taken).toEqual([]);
  });

  it('a claim whose handle finished before the adoption is not claimed', async () => {
    const { claimLegacy, adoptLegacyClaims } = await load();
    const { claimer, taken } = recordingClaimer();
    const handle = settledHandle();
    claimLegacy({} as MotionElement, 'appear', ['opacity'], { handle });
    await handle.finished;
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

  it('a take that throws is reported in development, and the others are still taken', async () => {
    const { claimLegacy, adoptLegacyClaims } = await load();
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const { claimer, taken } = recordingClaimer();
    claimLegacy({} as MotionElement, 'appear', ['opacity'], { name: 'first' });
    claimLegacy({} as MotionElement, 'loop', ['scale'], { name: 'broken' });
    claimLegacy({} as MotionElement, 'emphasize', ['scale'], { name: 'last' });
    const failing: LegacyClaimer = (element, verb, properties, play) => {
      if (play.name === 'broken') throw new Error('the take failed');
      return claimer(element, verb, properties, play);
    };
    expect(() => adoptLegacyClaims(failing)).not.toThrow();
    expect(taken.map(({ name }) => name)).toEqual(['first', 'last']);
    expect(error).toHaveBeenCalledTimes(1);
    expect(String(error.mock.calls[0][0])).toContain('legacy claim');
    error.mockRestore();
  });

  it('a claim made while the takes run is taken by the same adoption, and a claim after it at once', async () => {
    const { claimLegacy, adoptLegacyClaims } = await load();
    const { claimer, taken } = recordingClaimer();
    claimLegacy({} as MotionElement, 'appear', ['opacity'], { name: 'outer' });
    let nested = false;
    const reentrant: LegacyClaimer = (element, verb, properties, play) => {
      if (!nested) {
        nested = true;
        claimLegacy({} as MotionElement, 'disappear', ['opacity'], {
          name: 'inner',
        });
      }
      return claimer(element, verb, properties, play);
    };
    adoptLegacyClaims(reentrant);
    expect(taken.map(({ name }) => name)).toEqual(['outer', 'inner']);
    claimLegacy({} as MotionElement, 'emphasize', ['scale'], { name: 'late' });
    expect(taken.map(({ name }) => name)).toEqual(['outer', 'inner', 'late']);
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

  it('claimLegacy never starts the load of the engine', async () => {
    const { claimLegacy } = await load();
    const { engineModule } = await import('./feature-loader.js');
    claimLegacy({} as MotionElement, 'appear', ['opacity'], {
      handle: deferredHandle().handle,
    });
    await vi.dynamicImportSettled();
    expect(engineModule()).toBeUndefined();
  });
});
