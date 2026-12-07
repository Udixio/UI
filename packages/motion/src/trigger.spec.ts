import { afterEach, describe, expect, it, vi } from 'vitest';
import { hasBuiltInDefinition } from './trigger-definitions.js';
import { BUILT_IN_TRIGGERS, bindsWith } from './built-in-triggers.js';
import { CLAIM_LEVELS } from './claims.js';
import {
  BUILT_IN_FACTS,
  DEFINED_TRIGGER_FACTS,
  RESERVED_TRIGGER_PREFIXES,
  RESERVED_TRIGGER_WORDS,
  defineTrigger,
  definedTriggers,
  onTriggerDefined,
  resolveTrigger,
} from './engine-entry.js';
import {
  onTriggerDefinedFirst,
  type Trigger,
  type TriggerFacts,
} from './trigger.js';

/** The registry of defined triggers, which `trigger.ts` keeps on `globalThis`. */
const REGISTRY = Symbol.for('udixio.motion.triggers.preview.1');

/** A state trigger that sets nothing: these tests check names and registration, not behaviour. */
const state = (): Trigger => ({ contract: 'state', watch: () => () => {} });

describe('defineTrigger', () => {
  it('returns its name', () => {
    expect(defineTrigger('named-state', state())).toBe('named-state');
  });

  it.each(['myState', '-a', 'a_b'])(
    'throws on a name that is not kebab-case: %s',
    (name) => {
      expect(() => defineTrigger(name, state())).toThrow(TypeError);
    },
  );

  it('throws on a name that is taken', () => {
    defineTrigger('taken-state', state());
    expect(() => defineTrigger('taken-state', state())).toThrow(TypeError);
  });

  it.each(RESERVED_TRIGGER_WORDS)('throws on the reserved word %s', (word) => {
    expect(() => defineTrigger(word, state())).toThrow(TypeError);
  });

  it.each(BUILT_IN_TRIGGERS)(
    'reserves the built-in trigger %s of the markup',
    (name) => {
      expect(RESERVED_TRIGGER_WORDS).toContain(name);
      expect(() => defineTrigger(name, state())).toThrow(TypeError);
    },
  );

  it('reserves paused, the word of data-motion-paused', () => {
    expect(RESERVED_TRIGGER_WORDS).toContain('paused');
    expect(() => defineTrigger('paused', state())).toThrow(TypeError);
  });

  it.each(RESERVED_TRIGGER_PREFIXES)(
    'throws on a name that starts with the reserved prefix %s',
    (prefix) => {
      expect(() => defineTrigger(`${prefix}x`, state())).toThrow(TypeError);
    },
  );

  it.each(['hover-x', 'state-open', 'duration-x', 'axis-x'])(
    'throws on the reserved name %s',
    (name) => {
      expect(() => defineTrigger(name, state())).toThrow(TypeError);
    },
  );

  it('accepts names that only begin like a reserved word', () => {
    expect(defineTrigger('stateful', state())).toBe('stateful');
    expect(defineTrigger('pressure', state())).toBe('pressure');
  });

  it('throws on a contract outside the three', () => {
    const gesture = {
      contract: 'gesture',
      watch: () => () => {},
    } as unknown as Trigger;
    expect(() => defineTrigger('gesture-state', gesture)).toThrow(TypeError);
  });

  it('keeps the trigger in the registry shared through globalThis', () => {
    const trigger = state();
    defineTrigger('shared-state', trigger);
    const registry = (
      globalThis as unknown as Record<symbol, Map<string, Trigger>>
    )[REGISTRY];
    expect(registry.get('shared-state')).toBe(trigger);
    expect(resolveTrigger('shared-state')).toBe(trigger);
  });

  it('reports the name to each listener until it unsubscribes', () => {
    const heard: string[] = [];
    const stop = onTriggerDefined((name) => heard.push(name));
    defineTrigger('listened-state', state());
    stop();
    defineTrigger('unheard-state', state());
    expect(heard).toEqual(['listened-state']);
  });

  it('resolves no built-in trigger', () => {
    expect(resolveTrigger('hover')).toBeUndefined();
  });
});

describe('the built-in triggers', () => {
  it('bindsWith: a loop binds with paused or essential, and a trigger that needs no option binds with any value', () => {
    expect(bindsWith('loop', { motion: 'spin', paused: false })).toBe(true);
    expect(
      bindsWith('loop', { motion: 'spin', essential: 'shows the recording' }),
    ).toBe(true);
    expect(bindsWith('loop', { motion: 'spin' })).toBe(false);
    expect(bindsWith('hover', {})).toBe(true);
  });

  it('BUILT_IN_FACTS has the facts of the spec table', () => {
    expect(BUILT_IN_FACTS).toEqual({
      presence: {
        key: 'presence',
        contract: 'event',
        level: 9,
        options: ['enter', 'exit', 'enterOnAttach', 'restoreFocus'],
        reduced: 'fade',
        module: 'core',
        kind: 'presence',
        holdsAbsent: true,
        enterAndExit: true,
        keepsBinding: true,
      },
      hover: {
        key: 'hover',
        contract: 'state',
        level: 5,
        options: ['hold'],
        reduced: 'end',
        module: 'states',
      },
      press: {
        key: 'press',
        contract: 'state',
        level: 7,
        options: ['hold'],
        reduced: 'end',
        module: 'states',
      },
      focus: {
        key: 'focus',
        contract: 'state',
        level: 6,
        options: ['within', 'hold'],
        reduced: 'end',
        module: 'states',
      },
      scroll: {
        key: 'scroll',
        contract: 'driver',
        level: 3,
        options: ['track', 'container', 'range', 'axis'],
        reduced: 'none',
        module: 'drivers',
        kind: 'view',
      },
      change: {
        key: 'change',
        contract: 'event',
        level: 8,
        options: ['watch', 'interrupt', 'atEnd'],
        live: ['watch'],
        reduced: 'none',
        module: 'core',
        kind: 'emphasis',
      },
      'in-view': {
        key: 'inView',
        contract: 'event',
        level: 8,
        options: [
          'once',
          'root',
          'margin',
          'amount',
          'axis',
          'playWhenVisible',
          'atEnd',
        ],
        reduced: 'end',
        module: 'core',
        kind: 'view',
      },
      pointer: {
        key: 'pointer',
        contract: 'driver',
        level: 3,
        options: ['area', 'axis'],
        reduced: 'none',
        module: 'drivers',
      },
      loop: {
        key: 'loop',
        contract: 'driver',
        level: 3,
        options: ['paused', 'essential'],
        live: ['paused'],
        requiresOneOf: ['paused', 'essential'],
        reduced: 'none',
        module: 'drivers',
        kind: 'loop',
      },
      layout: {
        key: 'layout',
        contract: 'event',
        apart: true,
        options: ['timing', 'watch', 'interrupt'],
        live: ['watch'],
        reduced: 'none',
        module: 'core',
        kind: 'layout',
      },
      manual: {
        contract: 'event',
        level: 8,
        options: ['atEnd'],
        reduced: 'end',
        module: 'core',
      },
    });
  });

  it('gives each built-in trigger its facts and its reserved name', () => {
    for (const name of BUILT_IN_TRIGGERS) {
      expect(BUILT_IN_FACTS).toHaveProperty(name);
      expect(RESERVED_TRIGGER_WORDS).toContain(name);
    }
  });

  it('names the same triggers in BUILT_IN_TRIGGERS and in BUILT_IN_FACTS, manual aside', () => {
    expect(
      Object.keys(BUILT_IN_FACTS)
        .filter((name) => name !== 'manual')
        .sort(),
    ).toEqual([...BUILT_IN_TRIGGERS].sort());
  });

  it('resolves every built-in trigger but manual to its binder, once its modules have evaluated', async () => {
    await import('./attach.js');
    await import('./attachment.js');
    await import('./state-entry.js');
    await import('./driver-entry.js');
    for (const name of Object.keys(BUILT_IN_FACTS).filter(
      (name) => name !== 'manual',
    ))
      expect(hasBuiltInDefinition(name), name).toBe(true);
  });

  it('keys each built-in trigger by the property of Triggers that holds it', () => {
    expect(BUILT_IN_TRIGGERS.map((name) => BUILT_IN_FACTS[name].key)).toEqual([
      'presence',
      'hover',
      'press',
      'scroll',
      'focus',
      'change',
      'inView',
      'pointer',
      'loop',
      'layout',
    ]);
  });

  it('lists the live options of its rows, each among the options of its row', () => {
    expect(BUILT_IN_FACTS.change.live).toEqual(['watch']);
    expect(BUILT_IN_FACTS.loop.live).toEqual(['paused']);
    expect(BUILT_IN_FACTS.layout.live).toEqual(['watch']);
    for (const facts of Object.values<TriggerFacts>(BUILT_IN_FACTS))
      for (const option of facts.live ?? [])
        expect(facts.options).toContain(option);
  });

  it('gives the states their levels: hover 5, focus 6, press 7', () => {
    expect([
      BUILT_IN_FACTS.hover.level,
      BUILT_IN_FACTS.focus.level,
      BUILT_IN_FACTS.press.level,
    ]).toEqual([5, 6, 7]);
  });

  it('takes the levels of the claims, built-in and defined alike', () => {
    expect(BUILT_IN_FACTS.presence.level).toBe(CLAIM_LEVELS.presence);
    expect(BUILT_IN_FACTS.hover.level).toBe(CLAIM_LEVELS.hover);
    expect(BUILT_IN_FACTS.press.level).toBe(CLAIM_LEVELS.press);
    expect(BUILT_IN_FACTS.scroll.level).toBe(CLAIM_LEVELS.driver);
    expect(BUILT_IN_FACTS.manual.level).toBe(CLAIM_LEVELS.event);
    expect(DEFINED_TRIGGER_FACTS).toEqual({
      event: { level: CLAIM_LEVELS.event, reduced: 'none' },
      state: { level: CLAIM_LEVELS.state, reduced: 'end' },
      driver: { level: CLAIM_LEVELS.driver, reduced: 'none' },
    });
  });
});

describe('the options of a trigger', () => {
  it('throws on an option that is not kebab-case', () => {
    expect(() =>
      defineTrigger('opt-case', {
        contract: 'state',
        options: ['Count'],
        watch: () => () => undefined,
      }),
    ).toThrow(TypeError);
  });

  it('throws on an option listed twice', () => {
    expect(() =>
      defineTrigger('opt-twice', {
        contract: 'state',
        options: ['count', 'count'],
        watch: () => () => undefined,
      }),
    ).toThrow(TypeError);
  });

  it('lists the defined names in the order they were defined', () => {
    defineTrigger('listed-a', state());
    defineTrigger('listed-b', state());
    expect(
      definedTriggers().filter((name) => name.startsWith('listed-')),
    ).toEqual(['listed-a', 'listed-b']);
  });
});

describe("the engine's list of defined triggers", () => {
  const stops: (() => void)[] = [];

  afterEach(() => {
    for (const stop of stops.splice(0)) stop();
  });

  const event = (): Trigger => ({ contract: 'event', watch: () => () => {} });

  it("a listener of the engine's list is told before the public listeners, whatever the order they subscribed in", () => {
    const order: string[] = [];
    stops.push(onTriggerDefined(() => order.push('public')));
    stops.push(onTriggerDefinedFirst(() => order.push('first')));
    defineTrigger('engine-order-trigger', event());
    expect(order).toEqual(['first', 'public']);
  });

  it('the function it returns unsubscribes', () => {
    const heard: string[] = [];
    const stop = onTriggerDefinedFirst((name) => heard.push(name));
    defineTrigger('engine-unsubscribe-a', event());
    stop();
    defineTrigger('engine-unsubscribe-b', event());
    expect(heard).toEqual(['engine-unsubscribe-a']);
  });

  it('a listener of onTriggerDefined that throws propagates out of defineTrigger', () => {
    stops.push(
      onTriggerDefined(() => {
        throw new Error('a listener of the page');
      }),
    );
    expect(() => defineTrigger('engine-throw-trigger', event())).toThrow(
      'a listener of the page',
    );
  });

  it("two copies of the trigger store share the engine's list", async () => {
    const first = await import('./trigger.js');
    vi.resetModules();
    const second = await import('./trigger.js');
    const order: string[] = [];
    stops.push(second.onTriggerDefinedFirst(() => order.push('first')));
    stops.push(first.onTriggerDefined(() => order.push('public')));
    first.defineTrigger('engine-copies-trigger', event());
    expect(order).toEqual(['first', 'public']);
  });
});
