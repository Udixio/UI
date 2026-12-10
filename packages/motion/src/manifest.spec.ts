import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  BUILT_IN_TRIGGERS,
  CLAIM_LEVELS,
  type TriggerFacts,
} from './built-in-triggers.js';
import { BUILT_IN_FACTS } from './trigger.js';
import { SPATIAL_PROPERTIES } from './keyframes.js';
import {
  motionManifest,
  timingIssues,
  validateMotionDocument,
} from './manifest.js';
import { validateMotionSpec } from './define-motion.js';
import { AXIS_PROPERTIES } from './axis-names.js';
import { motionManifestBase } from './manifest-contract.js';
import * as presetModule from './presets.js';

const json = JSON.parse(
  readFileSync(new URL('../motion-manifest.json', import.meta.url), 'utf8'),
);
const valid = () => ({
  version: 2,
  spec: { keyframes: [{ opacity: 1 }] },
});
const errors = (input: unknown) => {
  const result = validateMotionDocument(input);
  return result.valid
    ? []
    : result.errors.map(({ path, code }) => [path, code]);
};
/** Whether a JSON pointer names a key of the manifest. */
function hasPath(root: unknown, pointer: string): boolean {
  let value: unknown = root;
  for (const key of pointer.split('/').slice(1)) {
    if (
      typeof value !== 'object' ||
      value === null ||
      !Object.hasOwn(value, key)
    )
      return false;
    value = (value as Record<string, unknown>)[key];
  }
  return true;
}

describe('experimental motion manifest validator', () => {
  it('protects the public manifest from runtime mutation', () => {
    expect(() =>
      (motionManifest.domains.springs as unknown as string[]).push(
        'spring.fake',
      ),
    ).toThrow();
    expect(() => {
      (motionManifest.constraints as { minKeyframes: number }).minKeyframes = 0;
    }).toThrow();
    expect(
      errors({
        version: 2,
        spec: { keyframes: [], timing: 'spring.fake' },
      }),
    ).toEqual([
      ['/spec/keyframes', 'empty'],
      ['/spec/timing', 'invalid_value'],
    ]);
  });

  it('accepts each spring on a spec, and writes nothing into it', () => {
    for (const timing of motionManifest.domains.springs) {
      const input = { version: 2, spec: { ...valid().spec, timing } };
      const result = validateMotionDocument(JSON.parse(JSON.stringify(input)));
      expect(result).toEqual({ valid: true, value: input });
    }
  });

  it('stops before inspecting spec for invalid versions', () => {
    for (const [version, code] of [
      [undefined, 'required'],
      ['2', 'type'],
      [2.5, 'invalid_value'],
      [Infinity, 'invalid_value'],
      [1, 'invalid_value'],
    ] as const) {
      const input = {
        ...(version === undefined ? {} : { version }),
        get spec() {
          throw Error('inspected');
        },
        extra: 1,
      };
      expect(errors(input)).toEqual([
        ['/extra', 'unknown_field'],
        ['/version', code],
      ]);
    }
  });

  it('reports escaped own keys in lexical order and ignores inherited properties', () => {
    const input = JSON.parse(
      '{"version":2,"spec":{"keyframes":[{}],"~a/b":1,"__proto__":1}}',
    );
    expect(errors(input)).toEqual([
      ['/spec/__proto__', 'unknown_field'],
      ['/spec/keyframes/0', 'empty'],
      ['/spec/~0a~1b', 'unknown_field'],
    ]);
    expect(errors(Object.assign(Object.create({ extra: 1 }), valid()))).toEqual(
      [],
    );
  });

  it('rejects unsupported and malformed values without mutating input', () => {
    const input = Object.freeze({
      version: 2,
      spec: Object.freeze({
        keyframes: Object.freeze([Object.freeze({ x: Infinity })]),
        interrupt: 'carry',
        timing: 'spring.fake',
        reduced: null,
      }),
    });
    expect(errors(input)).toEqual([
      ['/spec/interrupt', 'unknown_field'],
      ['/spec/keyframes/0/x', 'invalid_value'],
      ['/spec/reduced', 'type'],
      ['/spec/timing', 'invalid_value'],
    ]);
    expect(errors(null)).toEqual([['', 'type']]);
  });
});

describe('the timing and the delay of a spec in the validator', () => {
  it('accepts a spring or a curve as the timing of a spec', () => {
    expect(
      errors({
        version: 2,
        spec: { keyframes: [{ opacity: 0 }], timing: 'spring.default.spatial' },
      }),
    ).toEqual([]);
    expect(
      errors({
        version: 2,
        spec: {
          keyframes: [{ opacity: 0 }],
          timing: { duration: 'duration.long2', easing: 'easing.standard' },
        },
      }),
    ).toEqual([]);
  });

  it('takes one timing grammar: a curve gives its duration as a token or in milliseconds, its easing as a token or in CSS', () => {
    for (const timing of [
      { duration: 3000, easing: 'easing.linear' },
      { duration: 'duration.long2', easing: 'cubic-bezier(0.3, 0, 0, 1)' },
      { duration: 450, easing: 'ease-out' },
    ])
      expect(
        errors({ version: 2, spec: { keyframes: [{ opacity: 1 }], timing } }),
      ).toEqual([]);
    const withTiming = (timing: unknown) => ({
      version: 2,
      spec: { keyframes: [{ opacity: 1 }], timing },
    });
    expect(
      errors(withTiming({ duration: 0, easing: 'easing.linear' })),
    ).toEqual([['/spec/timing/duration', 'invalid_value']]);
    expect(
      errors(withTiming({ duration: -1, easing: 'easing.linear' })),
    ).toEqual([['/spec/timing/duration', 'invalid_value']]);
    expect(
      errors(withTiming({ duration: '3000', easing: 'easing.linear' })),
    ).toEqual([['/spec/timing/duration', 'invalid_value']]);
    expect(
      errors(withTiming({ duration: true, easing: 'easing.linear' })),
    ).toEqual([['/spec/timing/duration', 'type']]);
    expect(errors(withTiming({ duration: 3000, easing: '' }))).toEqual([
      ['/spec/timing/easing', 'invalid_value'],
    ]);
    expect(
      errors(withTiming({ duration: 3000, easing: 'easing.bounce' })),
    ).toEqual([['/spec/timing/easing', 'invalid_value']]);
    expect(errors(withTiming({ duration: 3000, easing: 1 }))).toEqual([
      ['/spec/timing/easing', 'type'],
    ]);
  });

  it('takes no pause and no reason: the trigger holds a loop, not its definition', () => {
    const withExtra = (extra: Record<string, unknown>) => ({
      version: 2,
      spec: { keyframes: [{ opacity: 1 }], ...extra },
    });
    expect(errors(withExtra({}))).toEqual([]);
    expect(errors(withExtra({ pause: 'control' }))).toEqual([
      ['/spec/pause', 'unknown_field'],
    ]);
    expect(
      errors(
        withExtra({
          pause: 'essential',
          reason: 'Shows that the feed is live.',
        }),
      ),
    ).toEqual([
      ['/spec/pause', 'unknown_field'],
      ['/spec/reason', 'unknown_field'],
    ]);
  });

  it('reports the keyframes of a spec as required or empty, an empty list included', () => {
    expect(
      errors({ version: 2, spec: { timing: 'spring.default.spatial' } }),
    ).toEqual([['/spec/keyframes', 'required']]);
    expect(errors({ version: 2, spec: { keyframes: [] } })).toEqual([
      ['/spec/keyframes', 'empty'],
    ]);
  });

  it('states the timing grammar once, and the forms each API takes by nature', () => {
    expect(json.timing.forms).toEqual({
      spring: { token: 'springs' },
      curve: {
        duration: { token: 'durations', milliseconds: { exclusiveMinimum: 0 } },
        easing: { token: 'easings', css: 'easing-function' },
      },
      free: {
        params: ['stiffness', 'dampingRatio'],
        stiffness: { exclusiveMinimum: 0, maximum: 100000 },
        dampingRatio: { minimum: 0.2, maximum: 1 },
        settle: { withinSeconds: 5, epsilon: 0.001 },
      },
    });
    expect(json.timing.accepts).toEqual({
      motion: ['spring', 'curve', 'free'],
      animateStyle: ['spring', 'curve', 'free'],
      morph: ['spring', 'curve'],
      sequenceStep: ['spring', 'curve', 'free'],
      createSpring: ['spring'],
      gesture: ['spring'],
      value: ['spring', 'none'],
    });
  });

  it('keeps the words of the markup and of the targets as domains, and the springs and durations of the tokens', () => {
    expect(motionManifest.domains.split).toEqual(['chars', 'words', 'lines']);
    expect(motionManifest.domains.axis).toEqual(['block', 'inline']);
    expect(motionManifest.domains.interrupt).toEqual(['carry', 'restart']);
    expect(motionManifest.domains.stagger).toEqual([
      'tight',
      'normal',
      'loose',
    ]);
    expect(motionManifest.domains.origin).toEqual(['first', 'last', 'center']);
    expect(motionManifest.spec.deferred).toEqual(['direction', 'distance']);
  });
});

describe('the reduced forms and the defaults of a spec in the validator', () => {
  const reducedValues = motionManifest.spec.reducedValues;

  it('lists the reduced forms of a spec, and no others', () => {
    expect(reducedValues).toEqual(['fade', 'end', 'start', 'none']);
  });

  it('accepts each render of a spec, and refuses the renders of the others at /spec/reduced', () => {
    for (const reduced of reducedValues)
      expect(
        errors({ version: 2, spec: { keyframes: [{ opacity: 1 }], reduced } }),
      ).toEqual([]);
    for (const reduced of ['instant', 'static', 'neutral', 'frozen'])
      expect(
        errors({ version: 2, spec: { keyframes: [{ opacity: 1 }], reduced } }),
      ).toEqual([['/spec/reduced', 'invalid_value']]);
  });
});

describe('timingIssues', () => {
  const curve = { duration: 300, easing: 'easing.standard' };
  it('checks a timing against the grammar and the forms an API takes, with paths relative to the timing', () => {
    expect(timingIssues('spring.fast.spatial', ['spring', 'curve'])).toEqual(
      [],
    );
    expect(timingIssues(curve, ['spring', 'curve'])).toEqual([]);
    expect(timingIssues('none', ['spring', 'none'])).toEqual([]);
    expect(timingIssues('none', ['spring'])).toEqual([
      { path: '', code: 'invalid_value' },
    ]);
    expect(timingIssues('spring.fast.spatial', ['curve'])).toEqual([
      { path: '', code: 'unsupported' },
    ]);
    expect(timingIssues(curve, ['spring', 'none'])).toEqual([
      { path: '', code: 'unsupported' },
    ]);
    expect(timingIssues(curve, [])).toEqual([
      { path: '', code: 'unsupported' },
    ]);
    expect(timingIssues(3, ['spring', 'curve'])).toEqual([
      { path: '', code: 'type' },
    ]);
    expect(timingIssues({ duration: 300 }, ['curve'])).toEqual([
      { path: '/easing', code: 'required' },
    ]);
    expect(timingIssues({ ...curve, delay: 2 }, ['curve'])).toEqual([
      { path: '/delay', code: 'unknown_field' },
    ]);
  });
});

describe('the manifest of the new model', () => {
  it('is version 2 and lists the built-in triggers with their facts', () => {
    expect(json.version).toBe(2);
    expect(json.triggers.map(({ name }: { name: string }) => name)).toEqual([
      ...BUILT_IN_TRIGGERS,
    ]);
    for (const trigger of json.triggers as {
      name: keyof typeof BUILT_IN_FACTS;
    }[]) {
      const facts: TriggerFacts = BUILT_IN_FACTS[trigger.name];
      expect(trigger).toEqual({
        name: trigger.name,
        contract: facts.contract,
        module: facts.module,
        level: facts.apart === true ? null : facts.level,
        apart: facts.apart === true,
        options: [...facts.options],
        live: [...(facts.live ?? [])],
        reduced: facts.reduced,
        readsTiming: facts.readsTiming,
      });
    }
  });

  it('tells a flight apart, and the triggers that read a timing from the drivers that do not', () => {
    const byName = Object.fromEntries(
      json.triggers.map((trigger: { name: string }) => [trigger.name, trigger]),
    );
    expect(byName.layout).toMatchObject({
      apart: true,
      level: null,
      module: 'core',
      readsTiming: true,
    });
    expect(byName.scroll).toMatchObject({
      apart: false,
      contract: 'driver',
      readsTiming: false,
    });
    expect(byName.pointer.readsTiming).toBe(false);
    expect(byName.loop).toMatchObject({
      contract: 'driver',
      readsTiming: true,
    });
    expect(byName.change.live).toEqual(['watch']);
    expect(byName.loop.live).toEqual(['paused']);
  });

  it('lists the free spring among the timing forms, with the bounds of the model', () => {
    expect(json.timing.forms.free).toEqual({
      params: ['stiffness', 'dampingRatio'],
      stiffness: { exclusiveMinimum: 0, maximum: 100000 },
      dampingRatio: { minimum: 0.2, maximum: 1 },
      settle: { withinSeconds: 5, epsilon: 0.001 },
    });
    expect(json.timing.accepts.motion).toEqual(['spring', 'curve', 'free']);
    expect(json.timing.accepts.createSpring).toEqual(['spring']);
  });

  it('lists the claim levels', () => {
    expect(json.claimLevels).toEqual({ ...CLAIM_LEVELS });
  });

  it('lists the spatial properties', () => {
    expect(json.spatialProperties).toEqual([...SPATIAL_PROPERTIES]);
  });

  it('the runtime manifest lists the triggers, the claim levels, the spatial properties, the spec and the axis properties as the JSON does', () => {
    expect(motionManifest.triggers).toEqual(json.triggers);
    expect(motionManifest.claimLevels).toEqual(json.claimLevels);
    expect(motionManifest.spatialProperties).toEqual(json.spatialProperties);
    expect(motionManifest.spec).toEqual(json.spec);
    expect(motionManifest.axisProperties).toEqual(json.axisProperties);
  });

  it('lists the keys and the reduced forms of a spec', () => {
    expect(motionManifest.spec).toEqual({
      required: ['keyframes'],
      optional: [
        'timing',
        'timingBy',
        'delay',
        'iterations',
        'alternate',
        'reduced',
      ],
      deferred: ['direction', 'distance'],
      reducedValues: ['fade', 'end', 'start', 'none'],
    });
  });

  it('a spec takes each key the manifest lists and no other', () => {
    const { required, optional, reducedValues } = motionManifest.spec;
    const every = {
      keyframes: [{ opacity: 0 }, { opacity: 1 }],
      timing: 'spring.default.spatial',
      timingBy: { opacity: 'spring.default.effects' },
      delay: 0.1,
      iterations: 2,
      alternate: true,
      reduced: 'fade',
    };
    expect(Object.keys(every).sort()).toEqual(
      [...required, ...optional].sort(),
    );
    expect(validateMotionSpec(every)).toEqual([]);
    expect(validateMotionSpec({ ...every, reduced: 'instant' })).toEqual([
      '/spec/reduced: invalid_value',
    ]);
    for (const reduced of reducedValues)
      expect(validateMotionSpec({ ...every, reduced })).toEqual([]);
  });

  it('a spec with a verb is refused with /spec/verb', () => {
    expect(
      errors({
        version: 2,
        spec: { verb: 'appear', keyframes: [{ opacity: 1 }] },
      }),
    ).toEqual([['/spec/verb', 'unknown_field']]);
    expect(
      validateMotionSpec({ keyframes: [{ opacity: 1 }], verb: 'appear' }),
    ).toEqual(['/spec/verb: unknown_field']);
  });

  it('a version 1 document is refused at /version, as an invalid value', () => {
    expect(
      errors({ version: 1, spec: { keyframes: [{ opacity: 1 }] } }),
    ).toEqual([['/version', 'invalid_value']]);
  });

  it('the manifest has none of the removed keys', () => {
    for (const pointer of [
      '/verbs',
      '/defaults',
      '/verbless',
      '/domains/verbs',
      '/domains/supportedVerbs',
      '/domains/refusedVerbs',
      '/domains/visualFields',
      '/domains/deferredVisualFields',
      '/domains/exit',
      '/domains/repeat',
      '/domains/range',
      '/domains/pause',
      '/domains/reduced',
      '/domains/lengthUnits',
    ])
      expect(hasPath(json, pointer), pointer).toBe(false);
    expect(
      Object.keys(json.spec).filter((key) => key.endsWith('Verbs')),
    ).toEqual([]);
    expect(json.spec.required).toEqual(['keyframes']);
  });

  it('lists the lengthUnits in constraints, beside the fields they qualify', () => {
    expect(json.constraints.lengthUnits).toEqual([
      ...motionManifestBase.constraints.lengthUnits,
    ]);
    expect(json.constraints.lengthVisualFields).toEqual(['x', 'y']);
  });

  it('each built-in trigger of BUILT_IN_TRIGGERS has a row in triggers, and no row names another', () => {
    const names = json.triggers.map(({ name }: { name: string }) => name);
    expect(names).toEqual([...BUILT_IN_TRIGGERS]);
    expect(new Set(names).size).toBe(names.length);
  });

  it('lists the four axis properties, and no name of them in reserved', () => {
    const expected = Object.entries(AXIS_PROPERTIES).map(
      ([axis, property]) => ({ axis, ...property }),
    );
    expect(motionManifest.axisProperties).toEqual(expected);
    expect(json.axisProperties).toEqual(expected);
    const reserved = [...json.reserved.names, ...json.reserved.motionNames];
    for (const { name } of expected) {
      expect(reserved).not.toContain(name);
      expect(
        json.reserved.prefixes.some((prefix: string) =>
          name.startsWith(prefix),
        ),
      ).toBe(false);
    }
  });

  it('the runtime manifest holds frozen copies: the tables it reads are not frozen by it', () => {
    expect(Object.isFrozen(motionManifest.claimLevels)).toBe(true);
    expect(motionManifest.claimLevels).not.toBe(CLAIM_LEVELS);
    expect(Object.isFrozen(motionManifest.triggers[0])).toBe(true);
    expect(motionManifest.triggers[0].options).not.toBe(
      BUILT_IN_FACTS.presence.options,
    );
    expect(Object.isFrozen(BUILT_IN_FACTS.presence.options)).toBe(false);
  });

  it('version 2 validates each of the ten presets', () => {
    expect(Object.keys(json.presets).sort()).toEqual(
      Object.values(presetModule)
        .map((ref) => ref.name)
        .sort(),
    );
    for (const [name, spec] of Object.entries(json.presets))
      expect(errors({ version: 2, spec }), name).toEqual([]);
  });

  it('it validates each motion example of the docs', () => {
    const dir = new URL(
      '../../../apps/doc/src/examples/html/',
      import.meta.url,
    );
    const files = readdirSync(dir).filter((file) =>
      /^motion-.*\.html$/.test(file),
    );
    expect(files.length).toBeGreaterThan(0);
    let checked = 0;
    for (const file of files) {
      const source = readFileSync(new URL(file, dir), 'utf8');
      for (const match of source.matchAll(/defineMotion\('([a-z-]+)', \{/g)) {
        const literal = objectLiteralAt(
          source,
          (match.index ?? 0) + match[0].length - 1,
        );
        const spec = new Function(`return (${literal});`)();
        expect(errors({ version: 2, spec }), `${file}: ${match[1]}`).toEqual(
          [],
        );
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(0);
  });
});

/** The object literal that opens at `start`, read to its matching brace: the spec of a `defineMotion` call in an example. */
function objectLiteralAt(source: string, start: number): string {
  let depth = 0;
  for (let index = start; index < source.length; index += 1) {
    const char = source[index];
    if (char === '{') depth += 1;
    else if (char === '}') {
      depth -= 1;
      if (depth === 0) return source.slice(start, index + 1);
    }
  }
  throw new Error('unclosed object literal');
}

describe('a length for x and y', () => {
  const withX = (x: unknown) => ({
    version: 2,
    spec: { keyframes: [{ x }] },
  });
  it('takes a number, or a number with one of the units of the contract', () => {
    for (const x of [
      0,
      -12.5,
      '-50%',
      '10px',
      '1.5rem',
      '.5em',
      '2e1vw',
      '+3ch',
    ])
      expect(validateMotionDocument(withX(x)).valid, String(x)).toBe(true);
  });
  it('refuses any other value, and says what x takes', () => {
    for (const [x, code] of [
      ['50', 'invalid_value'],
      ['10 px', 'invalid_value'],
      ['calc(50% + 2px)', 'invalid_value'],
      ['auto', 'invalid_value'],
      ['10foo', 'invalid_value'],
      ['10PX', 'invalid_value'],
      ['calc(1px)', 'invalid_value'],
      ['1e999px', 'invalid_value'],
      [NaN, 'invalid_value'],
      [true, 'type'],
      [null, 'type'],
    ] as const) {
      const result = validateMotionDocument(withX(x));
      expect(result.valid, String(x)).toBe(false);
      if (result.valid) continue;
      expect(result.errors.map(({ path, code }) => [path, code])).toEqual([
        ['/spec/keyframes/0/x', code],
      ]);
      expect(result.errors[0].message).toContain(
        'x takes a number (px), or a number and one of the units px, %, em',
      );
    }
  });
  it('takes every unit of the contract, with a number', () => {
    for (const unit of motionManifestBase.constraints.lengthUnits)
      expect(validateMotionDocument(withX(`-2.5${unit}`)).valid, unit).toBe(
        true,
      );
  });
  it('takes a percentage with a curve', () => {
    expect(
      validateMotionDocument({
        version: 2,
        spec: {
          keyframes: [{ x: '0%' }, { x: '-50%' }],
          timing: { duration: 20000, easing: 'easing.linear' },
        },
      }),
    ).toEqual({ valid: true, value: expect.anything() });
  });
  it('gives a motion spec the same rule, with the same words', () => {
    expect(
      validateMotionSpec({ keyframes: [{ x: '-50%' }, { x: 0 }] }),
    ).toEqual([]);
    expect(validateMotionSpec({ keyframes: [{ x: 'calc(10px)' }] })).toEqual([
      '/spec/keyframes/0/x: invalid_value: x takes a number (px), or a number and one of the units px, %, em, rem, vw, vh, vmin, vmax, svw, svh, lvw, lvh, dvw, dvh, ch',
    ]);
  });
  it('refuses a function on x or y', () => {
    for (const x of ['var(--a)', 'calc()'] as const)
      expect(validateMotionSpec({ keyframes: [{ x }] })).toEqual([
        expect.stringMatching(
          /^\/spec\/keyframes\/0\/x: invalid_value: x takes a number \(px\)/,
        ),
      ]);
  });
});
