// The validator of a motion document and the timing grammar. It reads the contract (`manifest-contract.ts`), never the facts
// that `manifest.ts` adds.
import type { CurveTiming } from './tokens.js';
import {
  type Domain,
  type ManifestLength,
  type ManifestLengthField,
  type ManifestSpringRef,
  type ManifestVisualField,
  motionManifestBase,
  NAME_PATTERN,
} from './manifest-contract.js';

type FrameValues = {
  [K in ManifestVisualField]: K extends ManifestLengthField
    ? number | ManifestLength
    : number;
};
type Frame = {
  [K in ManifestVisualField]: Required<Pick<FrameValues, K>> &
    Partial<Pick<FrameValues, Exclude<ManifestVisualField, K>>>;
}[ManifestVisualField];

/**
 * A length after its number: one of the units of the contract, and no calc(). Built on first use, so that the module does nothing
 * at its top level.
 */
let lengthRegExp: RegExp | undefined;
function lengthPattern(): RegExp {
  if (lengthRegExp === undefined)
    lengthRegExp = new RegExp(
      '^[+-]?([0-9]+[.]?[0-9]*|[.][0-9]+)([eE][+-]?[0-9]+)?(' +
        motionManifestBase.domains.lengthUnits.join('|') +
        ')$',
    );
  return lengthRegExp;
}

/** What a length field takes, as a refusal names it: a number (px), or a number and one of the units of the contract. */
export function lengthHint(field: string): string {
  return (
    field +
    ' takes a number (px), or a number and one of the units ' +
    motionManifestBase.domains.lengthUnits.join(', ')
  );
}

/** The issue of a length field's value, or undefined when it is one: a finite number, or a string of a number and a unit. */
export function lengthIssueOf(
  value: unknown,
): MotionValidationCode | undefined {
  if (typeof value === 'number')
    return Number.isFinite(value) ? undefined : 'invalid_value';
  if (typeof value !== 'string') return 'type';
  return lengthPattern().test(value) ? undefined : 'invalid_value';
}
type Common = {
  timing?: ManifestSpringRef | CurveTiming;
};
/** The renders a verb takes as its `reduced` option (`spec.reducedValues`). */
type ReducedOf<V extends keyof typeof motionManifestBase.spec.reducedValues> = (typeof motionManifestBase.spec.reducedValues)[V][number];
type Keyed = { keyframes: [Frame, ...Frame[]] };
// Each branch names every option of the spec: the options its verb does not take are typed `never`.
export type MotionDocument = {
  version: typeof motionManifestBase.version;
  spec:
    | (Common &
        Keyed &
        (
          | {
              verb: Extract<Domain<'supportedVerbs'>, 'emphasize'>;
              reduced?: ReducedOf<'emphasize'>;
              interrupt?: Domain<'interrupt'>;
              stagger?: never;
              origin?: never;
              split?: never;
              exit?: never;
              shared?: never;
              repeat?: never;
              axis?: never;
              range?: never;
              pause?: never;
              reason?: never;
            }
          | {
              verb: Extract<Domain<'supportedVerbs'>, 'appear' | 'disappear'>;
              reduced?: ReducedOf<'appear' | 'disappear'>;
              interrupt?: never;
              stagger?: Domain<'stagger'>;
              origin?: Domain<'origin'>;
              split?: Domain<'split'>;
              exit?: Domain<'exit'>;
              shared?: never;
              repeat?: never;
              axis?: never;
              range?: never;
              pause?: never;
              reason?: never;
            }
          | {
              verb: Extract<Domain<'supportedVerbs'>, 'reveal'>;
              reduced?: ReducedOf<'reveal'>;
              interrupt?: never;
              stagger?: Domain<'stagger'>;
              origin?: Domain<'origin'>;
              split?: Domain<'split'>;
              exit?: never;
              shared?: never;
              repeat?: Domain<'repeat'>;
              axis?: Domain<'axis'>;
              range?: never;
              pause?: never;
              reason?: never;
            }
        ))
    | (Omit<Common, 'timing'> &
        Keyed & {
          verb: Extract<Domain<'supportedVerbs'>, 'scrub'>;
          timing?: never;
          reduced?: never;
          interrupt?: never;
          stagger?: never;
          origin?: never;
          split?: never;
          exit?: never;
          shared?: never;
          repeat?: never;
          axis?: Domain<'axis'>;
          range?: Domain<'range'>;
          pause?: never;
          reason?: never;
        })
    | (Omit<Common, 'timing'> &
        Keyed & {
          verb: Extract<Domain<'supportedVerbs'>, 'loop'>;
          timing?: CurveTiming;
          reduced?: never;
          interrupt?: never;
          stagger?: never;
          origin?: never;
          split?: never;
          exit?: never;
          shared?: never;
          repeat?: never;
          axis?: never;
          range?: never;
        } & (
          | { pause: 'control'; reason?: never }
          | { pause: 'essential'; reason: string }
        ))
    | (Common & {
        verb: Extract<Domain<'supportedVerbs'>, 'layout'>;
        keyframes?: readonly [];
        reduced?: never;
        interrupt?: Domain<'interrupt'>;
        stagger?: never;
        origin?: never;
        split?: never;
        exit?: never;
        shared?: string;
        repeat?: never;
        axis?: never;
        range?: never;
        pause?: never;
        reason?: never;
      });
};
export type MotionValidationCode =
  | 'type'
  | 'required'
  | 'unknown_field'
  | 'unsupported'
  | 'invalid_value'
  | 'empty'
  | 'conflict'
  | 'unsupported_version';
export type MotionValidationError = {
  path: string;
  code: MotionValidationCode;
  message: string;
  /** What a refused value takes, for the fields that name it (`lengthHint`). */
  hint?: string;
};
export type MotionValidationResult =
  | { valid: true; value: MotionDocument }
  | { valid: false; errors: MotionValidationError[] };
const has = (obj: object, key: string) =>
  Object.prototype.hasOwnProperty.call(obj, key);
const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const contains = (values: readonly string[], value: string) =>
  values.includes(value);
const pointer = (base: string, key: string) =>
  `${base}/${key.replace(/~/g, '~0').replace(/\//g, '~1')}`;
/** The renders a verb takes as its `reduced` option, or undefined for a verb that takes none (or a value that is not a verb). */
const rendersOf = (verb: unknown): readonly string[] | undefined =>
  typeof verb === 'string' && has(motionManifestBase.spec.reducedValues, verb)
    ? motionManifestBase.spec.reducedValues[verb as keyof typeof motionManifestBase.spec.reducedValues]
    : undefined;
/**
 * A form of the timing grammar: a spring token, a curve (`{ duration, easing }`), or `none` (a value written at once).
 * Each API takes the forms its nature allows (motion-manifest.json, `timing.accepts`).
 */
export type TimingForm = 'spring' | 'curve' | 'none';

/**
 * The issues of a timing, for an API that takes `forms`: one grammar for every API. A spring is a token of
 * `domains.springs`; a curve is `{ duration, easing }`, its duration a token of `domains.durations` or milliseconds above 0,
 * its easing a token of `domains.easings` or a CSS easing function, which the browser judges when it plays. A form the API
 * does not take is `unsupported`. Paths are relative to the timing: `''`, `/duration`, `/easing`.
 * @param timing - The timing, as written.
 * @param forms - The forms the API takes.
 * @returns The issues, empty when the timing is valid.
 */
export function timingIssues(timing: unknown, forms: readonly TimingForm[]): { path: string; code: MotionValidationCode }[] {
  const issues: { path: string; code: MotionValidationCode }[] = [];
  const add = (path: string, code: MotionValidationCode) => issues.push({ path, code });
  const { fields, required, domain } = checks(add);
  const { springs, durations, easings } = motionManifestBase.domains;
  if (typeof timing === 'string') {
    if (!forms.includes('spring') && !forms.includes('none')) add('', 'unsupported');
    else if (timing !== 'none' || !forms.includes('none')) domain(timing, '', forms.includes('spring') ? springs : []);
  } else if (!object(timing)) add('', 'type');
  else if (!forms.includes('curve')) add('', 'unsupported');
  else {
    const keys = ['duration', 'easing'];
    fields(timing, '', keys);
    required(timing, '', keys);
    // Each part is a token of its domain, or a free value: milliseconds above 0, a CSS easing.
    const { duration, easing } = timing;
    if (typeof duration === 'number') {
      if (!(duration > 0 && duration < Infinity)) add('/duration', 'invalid_value');
    } else if (has(timing, 'duration')) domain(duration, '/duration', durations);
    if (has(timing, 'easing') && !(typeof easing === 'string' && easing !== '' && !easing.startsWith('easing.'))) domain(easing, '/easing', easings);
  }
  return issues;
}

/** The checks of a validator that reports its issues through `add`: unknown fields, required fields and domain values. */
function checks(add: (path: string, code: MotionValidationCode) => void) {
  return {
    fields(value: Record<string, unknown>, base: string, allowed: readonly string[], deferred: readonly string[] = []): void {
      for (const key of Object.keys(value)) if (!contains(allowed, key)) add(pointer(base, key), contains(deferred, key) ? 'unsupported' : 'unknown_field');
    },
    required(value: Record<string, unknown>, base: string, keys: readonly string[]): void {
      for (const key of keys) if (!has(value, key)) add(pointer(base, key), 'required');
    },
    domain(value: unknown, path: string, values: readonly string[]): void {
      if (typeof value !== 'string') add(path, 'type');
      else if (!contains(values, value)) add(path, 'invalid_value');
    },
  };
}

/** Validate a parsed JSON value without mutation or default injection. */
export function validateMotionDocument(input: unknown): MotionValidationResult {
  const errors: MotionValidationError[] = [];
  const add = (path: string, code: MotionValidationCode, hint?: string) =>
    errors.push({
      path,
      code,
      message:
        `Motion manifest v${motionManifestBase.version}: ${code}` +
        (hint === undefined ? '' : ': ' + hint),
      ...(hint === undefined ? {} : { hint }),
    });
  const { fields, required, domain } = checks(add);
  if (!object(input)) add('', 'type');
  else {
    fields(input, '', motionManifestBase.envelope.required);
    required(input, '', motionManifestBase.envelope.required);
    let versionValid = false;
    if (has(input, 'version')) {
      const version = input.version;
      if (typeof version !== 'number') add('/version', 'type');
      else if (!Number.isInteger(version)) add('/version', 'invalid_value');
      else if (version !== motionManifestBase.version)
        add('/version', 'unsupported_version');
      else versionValid = true;
    }
    if (versionValid && has(input, 'spec')) {
      const spec = input.spec;
      if (!object(spec)) add('/spec', 'type');
      else {
        fields(
          spec,
          '/spec',
          [...motionManifestBase.spec.required, ...motionManifestBase.spec.optional],
          motionManifestBase.spec.deferred,
        );
        // A layout motion has no keyframes: they may be absent, or present and empty.
        const keyframeless =
          typeof spec.verb === 'string' &&
          contains(motionManifestBase.spec.keyframelessVerbs, spec.verb);
        required(
          spec,
          '/spec',
          motionManifestBase.spec.required.filter(
            key => key !== 'keyframes' || !keyframeless,
          ),
        );
        if (has(spec, 'verb')) {
          if (typeof spec.verb !== 'string') add('/spec/verb', 'type');
          else if (!contains(motionManifestBase.domains.verbs, spec.verb))
            add('/spec/verb', 'invalid_value');
          else if (!contains(motionManifestBase.domains.supportedVerbs, spec.verb))
            add('/spec/verb', 'unsupported');
        }
        if (has(spec, 'keyframes')) {
          if (!Array.isArray(spec.keyframes)) add('/spec/keyframes', 'type');
          else if (keyframeless) {
            if (spec.keyframes.length > 0) add('/spec/keyframes', 'unsupported');
          } else if (
            spec.keyframes.length < motionManifestBase.constraints.minKeyframes
          )
            add('/spec/keyframes', 'empty');
          else
            spec.keyframes.forEach((frame: unknown, index: number) => {
              const path = `/spec/keyframes/${index}`;
              if (!object(frame)) add(path, 'type');
              else {
                const keys = Object.keys(frame);
                if (keys.length < motionManifestBase.constraints.minFrameFields)
                  add(path, 'empty');
                fields(
                  frame,
                  path,
                  motionManifestBase.domains.visualFields,
                  motionManifestBase.domains.deferredVisualFields,
                );
                if (
                  has(frame, 'scale') &&
                  (has(frame, 'scaleX') || has(frame, 'scaleY'))
                )
                  add(path, 'conflict');
                for (const key of keys)
                  if (contains(motionManifestBase.domains.visualFields, key)) {
                    if (
                      contains(
                        motionManifestBase.constraints.lengthVisualFields,
                        key,
                      )
                    ) {
                      const issue = lengthIssueOf(frame[key]);
                      if (issue !== undefined)
                        add(pointer(path, key), issue, lengthHint(key));
                    } else if (typeof frame[key] !== 'number')
                      add(pointer(path, key), 'type');
                    else if (
                      motionManifestBase.constraints.finiteVisualValues &&
                      !Number.isFinite(frame[key])
                    )
                      add(pointer(path, key), 'invalid_value');
                    else if (
                      contains(motionManifestBase.constraints.fractionVisualFields, key) &&
                      (frame[key] < 0 || frame[key] > 1)
                    )
                      add(pointer(path, key), 'invalid_value');
                  }
              }
            });
        }
        // A verb takes the fields listed for it; any other known verb refuses them.
        const verbIs = (verbs: readonly string[]) =>
          typeof spec.verb === 'string' && contains(verbs, spec.verb);
        const verbIsNot = (verbs: readonly string[]) =>
          typeof spec.verb === 'string' && !contains(verbs, spec.verb);
        if (has(spec, 'timing')) {
          // A scroll-driven scrub takes no timing; a loop takes a curve, never a spring.
          const forms: readonly TimingForm[] = verbIs(motionManifestBase.spec.untimedVerbs)
            ? []
            : verbIs(motionManifestBase.spec.curveTimingVerbs)
              ? ['curve']
              : ['spring', 'curve'];
          for (const issue of timingIssues(spec.timing, forms)) add(`/spec/timing${issue.path}`, issue.code);
        }
        // A verb takes the renders listed for it; scrub, loop and layout render as their default under reduced motion.
        if (has(spec, 'reduced')) {
          const renders = rendersOf(spec.verb);
          if (renders === undefined && typeof spec.verb === 'string') add('/spec/reduced', 'unsupported');
          else domain(spec.reduced, '/spec/reduced', renders ?? motionManifestBase.domains.reduced);
        }
        if (has(spec, 'interrupt')) {
          if (
            has(spec, 'verb') &&
            typeof spec.verb === 'string' &&
            !contains(motionManifestBase.spec.interruptVerbs, spec.verb)
          )
            add('/spec/interrupt', 'unsupported');
          else
            domain(
              spec.interrupt,
              '/spec/interrupt',
              motionManifestBase.domains.interrupt,
            );
        }
        // The cascade belongs to presence verbs only; origin without stagger is accepted.
        for (const key of ['stagger', 'origin'] as const)
          if (has(spec, key)) {
            if (
              has(spec, 'verb') &&
              typeof spec.verb === 'string' &&
              !contains(motionManifestBase.spec.staggerVerbs, spec.verb)
            )
              add(`/spec/${key}`, 'unsupported');
            else domain(spec[key], `/spec/${key}`, motionManifestBase.domains[key]);
          }
        // An exit belongs to presence verbs only: it tells how the neighbours of a leaving element move.
        if (has(spec, 'exit')) {
          if (
            has(spec, 'verb') &&
            typeof spec.verb === 'string' &&
            !contains(motionManifestBase.spec.exitVerbs, spec.verb)
          )
            add('/spec/exit', 'unsupported');
          else domain(spec.exit, '/spec/exit', motionManifestBase.domains.exit);
        }
        // A shared identity belongs to layout motions only: the element keeps it while its layout is followed.
        if (has(spec, 'shared')) {
          if (
            has(spec, 'verb') &&
            typeof spec.verb === 'string' &&
            !contains(motionManifestBase.spec.sharedVerbs, spec.verb)
          )
            add('/spec/shared', 'unsupported');
          else if (typeof spec.shared !== 'string') add('/spec/shared', 'type');
          else if (!NAME_PATTERN.test(spec.shared)) add('/spec/shared', 'invalid_value');
        }
        // The split, view, scroll and loop fields: each one is refused by the verbs that do not list it.
        for (const [key, verbs, values] of [
          ['split', motionManifestBase.spec.splitVerbs, motionManifestBase.domains.split],
          ['repeat', motionManifestBase.spec.repeatVerbs, motionManifestBase.domains.repeat],
          ['axis', motionManifestBase.spec.axisVerbs, motionManifestBase.domains.axis],
          ['range', motionManifestBase.spec.rangeVerbs, motionManifestBase.domains.range],
          ['pause', motionManifestBase.spec.pauseVerbs, motionManifestBase.domains.pause],
        ] as const)
          if (has(spec, key)) {
            if (verbIsNot(verbs)) add(`/spec/${key}`, 'unsupported');
            else domain(spec[key], `/spec/${key}`, values);
          }
        // A loop says whether it may be paused: every loop has a pause, and an essential one gives its reason.
        if (verbIs(motionManifestBase.spec.pauseVerbs)) {
          required(spec, '/spec', ['pause']);
          if (spec.pause === 'essential') required(spec, '/spec', ['reason']);
        }
        if (has(spec, 'reason')) {
          if (verbIsNot(motionManifestBase.spec.reasonVerbs)) add('/spec/reason', 'unsupported');
          else if (spec.pause === 'control') add('/spec/reason', 'conflict');
          else if (typeof spec.reason !== 'string') add('/spec/reason', 'type');
          else if (spec.reason.trim() === '') add('/spec/reason', 'empty');
        }
      }
    }
  }
  errors.sort((a, b) =>
    a.path < b.path
      ? -1
      : a.path > b.path
        ? 1
        : a.code < b.code
          ? -1
          : a.code > b.code
            ? 1
            : 0,
  );
  return errors.length
    ? { valid: false, errors }
    : { valid: true, value: input as MotionDocument };
}