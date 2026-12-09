import { describe, expect, it, vi } from 'vitest';
import {
  defineMotion,
  defineShared,
  definedMotions,
  onMotionDefined,
  kindOf,
  resolveMotion,
  validateMotionSpec,
  validateVerblessSpec,
  specIssuesOf,
  assertMotionName,
  assertName,
  type VerblessSpec,
} from './define-motion.js';
import { registerBuiltInTrigger } from './attachment-waiting.js';
import * as mainEntry from './index.js';
import { readMotion } from './read-motion.js';
import { defineTrigger } from './trigger.js';
import { backwardsOf } from './keyframes.js';
import { motionManifest, type MotionDocument } from './manifest.js';
import { defineSequence } from './sequence.js';

// The presets this spec used, defined here in the old model's writing under their names: the presets of the package are the ten of the new model (commit fb4ad31c).
const dip = defineMotion('dip', { keyframes: { scale: 0.96 } });
const grow = defineMotion('grow', {
  keyframes: [
    { opacity: 0, scale: 0.8 },
    { opacity: 1, scale: 1 },
  ],
});
const press = defineMotion('press', {
  verb: 'emphasize',
  keyframes: [{ scale: 1 }, { scale: 0.96 }, { scale: 1 }],
});

type MotionSpec = MotionDocument['spec'];

const spec: MotionSpec = {
  verb: 'appear',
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

  it('reports unknown verbs with their validator path', () => {
    expect(() =>
      defineMotion('bounce-card', {
        verb: 'bounce',
        keyframes: [{ opacity: 1 }],
      } as never),
    ).toThrow(/\/verb: invalid_value/);
  });

  it('rejects the author-writable trigger option', () => {
    expect(() =>
      defineMotion('trigger-card', {
        verb: 'appear',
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
        verb: 'appear',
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
    const validated = validateMotionSpec({
      keyframes: [{ y: 1, opacity: 0 }],
      reduced: 'fade',
      verb: 'appear',
    });
    expect(JSON.stringify(validated)).toBe(
      '{"verb":"appear","keyframes":[{"opacity":0,"y":1}],"reduced":"fade"}',
    );
    expect(Object.isFrozen(validated)).toBe(true);
  });

  it('accepts scaleX and scaleY frames', () => {
    expect(
      validateMotionSpec({
        verb: 'appear',
        keyframes: [{ scaleX: 0 }, { scaleX: 1, scaleY: 1 }],
      }).keyframes,
    ).toEqual([{ scaleX: 0 }, { scaleX: 1, scaleY: 1 }]);
  });

  it('rejects a frame that mixes scale with scaleX or scaleY', () => {
    expect(() =>
      validateMotionSpec({
        verb: 'appear',
        keyframes: [{ scale: 1, scaleX: 2 }],
      }),
    ).toThrow(TypeError);
    expect(() =>
      validateMotionSpec({
        verb: 'appear',
        keyframes: [{ scale: 1, scaleY: 2 }],
      }),
    ).toThrow('/spec/keyframes/0: conflict');
  });

  it('refuses an invalid spec in production as in development, and returns the frozen canonical copy when valid', () => {
    const valid = { verb: 'appear' as const, keyframes: [{ opacity: 1 }] };
    const canonical = validateMotionSpec(valid);
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      expect(() =>
        validateMotionSpec({
          verb: 'appear',
          keyframes: [{ opacity: 1, notAField: 2 }],
        }),
      ).toThrow(TypeError);
      expect(() => validateMotionSpec({ keyframes: [] })).toThrow(
        '/spec/keyframes: empty',
      );
      expect(validateMotionSpec(valid)).toBe(canonical);
      expect(Object.isFrozen(canonical)).toBe(true);
      expect(Object.isFrozen(canonical.keyframes)).toBe(true);
    } finally {
      if (previous === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = previous;
    }
  });

  it('keeps the message of a spec that names no motion', () => {
    expect(() => validateMotionSpec({ keyframes: [] })).toThrow(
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
});

describe('validateMotionSpec identity', () => {
  it('returns the same canonical object for structurally equal specs written in another key order', () => {
    const first = validateMotionSpec({
      verb: 'appear',
      keyframes: [
        { opacity: 0, y: 16 },
        { opacity: 1, y: 0 },
      ],
      stagger: 'normal',
    });
    const second = validateMotionSpec({
      stagger: 'normal',
      keyframes: [
        { y: 16, opacity: 0 },
        { y: 0, opacity: 1 },
      ],
      verb: 'appear',
    });
    expect(second).toBe(first);
  });
});

describe('layout motions', () => {
  it('accepts a layout spec without keyframes and stores it with empty keyframes', () => {
    const ref = defineMotion('layout-bare', { verb: 'layout' });
    expect(ref.spec).toEqual({ verb: 'layout', keyframes: [] });
    expect(Object.isFrozen(ref.spec.keyframes)).toBe(true);
  });

  it('treats an explicit empty keyframes array as the same definition', () => {
    const first = defineMotion('layout-same', { verb: 'layout' });
    expect(defineMotion('layout-same', { verb: 'layout', keyframes: [] })).toBe(
      first,
    );
  });

  it('rejects non-empty keyframes on a layout spec at /spec/keyframes', () => {
    expect(() =>
      defineMotion('layout-keyed', {
        verb: 'layout',
        keyframes: [{ x: 1 }],
      } as never),
    ).toThrow('/spec/keyframes: unsupported');
  });

  it('accepts interrupt on a layout spec and keeps it', () => {
    expect(
      defineMotion('layout-interrupt', { verb: 'layout', interrupt: 'restart' })
        .spec.interrupt,
    ).toBe('restart');
  });

  it('still rejects interrupt on an appear spec', () => {
    expect(() =>
      defineMotion('appear-interrupt', {
        verb: 'appear',
        keyframes: [{ opacity: 1 }],
        interrupt: 'carry',
      } as never),
    ).toThrow('/spec/interrupt: unsupported');
  });
});

describe('split', () => {
  it('accepts split on appear, disappear and reveal, and keeps it', () => {
    expect(
      defineMotion('split-enter', {
        verb: 'appear',
        keyframes: [{ opacity: 0 }, { opacity: 1 }],
        split: 'chars',
      }).spec,
    ).toMatchObject({ split: 'chars' });
    expect(
      defineMotion('split-leave', {
        verb: 'disappear',
        keyframes: [{ opacity: 1 }, { opacity: 0 }],
        split: 'lines',
      }).spec,
    ).toMatchObject({ split: 'lines' });
    expect(
      defineMotion('split-reveal', {
        verb: 'reveal',
        keyframes: [{ opacity: 0 }, { opacity: 1 }],
        split: 'words',
      }).spec,
    ).toMatchObject({ split: 'words' });
  });

  it('refuses split on emphasize with a TypeError at its own path', () => {
    expect(() =>
      defineMotion('split-emphasis', {
        verb: 'emphasize',
        keyframes: [{ scale: 1 }],
        split: 'words',
      } as never),
    ).toThrow(TypeError);
    expect(() =>
      defineMotion('split-emphasis', {
        verb: 'emphasize',
        keyframes: [{ scale: 1 }],
        split: 'words',
      } as never),
    ).toThrow('/spec/split: unsupported');
  });

  it('rejects a split outside its domain', () => {
    expect(() =>
      defineMotion('split-sentences', {
        verb: 'appear',
        keyframes: [{ opacity: 1 }],
        split: 'sentences',
      } as never),
    ).toThrow('/spec/split: invalid_value');
  });
});

describe('stagger and origin', () => {
  it('accepts stagger and origin on appear and disappear', () => {
    const entering = defineMotion('stagger-enter', {
      verb: 'appear',
      keyframes: [{ opacity: 0 }, { opacity: 1 }],
      stagger: 'normal',
      origin: 'last',
    });
    expect(entering.spec).toMatchObject({ stagger: 'normal', origin: 'last' });
    const leaving = defineMotion('stagger-leave', {
      verb: 'disappear',
      keyframes: [{ opacity: 1 }, { opacity: 0 }],
      stagger: 'loose',
    });
    expect(leaving.spec).toMatchObject({ stagger: 'loose' });
  });

  it('accepts origin without stagger and keeps it', () => {
    expect(
      defineMotion('origin-alone', {
        verb: 'appear',
        keyframes: [{ opacity: 0 }, { opacity: 1 }],
        origin: 'center',
      }).spec,
    ).toMatchObject({ origin: 'center' });
  });

  it('refuses stagger and origin on layout and emphasize at their own paths', () => {
    expect(() =>
      defineMotion('stagger-layout', {
        verb: 'layout',
        stagger: 'tight',
      } as never),
    ).toThrow('/spec/stagger: unsupported');
    expect(() =>
      defineMotion('origin-layout', {
        verb: 'layout',
        origin: 'first',
      } as never),
    ).toThrow('/spec/origin: unsupported');
    expect(() =>
      defineMotion('stagger-emphasis', {
        verb: 'emphasize',
        keyframes: [{ scale: 1 }],
        stagger: 'normal',
      } as never),
    ).toThrow('/spec/stagger: unsupported');
  });

  it('rejects a stagger token or origin outside its domain', () => {
    expect(() =>
      defineMotion('stagger-huge', {
        verb: 'appear',
        keyframes: [{ opacity: 1 }],
        stagger: 'huge',
      } as never),
    ).toThrow('/spec/stagger: invalid_value');
    expect(() =>
      defineMotion('origin-side', {
        verb: 'appear',
        keyframes: [{ opacity: 1 }],
        origin: 'right',
      } as never),
    ).toThrow('/spec/origin: invalid_value');
  });
});

describe('exit', () => {
  it('accepts exit on appear and disappear and keeps it', () => {
    expect(
      defineMotion('exit-enter', {
        verb: 'appear',
        keyframes: [{ opacity: 0 }, { opacity: 1 }],
        exit: 'out-of-flow',
      }).spec,
    ).toMatchObject({ exit: 'out-of-flow' });
    expect(
      defineMotion('exit-leave', {
        verb: 'disappear',
        keyframes: [{ opacity: 1 }, { opacity: 0 }],
        exit: 'in-place',
      }).spec,
    ).toMatchObject({ exit: 'in-place' });
  });

  it('refuses exit on layout and emphasize at /spec/exit', () => {
    expect(() =>
      defineMotion('exit-layout', {
        verb: 'layout',
        exit: 'in-place',
      } as never),
    ).toThrow('/spec/exit: unsupported');
    expect(() =>
      defineMotion('exit-emphasis', {
        verb: 'emphasize',
        keyframes: [{ scale: 1 }],
        exit: 'in-place',
      } as never),
    ).toThrow('/spec/exit: unsupported');
  });

  it('rejects an exit value outside its domain', () => {
    expect(() =>
      defineMotion('exit-vanish', {
        verb: 'appear',
        keyframes: [{ opacity: 1 }],
        exit: 'vanish',
      } as never),
    ).toThrow('/spec/exit: invalid_value');
  });
});

describe('motion manifest with exit', () => {
  it('lists exit with its domain, and not as deferred', () => {
    expect(motionManifest.spec.deferred).not.toContain('exit');
    expect(motionManifest.deferredDomains).not.toHaveProperty('exit');
    expect(motionManifest.domains.exit).toEqual(['in-place', 'out-of-flow']);
  });
});

describe('motion manifest without trigger', () => {
  it('lists trigger neither as deferred nor as a deferred domain', () => {
    expect(motionManifest.spec.deferred).not.toContain('trigger');
    expect(motionManifest.deferredDomains).not.toHaveProperty('trigger');
  });
});

describe('shared identity', () => {
  it('accepts shared on a layout and keeps it in the canonical spec', () => {
    const ref = defineMotion('shared-card-move', {
      verb: 'layout',
      shared: 'card',
    });
    expect(ref.spec.shared).toBe('card');
  });

  it('refuses shared on an appear at /spec/shared', () => {
    expect(() =>
      validateMotionSpec({
        verb: 'appear',
        keyframes: [{ opacity: 0 }],
        shared: 'card',
      }),
    ).toThrow(/\/spec\/shared: unsupported/);
  });

  it('refuses a key that is not kebab-case at /spec/shared', () => {
    expect(() =>
      validateMotionSpec({ verb: 'layout', shared: 'Not Kebab' }),
    ).toThrow(/\/spec\/shared: invalid_value/);
  });

  it('defineShared returns its name and refuses a name that is not kebab-case', () => {
    expect(defineShared('hero')).toBe('hero');
    expect(() => defineShared('Not Kebab')).toThrow(TypeError);
  });
});

describe('reveal, scrub and loop motions', () => {
  it('accepts a reveal with its options, and with a spring or a curve timing', () => {
    expect(
      validateMotionSpec({
        verb: 'reveal',
        keyframes: [
          { opacity: 0, y: 24 },
          { opacity: 1, y: 0 },
        ],
        repeat: 'once',
        axis: 'block',
        stagger: 'normal',
        origin: 'first',
        timing: 'spring.default.spatial',
        reduced: 'fade',
      }),
    ).toMatchObject({
      verb: 'reveal',
      repeat: 'once',
      axis: 'block',
      stagger: 'normal',
      origin: 'first',
    });
    expect(
      validateMotionSpec({
        verb: 'reveal',
        keyframes: [{ opacity: 0 }],
        timing: { duration: 'duration.medium2', easing: 'easing.standard' },
      }),
    ).toMatchObject({
      timing: { duration: 'duration.medium2', easing: 'easing.standard' },
    });
  });

  it('refuses exit, shared, interrupt and range on a reveal at their own paths', () => {
    expect(() =>
      validateMotionSpec({
        verb: 'reveal',
        keyframes: [{ opacity: 0 }],
        exit: 'in-place',
      } as never),
    ).toThrow('/spec/exit: unsupported');
    expect(() =>
      validateMotionSpec({
        verb: 'reveal',
        keyframes: [{ opacity: 0 }],
        shared: 'card',
      } as never),
    ).toThrow('/spec/shared: unsupported');
    expect(() =>
      validateMotionSpec({
        verb: 'reveal',
        keyframes: [{ opacity: 0 }],
        interrupt: 'carry',
      } as never),
    ).toThrow('/spec/interrupt: unsupported');
    expect(() =>
      validateMotionSpec({
        verb: 'reveal',
        keyframes: [{ opacity: 0 }],
        range: 'cross',
      } as never),
    ).toThrow('/spec/range: unsupported');
    expect(() =>
      validateMotionSpec({
        verb: 'reveal',
        keyframes: [{ opacity: 0 }],
        pause: 'control',
      } as never),
    ).toThrow('/spec/pause: unknown_field');
  });

  it('rejects a repeat outside its domain at /spec/repeat', () => {
    expect(() =>
      validateMotionSpec({
        verb: 'reveal',
        keyframes: [{ opacity: 0 }],
        repeat: 'twice',
      } as never),
    ).toThrow('/spec/repeat: invalid_value');
  });

  it('accepts a scrub with its range and axis, and refuses a timing of either kind', () => {
    expect(
      validateMotionSpec({
        verb: 'scrub',
        keyframes: [{ y: 48 }, { y: -48 }],
        range: 'cross',
        axis: 'inline',
      }),
    ).toMatchObject({
      range: 'cross',
      axis: 'inline',
    });
    expect(() =>
      validateMotionSpec({
        verb: 'scrub',
        keyframes: [{ y: 1 }],
        timing: 'spring.default.spatial',
      }),
    ).toThrow('/spec/timing: unsupported');
    expect(() =>
      validateMotionSpec({
        verb: 'scrub',
        keyframes: [{ y: 1 }],
        timing: { duration: 'duration.medium2', easing: 'easing.standard' },
      }),
    ).toThrow('/spec/timing: unsupported');
  });

  it('refuses repeat, stagger, origin, exit and interrupt on a scrub at their own paths', () => {
    expect(() =>
      validateMotionSpec({
        verb: 'scrub',
        keyframes: [{ y: 1 }],
        repeat: 'once',
      } as never),
    ).toThrow('/spec/repeat: unsupported');
    expect(() =>
      validateMotionSpec({
        verb: 'scrub',
        keyframes: [{ y: 1 }],
        stagger: 'normal',
      } as never),
    ).toThrow('/spec/stagger: unsupported');
    expect(() =>
      validateMotionSpec({
        verb: 'scrub',
        keyframes: [{ y: 1 }],
        origin: 'first',
      } as never),
    ).toThrow('/spec/origin: unsupported');
    expect(() =>
      validateMotionSpec({
        verb: 'scrub',
        keyframes: [{ y: 1 }],
        exit: 'in-place',
      } as never),
    ).toThrow('/spec/exit: unsupported');
    expect(() =>
      validateMotionSpec({
        verb: 'scrub',
        keyframes: [{ y: 1 }],
        interrupt: 'carry',
      } as never),
    ).toThrow('/spec/interrupt: unsupported');
  });

  it('refuses reduced on a scrub, a loop and a layout, which follow reduced motion their own way', () => {
    expect(() =>
      validateMotionSpec({
        verb: 'scrub',
        keyframes: [{ y: 1 }],
        reduced: 'neutral',
      } as never),
    ).toThrow('/spec/reduced: unsupported');
    expect(() =>
      validateMotionSpec({
        verb: 'loop',
        keyframes: [{ opacity: 1 }],
        reduced: 'frozen',
      } as never),
    ).toThrow('/spec/reduced: unsupported');
    expect(() =>
      validateMotionSpec({ verb: 'layout', reduced: 'instant' } as never),
    ).toThrow('/spec/reduced: unsupported');
    expect(() =>
      defineMotion('scrub-refused-reduced', {
        verb: 'scrub',
        keyframes: [{ y: 1 }],
        reduced: 'neutral',
      } as never),
    ).toThrow('/spec/reduced: unsupported');
    expect(resolveMotion('scrub-refused-reduced')).toBeUndefined();
  });

  it('takes a reduced render only from the values its verb renders, and refuses the others', () => {
    expect(
      validateMotionSpec({
        verb: 'appear',
        keyframes: [{ opacity: 0 }],
        reduced: 'instant',
      }),
    ).toMatchObject({ reduced: 'instant' });
    expect(
      validateMotionSpec({
        verb: 'emphasize',
        keyframes: [{ scale: 1 }],
        reduced: 'static',
      }),
    ).toMatchObject({ reduced: 'static' });
    expect(() =>
      validateMotionSpec({
        verb: 'appear',
        keyframes: [{ opacity: 0 }],
        reduced: 'static',
      } as never),
    ).toThrow('/spec/reduced: invalid_value');
    expect(() =>
      validateMotionSpec({
        verb: 'emphasize',
        keyframes: [{ scale: 1 }],
        reduced: 'instant',
      } as never),
    ).toThrow('/spec/reduced: invalid_value');
    expect(() =>
      validateMotionSpec({
        verb: 'reveal',
        keyframes: [{ opacity: 0 }],
        reduced: 'frozen',
      } as never),
    ).toThrow('/spec/reduced: invalid_value');
  });

  it.each([null, 0, '', 'toString', '__proto__', 'unknown'])(
    'refuses a verb that is not one of the verbs: %s',
    (verb) => {
      expect(() =>
        validateMotionSpec({ verb, keyframes: [{ opacity: 0 }] } as never),
      ).toThrow('/spec/verb');
    },
  );

  it.each([null, 0, '', 'toString', 'unknown'])(
    'refuses a reduced render that the verb does not list: %s',
    (reduced) => {
      expect(() =>
        validateMotionSpec({
          verb: 'appear',
          keyframes: [{ opacity: 0 }],
          reduced,
        } as never),
      ).toThrow('/spec/reduced');
    },
  );

  it('rejects a range or an axis outside its domain', () => {
    expect(() =>
      validateMotionSpec({
        verb: 'scrub',
        keyframes: [{ y: 1 }],
        range: 'middle',
      } as never),
    ).toThrow('/spec/range: invalid_value');
    expect(() =>
      validateMotionSpec({
        verb: 'scrub',
        keyframes: [{ y: 1 }],
        axis: 'diagonal',
      } as never),
    ).toThrow('/spec/axis: invalid_value');
  });

  it('accepts a loop with a curve timing, and needs no pause', () => {
    expect(
      validateMotionSpec({
        verb: 'loop',
        keyframes: [{ rotate: 0 }, { rotate: 360 }],
        timing: { duration: 'duration.extraLong4', easing: 'easing.linear' },
      }),
    ).toMatchObject({
      timing: { duration: 'duration.extraLong4', easing: 'easing.linear' },
    });
  });

  it('refuses a pause or a reason on a loop, at its own path: the trigger holds the loop', () => {
    expect(() =>
      validateMotionSpec({
        verb: 'loop',
        keyframes: [{ opacity: 1 }],
        pause: 'control',
      } as never),
    ).toThrow('/spec/pause: unknown_field');
    expect(() =>
      validateMotionSpec({
        verb: 'loop',
        keyframes: [{ opacity: 1 }],
        reason: 'Not needed.',
      } as never),
    ).toThrow('/spec/reason: unknown_field');
  });

  it('refuses a spring timing on a loop, and pause on a reveal', () => {
    expect(() =>
      validateMotionSpec({
        verb: 'loop',
        keyframes: [{ opacity: 1 }],
        timing: 'spring.default.spatial',
      } as never),
    ).toThrow('/spec/timing: unsupported');
    expect(() =>
      validateMotionSpec({
        verb: 'reveal',
        keyframes: [{ opacity: 0 }],
        pause: 'control',
      } as never),
    ).toThrow('/spec/pause: unknown_field');
  });

  it('classifies reveal and scrub as view motions, loop as a loop motion', () => {
    expect(kindOf('appear')).toBe('presence');
    expect(kindOf('emphasize')).toBe('emphasis');
    expect(kindOf('layout')).toBe('layout');
    expect(kindOf('reveal')).toBe('view');
    expect(kindOf('scrub')).toBe('view');
    expect(kindOf('loop')).toBe('loop');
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
      validateMotionSpec({
        keyframes: [
          { x: 0, opacity: 0 },
          { x: 40, opacity: 1 },
        ],
        timingBy: { x: curve, opacity: short },
        iterations: 3,
        alternate: true,
      }),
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
      validateMotionSpec({
        keyframes: { x: 0, opacity: 0 },
        timing: { stiffness: 800, dampingRatio: 0.6 },
        timingBy: { opacity: { stiffness: 300, dampingRatio: 1 } },
      }),
    ).not.toThrow();
  });

  it('accepts a keyframe easing when the timing is a curve and every timingBy entry is a curve', () => {
    expect(() =>
      validateMotionSpec({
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
      validateMotionSpec({
        keyframes: { scaleX: 1.2 },
        timingBy: { scale: curve },
      }),
    ).not.toThrow();
    expect(() =>
      validateMotionSpec({
        keyframes: { scaleX: 1.2 },
        timingBy: { scaleX: curve },
      }),
    ).not.toThrow();
  });

  it('refuses a timingBy key that no keyframe writes, at its own path', () => {
    expect(() =>
      validateMotionSpec({ keyframes: { x: 0 }, timingBy: { opacity: curve } }),
    ).toThrow('/spec/timingBy/opacity: unknown-key');
  });

  it('refuses a keyframe easing when one timingBy entry is a spring, at the path of the easing', () => {
    expect(() =>
      validateMotionSpec({
        keyframes: [
          { x: 0, opacity: 0, easing: 'easing.standard' },
          { x: 40, opacity: 1 },
        ],
        timing: curve,
        timingBy: { x: 'spring.default.spatial' },
      }),
    ).toThrow('/spec/keyframes/0/easing: spring-timing');
  });

  it('refuses a keyframe easing without a curve timing', () => {
    const keyframes = [
      { opacity: 0, easing: 'easing.standard' },
      { opacity: 1 },
    ];
    expect(() => validateMotionSpec({ keyframes })).toThrow(
      '/spec/keyframes/0/easing: spring-timing',
    );
    expect(() =>
      validateMotionSpec({ keyframes, timing: 'spring.default.effects' }),
    ).toThrow('/spec/keyframes/0/easing: spring-timing');
  });

  it('refuses iterations that is not a whole number, with or without alternate, and accepts whole ones', () => {
    for (const iterations of [1.5, 2.5]) {
      expect(() =>
        validateMotionSpec({ keyframes: { opacity: 0 }, iterations }),
      ).toThrow('/spec/iterations: invalid_value');
      expect(() =>
        validateMotionSpec({
          keyframes: { opacity: 0 },
          iterations,
          alternate: true,
        }),
      ).toThrow('/spec/iterations: invalid_value');
    }
    for (const iterations of [1, 3]) {
      expect(() =>
        validateMotionSpec({
          keyframes: { opacity: 0 },
          iterations,
          alternate: true,
        }),
      ).not.toThrow();
    }
  });

  it('refuses two timingBy keys that name the same channels, on each of them', () => {
    expect(() =>
      validateMotionSpec({
        keyframes: { borderRadius: 4 },
        timingBy: { borderRadius: curve, 'border-radius': short },
      }),
    ).toThrow(
      '/spec/timingBy/borderRadius: duplicate-key; /spec/timingBy/border-radius: duplicate-key',
    );
    expect(() =>
      validateMotionSpec({
        keyframes: { along: 1 },
        timingBy: { along: curve, offsetDistance: short },
      }),
    ).toThrow(
      '/spec/timingBy/along: duplicate-key; /spec/timingBy/offsetDistance: duplicate-key',
    );
  });

  it('reports both codes on a timingBy key that is unknown and duplicated', () => {
    const issues = validateVerblessSpec({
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
      validateMotionSpec({
        keyframes: { x: 0, y: 0 },
        timingBy: { translate: curve, x: short },
      }),
    ).not.toThrow();
    expect(() =>
      validateMotionSpec({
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
      validateVerblessSpec({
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
      validateVerblessSpec({
        keyframes: [
          { offset: 0, opacity: 0 },
          { offset: 0.5, opacity: 0.5 },
          { offset: 0.5, opacity: 0.6 },
          { offset: 1, opacity: 1 },
        ],
      }),
    ).toEqual([]);
    expect(
      validateVerblessSpec({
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
    expect(validateVerblessSpec({ keyframes: backwardsOf(entry) })).toEqual([]);
  });

  it('refuses a keyframe easing that names no easing token', () => {
    expect(() =>
      validateMotionSpec({
        keyframes: [{ opacity: 0, easing: 'easing.nope' }, { opacity: 1 }],
        timing: curve,
      }),
    ).toThrow('/spec/keyframes/0/easing: invalid_value');
  });

  it('refuses iterations: Infinity needs a loop, a non-positive or non-finite number is invalid, and a string is a type error', () => {
    const base = { keyframes: { opacity: 0 } };
    expect(() => validateMotionSpec({ ...base, iterations: Infinity })).toThrow(
      '/spec/iterations: needs-loop',
    );
    for (const iterations of [0, -1, NaN]) {
      expect(() => validateMotionSpec({ ...base, iterations })).toThrow(
        '/spec/iterations: invalid_value',
      );
    }
    expect(() => validateMotionSpec({ ...base, iterations: '3' })).toThrow(
      '/spec/iterations: type',
    );
  });

  it('refuses alternate that is not a boolean', () => {
    expect(() =>
      validateMotionSpec({ keyframes: { opacity: 0 }, alternate: 'yes' }),
    ).toThrow('/spec/alternate: type');
  });

  it('refuses invalid spring params at /spec/timing and /spec/timingBy/<key>, and an unknown field of a free spring', () => {
    const keyframes = { x: 0, opacity: 0 };
    expect(() =>
      validateMotionSpec({
        keyframes,
        timing: { stiffness: 0, dampingRatio: 0.6 },
      }),
    ).toThrow('/spec/timing: invalid_value');
    expect(() =>
      validateMotionSpec({
        keyframes,
        timing: { stiffness: 800, dampingRatio: 1.5 },
      }),
    ).toThrow('/spec/timing: invalid_value');
    expect(() =>
      validateMotionSpec({
        keyframes,
        timing: { stiffness: 800, dampingRatio: 0 },
      }),
    ).toThrow('/spec/timing: invalid_value');
    expect(() =>
      validateMotionSpec({
        keyframes,
        timingBy: { x: { stiffness: NaN, dampingRatio: 0.6 } },
      }),
    ).toThrow('/spec/timingBy/x: invalid_value');
    expect(() =>
      validateMotionSpec({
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
      expect(() => validateMotionSpec({ keyframes, timing: params })).toThrow(
        '/spec/timing: invalid_value',
      );
      expect(() =>
        validateMotionSpec({ keyframes, timingBy: { x: params } }),
      ).toThrow('/spec/timingBy/x: invalid_value');
    }
    expect(() =>
      validateMotionSpec({
        keyframes,
        timing: { stiffness: 50, dampingRatio: 0.2 },
      }),
    ).not.toThrow();
  });

  it('the canonical copy of two specs that differ by key order is equal and frozen', () => {
    const first = validateMotionSpec({
      keyframes: [
        { x: 0, opacity: 0, easing: 'easing.standard' },
        { x: 40, opacity: 1 },
      ],
      timing: curve,
      timingBy: { x: curve, opacity: short },
      iterations: 2,
      alternate: true,
    });
    const second = validateMotionSpec({
      alternate: true,
      iterations: 2,
      timingBy: { opacity: short, x: curve },
      timing: { easing: 'easing.standard', duration: 'duration.medium2' },
      keyframes: [
        { easing: 'easing.standard', opacity: 0, x: 0 },
        { opacity: 1, x: 40 },
      ],
    });
    expect(second).toBe(first);
    const verbless = first as Readonly<VerblessSpec>;
    expect(Object.keys(verbless.timingBy ?? {})).toEqual(['opacity', 'x']);
    expect(Object.isFrozen(verbless.timingBy)).toBe(true);
    expect(Object.isFrozen(verbless.timingBy?.x)).toBe(true);
  });
});

describe('a spec with a verb', () => {
  it('keeps a stagger on a spec with a verb, and refuses an interrupt it does not support', () => {
    expect(
      defineMotion('legacy-stagger', {
        verb: 'appear',
        keyframes: [{ opacity: 1 }],
        stagger: 'normal',
      }).spec,
    ).toMatchObject({ stagger: 'normal' });
    expect(() =>
      defineMotion('legacy-interrupt', {
        verb: 'appear',
        keyframes: [{ opacity: 1 }],
        interrupt: 'carry',
      } as never),
    ).toThrow('/spec/interrupt: unsupported');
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
          verb: 'emphasize',
          keyframes: [{ scale: 1 }, { scale: 0.96 }, { scale: 1 }],
        }),
      ).not.toThrow();
    },
  );

  it('still defines press, which is reserved only at step 5/8', () => {
    expect(
      defineMotion('press', {
        verb: 'emphasize',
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
      validateMotionSpec({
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

describe('specIssuesOf', () => {
  it('returns the issues of a spec of either shape, and none for a valid one', () => {
    expect(specIssuesOf({ keyframes: [] })).toEqual(['/spec/keyframes: empty']);
    expect(specIssuesOf({ keyframes: { opacity: 0 } })).toEqual([]);
    expect(
      specIssuesOf({
        verb: 'appear',
        keyframes: [{ opacity: 0 }, { opacity: 1 }],
      }),
    ).toEqual([]);
    expect(
      specIssuesOf({ verb: 'nonsense', keyframes: { scale: 1.1 } }),
    ).not.toEqual([]);
  });

  it('never throws: a value that is not a spec has the issue /spec: type', () => {
    for (const value of [null, undefined, 3, 'a string', []]) {
      expect(specIssuesOf(value)).toEqual(['/spec: type']);
    }
  });
});

describe('the main entry of the engine', () => {
  it('exports defineTrigger, resolveTrigger, onTriggerDefined, the trigger tables and readMotion', () => {
    expect(mainEntry.defineTrigger).toBe(defineTrigger);
    expect(typeof mainEntry.resolveTrigger).toBe('function');
    expect(typeof mainEntry.onTriggerDefined).toBe('function');
    expect(mainEntry.BUILT_IN_FACTS).toBeDefined();
    expect(mainEntry.DEFINED_TRIGGER_FACTS).toBeDefined();
    expect(mainEntry.RESERVED_TRIGGER_WORDS).toBeDefined();
    expect(mainEntry.RESERVED_TRIGGER_PREFIXES).toBeDefined();
    expect(mainEntry.readMotion).toBe(readMotion);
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
