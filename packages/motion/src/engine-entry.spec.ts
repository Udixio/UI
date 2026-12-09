import { describe, expect, it, vi } from 'vitest';
import type { MotionElement } from './contract.js';
import {
  CLAIM_LEVELS,
  claimsOf,
  compareClaims,
  handBackAim,
} from './claims.js';
import { registerBuiltInTrigger } from './attachment-waiting.js';
import { readMotion } from './read-motion.js';
import { defineTrigger } from './trigger.js';
import * as main from './index.js';
import * as engineEntry from './engine-entry.js';

describe('the engine entry', () => {
  it('exports the values of the engine modules, the same objects as the modules export', async () => {
    const engine = await import('./engine-entry.js');
    expect(engine.CLAIM_LEVELS).toBe(CLAIM_LEVELS);
    expect(engine.claimsOf).toBe(claimsOf);
    expect(engine.compareClaims).toBe(compareClaims);
    expect(engine.handBackAim).toBe(handBackAim);
    expect(engine.defineTrigger).toBe(defineTrigger);
    expect(engine.readMotion).toBe(readMotion);
  });

  it('a legacy play that starts before the engine entry is evaluated is listed in the registry at once, and the entry adds nothing to it', async () => {
    vi.resetModules();
    const legacy = await import('./legacy-claims.js');
    const claims = await import('./claims.js');
    const element = {} as MotionElement;
    legacy.claimLegacy(element, 'appear', ['opacity'], { name: 'fade' });
    const listed = () =>
      claims
        .claimsOf(element)
        .claims()
        .map(({ source, level }) => [source, level]);
    expect(listed()).toEqual([['legacy:appear', CLAIM_LEVELS.presence]]);
    await import('./engine-entry.js');
    expect(listed()).toEqual([['legacy:appear', CLAIM_LEVELS.presence]]);
  });

  it('the main entry exports defineTrigger, resolveTrigger, onTriggerDefined, the trigger tables and readMotion', () => {
    expect(main.defineTrigger).toBe(defineTrigger);
    expect(typeof main.resolveTrigger).toBe('function');
    expect(typeof main.onTriggerDefined).toBe('function');
    expect(main.BUILT_IN_FACTS).toBeDefined();
    expect(main.DEFINED_TRIGGER_FACTS).toBeDefined();
    expect(main.RESERVED_TRIGGER_WORDS).toBeDefined();
    expect(main.RESERVED_TRIGGER_PREFIXES).toBeDefined();
    expect(main.readMotion).toBe(readMotion);
  });

  it('the engine entry re-exports the same objects as the main entry', () => {
    expect(engineEntry.defineTrigger).toBe(main.defineTrigger);
    expect(engineEntry.resolveTrigger).toBe(main.resolveTrigger);
    expect(engineEntry.onTriggerDefined).toBe(main.onTriggerDefined);
    expect(engineEntry.BUILT_IN_FACTS).toBe(main.BUILT_IN_FACTS);
    expect(engineEntry.DEFINED_TRIGGER_FACTS).toBe(main.DEFINED_TRIGGER_FACTS);
    expect(engineEntry.RESERVED_TRIGGER_WORDS).toBe(
      main.RESERVED_TRIGGER_WORDS,
    );
    expect(engineEntry.RESERVED_TRIGGER_PREFIXES).toBe(
      main.RESERVED_TRIGGER_PREFIXES,
    );
    expect(engineEntry.readMotion).toBe(main.readMotion);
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

describe("the engine's lists", () => {
  it("no entry exports the engine's lists", () => {
    for (const entry of [main, engineEntry]) {
      expect('onMotionDefinedFirst' in entry).toBe(false);
      expect('onTriggerDefinedFirst' in entry).toBe(false);
    }
  });
});
