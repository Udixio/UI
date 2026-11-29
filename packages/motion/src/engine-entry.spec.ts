import { describe, expect, it } from 'vitest';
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

  it('is not part of the main entry: the values it holds are not exported by ./index.js', () => {
    for (const name of [
      'claimsOf',
      'planTiming',
      'playPlan',
      'dispatchMotionStart',
      'defineTrigger',
      'readMotion',
      'BUILT_IN_TRIGGERS',
    ]) {
      expect(name in main).toBe(false);
    }
    expect(typeof main.loadEngine).toBe('function');
    expect(typeof main.engineModule).toBe('function');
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
