import { describe, expect, it, vi } from 'vitest';
import type { MotionElement } from './contract.js';
import {
  CLAIM_LEVELS,
  claimsOf,
  compareClaims,
  handBackAim,
} from './claims.js';
import { registerBuiltInTrigger } from './attachment.js';
import { engineModule, loadEngine } from './feature-loader.js';
import { readMotion } from './read-motion.js';
import { defineTrigger } from './trigger.js';
import * as main from './index.js';

describe('the engine entry', () => {
  it('is not loaded until it is asked for, then hands its API to the main entry', async () => {
    expect(engineModule()).toBeUndefined();
    await loadEngine();
    expect(engineModule()?.claimsOf).toBe(claimsOf);
  });

  it('exports the values of the engine modules, the same objects as the modules export', async () => {
    const engine = await import('./engine-entry.js');
    expect(engine.CLAIM_LEVELS).toBe(CLAIM_LEVELS);
    expect(engine.claimsOf).toBe(claimsOf);
    expect(engine.compareClaims).toBe(compareClaims);
    expect(engine.handBackAim).toBe(handBackAim);
    expect(engine.defineTrigger).toBe(defineTrigger);
    expect(engine.readMotion).toBe(readMotion);
  });

  it('adopts the legacy claims made before it evaluated: a play that started before the engine is listed once the engine is there', async () => {
    vi.resetModules();
    const legacy = await import('./legacy-claims.js');
    const claims = await import('./claims.js');
    const element = {} as MotionElement;
    legacy.claimLegacy(element, 'appear', ['opacity'], { name: 'fade' });
    expect(claims.claimsOf(element).claims()).toEqual([]);
    await import('./engine-entry.js');
    expect(
      claims
        .claimsOf(element)
        .claims()
        .map(({ source, level }) => [source, level]),
    ).toEqual([['legacy:appear', CLAIM_LEVELS.presence]]);
  });

  it('is not part of the main entry: the values it holds are not exported by ./index.js', () => {
    for (const name of [
      'claimsOf',
      'planTiming',
      'playPlan',
      'dispatchMotionStart',
      'defineTrigger',
      'readMotion',
      'BUILT_IN_FACTS',
    ]) {
      expect(name in main).toBe(false);
    }
    expect(typeof main.loadEngine).toBe('function');
    expect(typeof main.engineModule).toBe('function');
  });
});

describe('the split per axis in the engine entry', () => {
  it("exports its names, and not its functions: those are the axis-split entry's", async () => {
    const engine = await import('./engine-entry.js');
    expect(engine.AXIS_PROPERTIES.x.name).toBe('--udx-motion-axis-x');
    for (const name of [
      'axisKeyframes',
      'bridgeKeyframe',
      'registerAxisProperties',
      'splitNeeded',
    ])
      expect(name in engine).toBe(false);
  });
});

describe('registerBuiltInTrigger', () => {
  it('takes a name the model reserves for a built-in trigger, and refuses any other name', () => {
    const trigger = {
      contract: 'state' as const,
      watch: () => () => undefined,
    };
    expect(() => registerBuiltInTrigger('focus', trigger)).not.toThrow();
    expect(() => registerBuiltInTrigger('not-reserved', trigger)).toThrow(
      TypeError,
    );
  });
});
