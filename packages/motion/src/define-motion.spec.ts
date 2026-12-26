import { describe, expect, it, vi } from 'vitest';
import {
  checkSpec,
  defineMotion,
  defineShared,
  definedMotions,
  onMotionDefined,
  resolveMotion,
  validateMotionSpec,
  assertMotionName,
  assertName,
  type MotionSpec,
} from './define-motion.js';
import { registerBuiltInTrigger } from './attachment-waiting.js';
import * as mainEntry from './index.js';
import * as scopeEntry from './scope-entry.js';
import { readMotion } from './read-motion.js';
import { defineTrigger } from './trigger.js';
import { backwardsOf } from './keyframes.js';
import { motionManifest } from './manifest.js';
import { defineSequence } from './sequence.js';

// Fixtures of this spec, under the names of presets.
const dip = defineMotion('dip', { keyframes: { scale: 0.96 } });
const grow = defineMotion('grow', {
  keyframes: [
    { opacity: 0, scale: 0.8 },
    { opacity: 1, scale: 1 },
  ],
});
const press = defineMotion('press', {
  keyframes: [{ scale: 1 }, { scale: 0.96 }, { scale: 1 }],
});

const spec: MotionSpec = {
  keyframes: [{ opacity: 0 }, { opacity: 1 }],
};

describe('defineMotion', () => {
  it('returns a frozen reference that resolveMotion returns unchanged', () => {
    const ref = defineMotion('card-enter', spec);
    expect(ref.name).toBe('card-enter');
    expect(Object.isFrozen(ref)).toBe(true);
    expect(resolveMotion('card-enter')).toBe(ref);
  });

  it('names the motion it refuses, and registers nothing', () => {
    expect(() => defineMotion('named-refusal', { keyframes: [] })).toThrow(
      new TypeError(
        'Invalid motion spec "named-refusal": /spec/keyframes: empty',
      ),
    );
    expect(resolveMotion('named-refusal')).toBeUndefined();
  });

  it('rejects names that are not kebab-case or are reserved', () => {
    for (const name of ['enter', 'view-transition-x', 'CardEnter', '']) {
      expect(() => defineMotion(name, spec)).toThrow(TypeError);
    }
  });

  it('rejects the author-writable trigger option', () => {
    expect(() =>
      defineMotion('trigger-card', {
        keyframes: [{ opacity: 1 }],
        trigger: 'load',
      } as never),
    ).toThrow(/\/spec\/trigger: unknown_field/);
  });

  it('returns the same reference for an identical redefinition', () => {
    const first = defineMotion('same-card', spec);
    expect(
      defineMotion('same-card', {
        ...spec,
        keyframes: [{ opacity: 0 }, { opacity: 1 }],
      }),
    ).toBe(first);
  });

  it('throws an Error naming the motion when the spec differs', () => {
    defineMotion('different-card', spec);
    expect(() =>
      defineMotion('different-card', {
        keyframes: [{ opacity: 0.5 }],
      }),
    ).toThrow(/different-card/);
  });

  it('keeps the registry on globalThis under the shared symbol', () => {
    const ref = defineMotion('shared-card', spec);
    const registry = (
      globalThis as unknown as Record<symbol, Map<string, unknown>>
    )[Symbol.for('udixio.motion.definitions.preview.1')];
    expect(registry).toBeInstanceOf(Map);
    expect(registry?.get('shared-card')).toBe(ref);
  });

  it('notifies listeners for each new definition until unsubscribed', () => {
    const seen: string[] = [];
    const unsubscribe = onMotionDefined((ref) => seen.push(ref.name));
    defineMotion('listened-one', spec);
    unsubscribe();
    defineMotion('listened-two', spec);
    expect(seen).toEqual(['listened-one']);
  });

  it('calls the other listeners and keeps the definition when a listener throws', () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const called: string[] = [];
    const unsubscribeThrowing = onMotionDefined(() => {
      throw new Error('listener failure');
    });
    const unsubscribeSecond = onMotionDefined((ref) => called.push(ref.name));
    const ref = defineMotion('isolated-listener', spec);
    unsubscribeThrowing();
    unsubscribeSecond();
    expect(resolveMotion('isolated-listener')).toBe(ref);
    expect(called).toEqual(['isolated-listener']);
    expect(error).toHaveBeenCalledTimes(1);
    error.mockRestore();
  });

  it('lists the defined names in definition order', () => {
    defineMotion('ordered-first', spec);
    defineMotion('ordered-second', spec);
    const names = definedMotions();
    expect(names).toContain('ordered-first');
    expect(names.indexOf('ordered-second')).toBeGreaterThan(
      names.indexOf('ordered-first'),
    );
  });
});

describe('validateMotionSpec', () => {
  it('returns a frozen copy in manifest key order', () => {
    const copy = defineMotion('key-order-copy', {
      reduced: 'fade',
      keyframes: [{ y: 1, opacity: 0 }],
    }).spec;
    expect(JSON.stringify(copy)).toBe(
      '{"keyframes":[{"opacity":0,"y":1}],"reduced":"fade"}',
    );
    expect(Object.isFrozen(copy)).toBe(true);
  });

  it('accepts scaleX and scaleY frames', () => {
    expect(
      validateMotionSpec({
        keyframes: [{ scaleX: 0 }, { scaleX: 1, scaleY: 1 }],
      }),
    ).toEqual([]);
  });

  it('rejects a frame that mixes scale with scaleX or scaleY', () => {
    expect(
      validateMotionSpec({ keyframes: [{ scale: 1, scaleX: 2 }] }),
    ).toEqual(['/spec/keyframes/0: conflict']);
    expect(
      validateMotionSpec({ keyframes: [{ scale: 1, scaleY: 2 }] }),
    ).toEqual(['/spec/keyframes/0: conflict']);
  });

  it('refuses an invalid spec in production as in development, and returns the frozen canonical copy when valid', () => {
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      expect(() =>
        defineMotion('refused-spring', {
          keyframes: [{ opacity: 1 }],
          timing: { stiffness: 0, dampingRatio: 0.6 },
        }),
      ).toThrow('/spec/timing: invalid_value');
      expect(() => defineMotion('refused-empty', { keyframes: [] })).toThrow(
        '/spec/keyframes: empty',
      );
      const canonical = defineMotion('valid-in-production', {
        keyframes: [{ opacity: 1 }],
      }).spec;
      expect(Object.isFrozen(canonical)).toBe(true);
      expect(Object.isFrozen(canonical.keyframes)).toBe(true);
    } finally {
      if (previous === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = previous;
    }
  });

  it('keeps the message of a spec that names no motion', () => {
    expect(() => checkSpec({ keyframes: [] })).toThrow(
      new TypeError('Invalid motion spec: /spec/keyframes: empty'),
    );
  });

  it('defineMotion registers nothing when its spec is refused in production', () => {
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      const before = definedMotions();
      expect(() =>
        defineMotion('refused-in-production', { keyframes: [] }),
      ).toThrow('/spec/keyframes: empty');
      expect(definedMotions()).toEqual(before);
      expect(resolveMotion('refused-in-production')).toBeUndefined();
    } finally {
      if (previous === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = previous;
    }
  });

  it('returns the same canonical object for structurally equal specs written in another key order', () => {
    const first = defineMotion('identity-card', {
      keyframes: [
        { opacity: 0, y: 16 },
        { opacity: 1, y: 0 },
      ],
      reduced: 'fade',
    });
    const second = defineMotion('identity-card', {
      reduced: 'fade',
      keyframes: [
        { y: 16, opacity: 0 },
        { y: 0, opacity: 1 },
      ],
    });
    expect(second).toBe(first);
  });
});

describe('motion manifest with exit', () => {
  it('lists exit neither as deferred nor as a deferred domain', () => {
    expect(motionManifest.spec.deferred).not.toContain('exit');
    expect(motionManifest.deferredDomains).not.toHaveProperty('exit');
  });
});

describe('motion manifest without trigger', () => {
  it('lists trigger neither as deferred nor as a deferred domain', () => {
    expect(motionManifest.spec.deferred).not.toContain('trigger');
    expect(motionManifest.deferredDomains).not.toHaveProperty('trigger');
  });
});

describe('shared identity', () => {
  it('defineShared returns its name and refuses a name that is not kebab-case', () => {
    expect(defineShared('hero')).toBe('hero');
    expect(() => defineShared('Not Kebab')).toThrow(TypeError);
  });
});

describe('a motion without a verb', () => {
  it('is accepted and frozen, its keyframes kept as a list', () => {
    const ref = defineMotion('lift-verbless', { keyframes: { scale: 1.04 } });
    expect(ref.spec).toEqual({ keyframes: [{ scale: 1.04 }] });
    expect(Object.isFrozen(ref)).toBe(true);
    expect(Object.isFrozen(ref.spec)).toBe(true);
    expect(Object.isFrozen(ref.spec.keyframes)).toBe(true);
  });

  it('throws a TypeError in development on each invalid spec, at the path of its issue', () => {
    const invalid: [unknown, string][] = [
      [{}, '/spec/keyframes: required'],
      [{ keyframes: [] }, '/spec/keyframes: empty'],
      [{ keyframes: [{}] }, '/spec/keyframes/0: empty'],
      [
        { keyframes: { opacity: 0 }, stagger: 'normal' },
        '/spec/stagger: unknown_field',
      ],
      [{ keyframes: { opacity: 0 }, delay: -1 }, '/spec/delay: invalid_value'],
      [
        { keyframes: { opacity: 0 }, timing: 'spring.nope' },
        '/spec/timing: invalid_value',
      ],
      [
        { keyframes: { opacity: 0, offset: 1.5 } },
        '/spec/keyframes/offset: invalid_value',
      ],
      [
        { keyframes: { opacity: 0, offset: '0.5' } },
        '/spec/keyframes/offset: type',
      ],
    ];
    for (const [spec, issue] of invalid) {
      expect(() => defineMotion('verbless-invalid', spec as never)).toThrow(
        TypeError,
      );
      expect(() => defineMotion('verbless-invalid', spec as never)).toThrow(
        issue,
      );
    }
  });
});

describe('a motion without a verb: the complete spec', () => {
  const curve = {
    duration: 'duration.medium2',
    easing: 'easing.standard',
  } as const;
  const short = {
    duration: 'duration.short2',
    easing: 'easing.linear',
  } as const;

  it('accepts timingBy, iterations and alternate, and keeps them in the canonical copy', () => {
    expect(
      defineMotion('timing-by-canonical', {
        keyframes: [
          { x: 0, opacity: 0 },
          { x: 40, opacity: 1 },
        ],
        timingBy: { x: curve, opacity: short },
        iterations: 3,
        alternate: true,
      }).spec,
    ).toEqual({
      keyframes: [
        { x: 0, opacity: 0 },
        { x: 40, opacity: 1 },
      ],
      timingBy: { opacity: short, x: curve },
      iterations: 3,
      alternate: true,
    });
  });

  it('accepts a free spring as timing and as a timingBy entry', () => {
    expect(() =>
      checkSpec({
        keyframes: { x: 0, opacity: 0 },
        timing: { stiffness: 800, dampingRatio: 0.6 },
        timingBy: { opacity: { stiffness: 300, dampingRatio: 1 } },
      }),
    ).not.toThrow();
  });

  it('accepts a keyframe easing when the timing is a curve and every timingBy entry is a curve', () => {
    expect(() =>
      checkSpec({
        keyframes: [
          { x: 0, opacity: 0, easing: 'easing.standardAccelerate' },
          { x: 40, opacity: 1 },
        ],
        timing: curve,
        timingBy: { x: curve, opacity: short },
      }),
    ).not.toThrow();
  });

  it('scale and scaleX in timingBy both validate when a keyframe writes scaleX', () => {
    expect(() =>
      checkSpec({
        keyframes: { scaleX: 1.2 },
        timingBy: { scale: curve },
      }),
    ).not.toThrow();
    expect(() =>
      checkSpec({
        keyframes: { scaleX: 1.2 },
        timingBy: { scaleX: curve },
      }),
    ).not.toThrow();
  });

  it('refuses a timingBy key that no keyframe writes, at its own path', () => {
    expect(() =>
      checkSpec({ keyframes: { x: 0 }, timingBy: { opacity: curve } }),
    ).toThrow('/spec/timingBy/opacity: unknown-key');
  });

  it('refuses a keyframe easing when one timingBy entry is a spring, at the path of the easing', () => {
    expect(() =>
      checkSpec({
        keyframes: [
          { x: 0, opacity: 0, easing: 'easing.standard' },
          { x: 40, opacity: 1 },
        ],
        timing: curve,
        timingBy: { x: 'spring.default.spatial' },
      }),
    ).toThrow('/spec/keyframes/0/easing: spring-timing');
  });

  it('refuses a keyframe easing under a spring timing, and accepts one with no timing, which the trigger gives', () => {
    const keyframes = [
      { opacity: 0, easing: 'easing.standard' },
      { opacity: 1 },
    ];
    expect(() => checkSpec({ keyframes })).not.toThrow();
    expect(() =>
      checkSpec({ keyframes, timingBy: { opacity: curve } }),
    ).not.toThrow();
    expect(() =>
      checkSpec({ keyframes, timing: 'spring.default.effects' }),
    ).toThrow('/spec/keyframes/0/easing: spring-timing');
    expect(() =>
      checkSpec({
        keyframes,
        timingBy: { opacity: 'spring.default.effects' },
      }),
    ).toThrow('/spec/keyframes/0/easing: spring-timing');
  });

  it('refuses iterations that is not a whole number, with or without alternate, and accepts whole ones', () => {
    for (const iterations of [1.5, 2.5]) {
      expect(() =>
        checkSpec({ keyframes: { opacity: 0 }, iterations }),
      ).toThrow('/spec/iterations: invalid_value');
      expect(() =>
        checkSpec({
          keyframes: { opacity: 0 },
          iterations,
          alternate: true,
        }),
      ).toThrow('/spec/iterations: invalid_value');
    }
    for (const iterations of [1, 3]) {
      expect(() =>
        checkSpec({
          keyframes: { opacity: 0 },
          iterations,
          alternate: true,
        }),
      ).not.toThrow();
    }
  });

  it('refuses two timingBy keys that name the same channels, on each of them', () => {
    expect(() =>
      checkSpec({
        keyframes: { borderRadius: 4 },
        timingBy: { borderRadius: curve, 'border-radius': short },
      }),
    ).toThrow(
      '/spec/timingBy/borderRadius: duplicate-key; /spec/timingBy/border-radius: duplicate-key',
    );
    expect(() =>
      checkSpec({
        keyframes: { along: 1 },
        timingBy: { along: curve, offsetDistance: short },
      }),
    ).toThrow(
      '/spec/timingBy/along: duplicate-key; /spec/timingBy/offsetDistance: duplicate-key',
    );
  });

  it('reports both codes on a timingBy key that is unknown and duplicated', () => {
    const issues = validateMotionSpec({
      keyframes: { x: 0 },
      timingBy: { borderRadius: curve, 'border-radius': short },
    });
    expect(issues).toEqual(
      expect.arrayContaining([
        '/spec/timingBy/borderRadius: unknown-key',
        '/spec/timingBy/borderRadius: duplicate-key',
      ]),
    );
  });

  it('translate beside x, and scale beside scaleX, are not duplicates', () => {
    expect(() =>
      checkSpec({
        keyframes: { x: 0, y: 0 },
        timingBy: { translate: curve, x: short },
      }),
    ).not.toThrow();
    expect(() =>
      checkSpec({
        keyframes: { scaleX: 1.2, scaleY: 1 },
        timingBy: { scale: curve, scaleX: short },
      }),
    ).not.toThrow();
  });

  it('defineMotion refuses a spec with two such keys, so no canonical copy is made', () => {
    expect(() =>
      defineMotion('duplicate-timing-keys', {
        keyframes: { borderRadius: 4 },
        timingBy: { borderRadius: curve, 'border-radius': short },
      } as never),
    ).toThrow('/spec/timingBy/borderRadius: duplicate-key');
    expect(definedMotions()).not.toContain('duplicate-timing-keys');
  });

  it('refuses an offset lower than one before it, on its keyframe only', () => {
    expect(
      validateMotionSpec({
        keyframes: [
          { offset: 0, opacity: 0 },
          { offset: 0.6, opacity: 0.5 },
          { offset: 0.4, opacity: 0.8 },
          { offset: 1, opacity: 1 },
        ],
      }),
    ).toEqual(['/spec/keyframes/2/offset: invalid_value']);
  });

  it('accepts equal offsets, and compares only the keyframes that carry an offset', () => {
    expect(
      validateMotionSpec({
        keyframes: [
          { offset: 0, opacity: 0 },
          { offset: 0.5, opacity: 0.5 },
          { offset: 0.5, opacity: 0.6 },
          { offset: 1, opacity: 1 },
        ],
      }),
    ).toEqual([]);
    expect(
      validateMotionSpec({
        keyframes: [
          { offset: 0.6, opacity: 0 },
          { opacity: 0.5 },
          { offset: 0.4, opacity: 1 },
        ],
      }),
    ).toEqual(['/spec/keyframes/2/offset: invalid_value']);
  });

  it('defineMotion refuses a list whose offsets go down, and defines nothing', () => {
    expect(() =>
      defineMotion('offsets-go-down', {
        keyframes: [
          { offset: 0.6, opacity: 0 },
          { offset: 0.4, opacity: 1 },
        ],
      } as never),
    ).toThrow('/spec/keyframes/1/offset: invalid_value');
    expect(definedMotions()).not.toContain('offsets-go-down');
  });

  it('a list reversed for an exit keeps its offsets in order', () => {
    const entry = [
      { offset: 0, opacity: 0 },
      { offset: 0.7, opacity: 0.5 },
      { offset: 1, opacity: 1 },
    ];
    const offsets = backwardsOf(entry).map((frame) => frame.offset);
    expect(offsets).toEqual([0, 0.3, 1]);
    expect(validateMotionSpec({ keyframes: backwardsOf(entry) })).toEqual([]);
  });

  it('refuses a keyframe easing that names no easing token', () => {
    expect(() =>
      checkSpec({
        keyframes: [{ opacity: 0, easing: 'easing.nope' }, { opacity: 1 }],
        timing: curve,
      }),
    ).toThrow('/spec/keyframes/0/easing: invalid_value');
  });

  it('refuses iterations: Infinity needs a loop, a non-positive or non-finite number is invalid, and a string is a type error', () => {
    const base = { keyframes: { opacity: 0 } };
    expect(() => checkSpec({ ...base, iterations: Infinity })).toThrow(
      '/spec/iterations: needs-loop',
    );
    for (const iterations of [0, -1, NaN]) {
      expect(() => checkSpec({ ...base, iterations })).toThrow(
        '/spec/iterations: invalid_value',
      );
    }
    expect(() => checkSpec({ ...base, iterations: '3' })).toThrow(
      '/spec/iterations: type',
    );
  });

  it('refuses alternate that is not a boolean', () => {
    expect(() =>
      checkSpec({ keyframes: { opacity: 0 }, alternate: 'yes' }),
    ).toThrow('/spec/alternate: type');
  });

  it('refuses invalid spring params at /spec/timing and /spec/timingBy/<key>, and an unknown field of a free spring', () => {
    const keyframes = { x: 0, opacity: 0 };
    expect(() =>
      checkSpec({
        keyframes,
        timing: { stiffness: 0, dampingRatio: 0.6 },
      }),
    ).toThrow('/spec/timing: invalid_value');
    expect(() =>
      checkSpec({
        keyframes,
        timing: { stiffness: 800, dampingRatio: 1.5 },
      }),
    ).toThrow('/spec/timing: invalid_value');
    expect(() =>
      checkSpec({
        keyframes,
        timing: { stiffness: 800, dampingRatio: 0 },
      }),
    ).toThrow('/spec/timing: invalid_value');
    expect(() =>
      checkSpec({
        keyframes,
        timingBy: { x: { stiffness: NaN, dampingRatio: 0.6 } },
      }),
    ).toThrow('/spec/timingBy/x: invalid_value');
    expect(() =>
      checkSpec({
        keyframes,
        timing: { stiffness: 800, dampingRatio: 0.6, mass: 2 },
      }),
    ).toThrow('/spec/timing/mass: unknown_field');
  });

  it('refuses a free spring outside the bounds of the model, at /timing and at /timingBy/<key>, and accepts the least damped one that settles', () => {
    const keyframes = { x: 0, opacity: 0 };
    for (const params of [
      { stiffness: 800, dampingRatio: 0.1 },
      { stiffness: 200000, dampingRatio: 0.6 },
      { stiffness: 10, dampingRatio: 0.3 },
    ]) {
      expect(() => checkSpec({ keyframes, timing: params })).toThrow(
        '/spec/timing: invalid_value',
      );
      expect(() => checkSpec({ keyframes, timingBy: { x: params } })).toThrow(
        '/spec/timingBy/x: invalid_value',
      );
    }
    expect(() =>
      checkSpec({
        keyframes,
        timing: { stiffness: 50, dampingRatio: 0.2 },
      }),
    ).not.toThrow();
  });

  it('the canonical copy of two specs that differ by key order is equal and frozen', () => {
    const first = defineMotion('key-order-canonical', {
      keyframes: [
        { x: 0, opacity: 0, easing: 'easing.standard' },
        { x: 40, opacity: 1 },
      ],
      timing: curve,
      timingBy: { x: curve, opacity: short },
      iterations: 2,
      alternate: true,
    }).spec;
    const second = defineMotion('key-order-canonical', {
      alternate: true,
      iterations: 2,
      timingBy: { opacity: short, x: curve },
      timing: { easing: 'easing.standard', duration: 'duration.medium2' },
      keyframes: [
        { easing: 'easing.standard', opacity: 0, x: 0 },
        { opacity: 1, x: 40 },
      ],
    }).spec;
    expect(second).toBe(first);
    const verbless = first as Readonly<MotionSpec>;
    expect(Object.keys(verbless.timingBy ?? {})).toEqual(['opacity', 'x']);
    expect(Object.isFrozen(verbless.timingBy)).toBe(true);
    expect(Object.isFrozen(verbless.timingBy?.x)).toBe(true);
  });
});

describe('reserved trigger words', () => {
  it.each([
    'presence',
    'emphasis',
    'layout',
    'view',
    'loop',
    'hover',
    'focus',
    'scroll',
    'pointer',
    'change',
    'none',
  ])('refuses %s as a motion name', (name) => {
    expect(() => defineMotion(name, { keyframes: { opacity: 0 } })).toThrow(
      `"${name}" is reserved`,
    );
  });

  it.each(['entering', 'present', 'exiting'])(
    'takes %s as a motion name: the old presence marks no longer reserve it',
    (name) => {
      expect(() =>
        defineMotion(name, {
          keyframes: [{ scale: 1 }, { scale: 0.96 }, { scale: 1 }],
        }),
      ).not.toThrow();
    },
  );

  it('still defines press, which is reserved only at step 5/8', () => {
    expect(
      defineMotion('press', {
        keyframes: [{ scale: 1 }, { scale: 0.96 }, { scale: 1 }],
      }),
    ).toBe(press);
  });
});

describe('inline specs and the presets without a verb', () => {
  it('keeps an inline spec out of the definitions', () => {
    const before = definedMotions();
    readMotion({ keyframes: { opacity: 0, y: 3 } });
    readMotion({ keyframes: { opacity: 0, y: 3 } });
    expect(definedMotions()).toEqual(before);
  });

  it('defines grow and dip as motions without a verb', () => {
    expect(resolveMotion('grow')).toBe(grow);
    expect(resolveMotion('dip')).toBe(dip);
    expect(grow.spec).toEqual({
      keyframes: [
        { opacity: 0, scale: 0.8 },
        { opacity: 1, scale: 1 },
      ],
    });
    expect(dip.spec).toEqual({ keyframes: [{ scale: 0.96 }] });
  });
});

describe('reserved words: motion names, shared identities and sequences', () => {
  /** The words of the motion list: `defineMotion` refuses them, and no other definition does. */
  const MOTION_LIST = [
    'entering',
    'present',
    'exiting',
    'presence',
    'emphasis',
    'layout',
    'view',
    'loop',
    'hover',
    'focus',
    'scroll',
    'pointer',
    'change',
    'none',
  ];

  it.each(MOTION_LIST)(
    'lets a shared identity be named %s: only the motion list reserves that word',
    (word) => {
      expect(defineShared(word)).toBe(word);
    },
  );

  it.each(MOTION_LIST)(
    'lets a sequence be named %s: a sequence name is checked by assertName alone',
    (word) => {
      const steps = {
        steps: { title: { keyframes: [{ opacity: 0 }, { opacity: 1 }] } },
      };
      expect(defineSequence(word, steps).name).toBe(word);
    },
  );

  it.each(['enter', 'exit', 'in', 'out', 'transition', 'animate', 'initial'])(
    'still refuses %s as a shared identity and as a motion name',
    (word) => {
      expect(() => defineShared(word)).toThrow(`"${word}" is reserved`);
      expect(() => defineMotion(word, { keyframes: { opacity: 0 } })).toThrow(
        `"${word}" is reserved`,
      );
    },
  );

  it('names the motion list in the refusal of a motion name, and leaves assertName to the eight words', () => {
    expect(() => assertMotionName('hover')).toThrow(
      'Motion name "hover" is reserved',
    );
    expect(() => assertName('hover')).not.toThrow();
  });
});

describe('the checks of a motion without a verb', () => {
  it('accepts an offset from 0 to 1 in a keyframe, and refuses a translate or a scale written with its axes', () => {
    expect(() =>
      checkSpec({
        keyframes: [
          { opacity: 0, offset: 0 },
          { opacity: 1, offset: 1 },
        ],
      }),
    ).not.toThrow();
    const refused: [unknown, string][] = [
      [
        { keyframes: { translate: '0px 0px', x: 3 } },
        '/spec/keyframes: conflict',
      ],
      [
        { keyframes: [{ opacity: 0 }, { scale: 2, scaleX: 3 }] },
        '/spec/keyframes/1: conflict',
      ],
    ];
    for (const [spec, issue] of refused) {
      expect(() => defineMotion('verbless-refused', spec as never)).toThrow(
        issue,
      );
    }
  });

  it('refuses draw and along outside 0 to 1, and a value that is neither a number nor null', () => {
    const refused: [unknown, string][] = [
      [
        { keyframes: [{ draw: 0 }, { draw: 1.5 }] },
        '/spec/keyframes/1/draw: invalid_value',
      ],
      [
        { keyframes: [{ along: -0.1 }, { along: 1 }] },
        '/spec/keyframes/0/along: invalid_value',
      ],
      [
        { keyframes: [{ draw: 0 }, { draw: NaN }] },
        '/spec/keyframes/1/draw: invalid_value',
      ],
      [
        { keyframes: [{ draw: 0 }, { draw: '50%' }] },
        '/spec/keyframes/1/draw: type',
      ],
      [
        { keyframes: { opacity: 0 }, reduced: { draw: 2 } },
        '/spec/reduced/draw: invalid_value',
      ],
    ];
    for (const [spec, issue] of refused) {
      expect(() =>
        defineMotion('verbless-fraction-refused', spec as never),
      ).toThrow(TypeError);
      expect(() =>
        defineMotion('verbless-fraction-refused', spec as never),
      ).toThrow(issue);
    }
  });

  it('accepts a null draw or along, which writes nothing as the null of any other channel', () => {
    expect(() =>
      defineMotion('verbless-null-draw', {
        keyframes: [{ draw: 0 }, { draw: null }],
      }),
    ).not.toThrow();
    expect(() =>
      defineMotion('verbless-null-along', {
        keyframes: { along: null, opacity: 1 },
      }),
    ).not.toThrow();
  });

  it('takes draw and along in a keyframe, as the trace preset does', () => {
    expect(() =>
      defineMotion('verbless-draws', { keyframes: [{ draw: 0 }, { draw: 1 }] }),
    ).not.toThrow();
    expect(() =>
      defineMotion('verbless-along', {
        keyframes: [{ along: 0 }, { along: 1 }],
      }),
    ).not.toThrow();
  });
});

describe('the issues of a motion spec', () => {
  it('returns the issues of a spec, and none for a valid one', () => {
    expect(validateMotionSpec({ keyframes: [] })).toEqual([
      '/spec/keyframes: empty',
    ]);
    expect(validateMotionSpec({ keyframes: { opacity: 0 } })).toEqual([]);
    expect(
      validateMotionSpec({ keyframes: [{ opacity: 0 }, { opacity: 1 }] }),
    ).toEqual([]);
    expect(
      validateMotionSpec({ verb: 'nonsense', keyframes: { scale: 1.1 } }),
    ).toEqual(['/spec/verb: unknown_field']);
  });

  it('never throws: a value that is not a spec has the issue /spec: type', () => {
    for (const value of [null, undefined, 3, 'a string', []]) {
      expect(validateMotionSpec(value)).toEqual(['/spec: type']);
    }
  });
});

describe('the main entry of the engine', () => {
  it('exports defineTrigger, and leaves resolveTrigger, resolveMotion and readMotion to the scope entry', () => {
    expect(mainEntry.defineTrigger).toBe(defineTrigger);
    for (const name of ['resolveTrigger', 'resolveMotion', 'readMotion'])
      expect(name in mainEntry).toBe(false);
    expect(typeof scopeEntry.resolveTrigger).toBe('function');
    expect(scopeEntry.resolveMotion).toBe(resolveMotion);
    expect(scopeEntry.readMotion).toBe(readMotion);
  });

  it('keeps assertMotionName, registerBuiltInTrigger and RUNTIME_KEY private', () => {
    for (const name of ['assertMotionName', 'registerBuiltInTrigger', 'RUNTIME_KEY'])
      expect(name in mainEntry).toBe(false);
  });

  it('leaves onTriggerDefined and the trigger tables to the scope entry', () => {
    for (const name of [
      'onTriggerDefined',
      'BUILT_IN_FACTS',
      'DEFINED_TRIGGER_FACTS',
      'RESERVED_TRIGGER_WORDS',
      'RESERVED_TRIGGER_PREFIXES',
    ])
      expect(name in mainEntry).toBe(false);
    expect(typeof scopeEntry.onTriggerDefined).toBe('function');
    expect(scopeEntry.BUILT_IN_FACTS).toBeDefined();
    expect(scopeEntry.DEFINED_TRIGGER_FACTS).toBeDefined();
    expect(scopeEntry.RESERVED_TRIGGER_WORDS).toBeDefined();
    expect(scopeEntry.RESERVED_TRIGGER_PREFIXES).toBeDefined();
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
