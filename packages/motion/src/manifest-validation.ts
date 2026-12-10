// The validator of a motion document and the timing grammar. It reads the contract (`manifest-contract.ts`), never the facts
// that `manifest.ts` adds. A document holds one motion spec: the one model has no verb to tell its kinds apart.
import type { CurveTiming } from './tokens.js';
import {
  type ManifestLength,
  type ManifestReduced,
  type ManifestShorthand,
  type ManifestSpringRef,
  motionManifestBase,
} from './manifest-contract.js';
import { lengthNumberOf } from './length.js';
import {
  isSpringParams,
  isValidSpringParams,
  type SpringParams,
} from './spring.js';

/** A keyframe as a document writes it: a shorthand or a CSS property, a number, or a string; x and y take a length too. */
export type MotionFrame = Partial<
  Record<ManifestShorthand, number | ManifestLength>
> & {
  offset?: number;
  [property: string]: number | string | undefined;
};

/** The spec of a motion document: its keyframes, and its timing, timingBy, delay, iterations, alternate and reduced form. */
export type MotionSpecDocument = {
  keyframes: MotionFrame | [MotionFrame, ...MotionFrame[]];
  timing?: ManifestSpringRef | CurveTiming | SpringParams;
  timingBy?: Partial<
    Record<string, ManifestSpringRef | CurveTiming | SpringParams>
  >;
  delay?: number;
  iterations?: number;
  alternate?: boolean;
  reduced?: ManifestReduced;
};

/** A motion document, as the contract writes it. */
export type MotionDocument = {
  version: typeof motionManifestBase.version;
  spec: MotionSpecDocument;
};

/** What a length field takes, as a refusal names it: a number (px), or a number and one of the units of the contract. */
export function lengthHint(field: string): string {
  return (
    field +
    ' takes a number (px), or a number and one of the units ' +
    motionManifestBase.constraints.lengthUnits.join(', ')
  );
}

/** The issue of a length field's value, or undefined when it is one: a finite number, or a string of a number and a unit. */
export function lengthIssueOf(
  value: unknown,
): MotionValidationCode | undefined {
  if (typeof value === 'number')
    return Number.isFinite(value) ? undefined : 'invalid_value';
  if (typeof value !== 'string') return 'type';
  return lengthNumberOf(value) === undefined ? 'invalid_value' : undefined;
}

export type MotionValidationCode =
  | 'type'
  | 'required'
  | 'unknown_field'
  | 'unsupported'
  | 'invalid_value'
  | 'empty'
  | 'conflict';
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

/**
 * A form of the timing grammar: a spring token, a curve (`{ duration, easing }`), a free spring (`{ stiffness, dampingRatio }`), or
 * `none` (a value written at once).
 * Each API takes the forms its nature allows (motion-manifest.json, `timing.accepts`).
 */
export type TimingForm = 'spring' | 'curve' | 'free' | 'none';

/**
 * The issues of a timing, for an API that takes `forms`: one grammar for every API. A spring is a token of
 * `domains.springs`; a curve is `{ duration, easing }`, its duration a token of `domains.durations` or milliseconds above 0,
 * its easing a token of `domains.easings` or a CSS easing function, which the browser judges when it plays. A form the API
 * does not take is `unsupported`. A free spring is an object of `stiffness` and `dampingRatio` that `isValidSpringParams` accepts,
 * so it settles within the bounds of `constraints.freeSpring`. Paths are relative to the timing: `''`, `/duration`, `/easing`, `/stiffness`.
 * @param timing - The timing, as written.
 * @param forms - The forms the API takes.
 * @returns The issues, empty when the timing is valid.
 */
export function timingIssues(
  timing: unknown,
  forms: readonly TimingForm[],
): { path: string; code: MotionValidationCode }[] {
  const issues: { path: string; code: MotionValidationCode }[] = [];
  const add = (path: string, code: MotionValidationCode) =>
    issues.push({ path, code });
  const { fields, required, domain } = checks(add);
  const { springs, durations, easings } = motionManifestBase.domains;
  if (typeof timing === 'string') {
    if (!forms.includes('spring') && !forms.includes('none'))
      add('', 'unsupported');
    else if (timing !== 'none' || !forms.includes('none'))
      domain(timing, '', forms.includes('spring') ? springs : []);
  } else if (!object(timing)) add('', 'type');
  else if (isSpringParams(timing)) {
    if (!forms.includes('free')) add('', 'unsupported');
    else freeSpringIssues(timing, add);
  } else if (!forms.includes('curve')) add('', 'unsupported');
  else {
    const keys = ['duration', 'easing'];
    fields(timing, '', keys);
    required(timing, '', keys);
    // Each part is a token of its domain, or a free value: milliseconds above 0, a CSS easing.
    const { duration, easing } = timing;
    if (typeof duration === 'number') {
      if (!(duration > 0 && duration < Infinity))
        add('/duration', 'invalid_value');
    } else if (has(timing, 'duration'))
      domain(duration, '/duration', durations);
    if (
      has(timing, 'easing') &&
      !(
        typeof easing === 'string' &&
        easing !== '' &&
        !easing.startsWith('easing.')
      )
    )
      domain(easing, '/easing', easings);
  }
  return issues;
}

/** The issues of a free spring: `stiffness` and `dampingRatio` are both required, and no other key is written; the pair is one the model plays. */
function freeSpringIssues(
  params: Record<string, unknown> & SpringParams,
  add: (path: string, code: MotionValidationCode) => void,
): void {
  const keys = ['stiffness', 'dampingRatio'];
  const { fields, required } = checks(add);
  fields(params, '', keys);
  required(params, '', keys);
  if (keys.every((key) => has(params, key)) && !isValidSpringParams(params))
    add('', 'invalid_value');
}

/** The checks of a validator that reports its issues through `add`: unknown fields, required fields and domain values. */
function checks(add: (path: string, code: MotionValidationCode) => void) {
  return {
    fields(
      value: Record<string, unknown>,
      base: string,
      allowed: readonly string[],
      deferred: readonly string[] = [],
    ): void {
      for (const key of Object.keys(value))
        if (!contains(allowed, key))
          add(
            pointer(base, key),
            contains(deferred, key) ? 'unsupported' : 'unknown_field',
          );
    },
    required(
      value: Record<string, unknown>,
      base: string,
      keys: readonly string[],
    ): void {
      for (const key of keys)
        if (!has(value, key)) add(pointer(base, key), 'required');
    },
    domain(value: unknown, path: string, values: readonly string[]): void {
      if (typeof value !== 'string') add(path, 'type');
      else if (!contains(values, value)) add(path, 'invalid_value');
    },
  };
}

type Add = (path: string, code: MotionValidationCode, hint?: string) => void;

/** The issues of one keyframe at `path`: its fields, each one a shorthand, a CSS property, or a length for x and y. */
function frameIssues(frame: unknown, path: string, add: Add): void {
  if (!object(frame)) return add(path, 'type');
  const keys = Object.keys(frame);
  if (keys.length < motionManifestBase.constraints.minFrameFields)
    add(path, 'empty');
  const { fractionVisualFields, lengthVisualFields } =
    motionManifestBase.constraints;
  for (const key of keys) {
    const value = frame[key];
    const at = pointer(path, key);
    if (key === 'offset') {
      if (typeof value !== 'number') add(at, 'type');
      else if (!(value >= 0 && value <= 1)) add(at, 'invalid_value');
    } else if (contains(lengthVisualFields, key)) {
      const issue = lengthIssueOf(value);
      if (issue !== undefined) add(at, issue, lengthHint(key));
    } else if (contains(fractionVisualFields, key)) {
      if (typeof value !== 'number') add(at, 'type');
      else if (!(value >= 0 && value <= 1)) add(at, 'invalid_value');
    } else if (typeof value === 'number') {
      if (
        motionManifestBase.constraints.finiteVisualValues &&
        !Number.isFinite(value)
      )
        add(at, 'invalid_value');
    } else if (typeof value !== 'string') add(at, 'type');
  }
  if (has(frame, 'scale') && (has(frame, 'scaleX') || has(frame, 'scaleY')))
    add(path, 'conflict');
}

/** The issues of the keyframes of a spec: a frame, or a list of them, at least one. */
function keyframesIssues(keyframes: unknown, add: Add): void {
  if (object(keyframes)) frameIssues(keyframes, '/spec/keyframes', add);
  else if (!Array.isArray(keyframes)) add('/spec/keyframes', 'type');
  else if (keyframes.length < motionManifestBase.constraints.minKeyframes)
    add('/spec/keyframes', 'empty');
  else
    keyframes.forEach((frame: unknown, index: number) =>
      frameIssues(frame, `/spec/keyframes/${index}`, add),
    );
}

/** The issues of a timing of a spec at `path`: a spring token, a curve, or a free spring, as `timingIssues` reads them. */
function timingAt(timing: unknown, path: string, add: Add): void {
  for (const issue of timingIssues(timing, ['spring', 'curve', 'free']))
    add(`${path}${issue.path}`, issue.code);
}

/** The issues of a spec's own fields: its timing, timingBy, delay, iterations, alternate and reduced form. */
function specFieldIssues(spec: Record<string, unknown>, add: Add): void {
  if (has(spec, 'timing')) timingAt(spec.timing, '/spec/timing', add);
  if (has(spec, 'timingBy')) {
    const { timingBy } = spec;
    if (!object(timingBy)) add('/spec/timingBy', 'type');
    else
      for (const key of Object.keys(timingBy))
        timingAt(timingBy[key], pointer('/spec/timingBy', key), add);
  }
  if (has(spec, 'delay')) {
    const { delay } = spec;
    if (typeof delay !== 'number') add('/spec/delay', 'type');
    else if (!(Number.isFinite(delay) && delay >= 0))
      add('/spec/delay', 'invalid_value');
  }
  if (has(spec, 'iterations')) {
    const { iterations } = spec;
    if (typeof iterations !== 'number') add('/spec/iterations', 'type');
    else if (!Number.isInteger(iterations) || iterations <= 0)
      add('/spec/iterations', 'invalid_value');
  }
  if (has(spec, 'alternate') && typeof spec.alternate !== 'boolean')
    add('/spec/alternate', 'type');
  if (has(spec, 'reduced'))
    checks(add).domain(
      spec.reduced,
      '/spec/reduced',
      motionManifestBase.spec.reducedValues,
    );
}

/** Validate a parsed JSON value without mutation or default injection. */
export function validateMotionDocument(input: unknown): MotionValidationResult {
  const errors: MotionValidationError[] = [];
  const add: Add = (path, code, hint) =>
    errors.push({
      path,
      code,
      message:
        `Motion manifest v${motionManifestBase.version}: ${code}` +
        (hint === undefined ? '' : ': ' + hint),
      ...(hint === undefined ? {} : { hint }),
    });
  const { fields, required } = checks(add);
  if (!object(input)) add('', 'type');
  else {
    fields(input, '', motionManifestBase.envelope.required);
    required(input, '', motionManifestBase.envelope.required);
    let versionValid = false;
    if (has(input, 'version')) {
      const version = input.version;
      if (typeof version !== 'number') add('/version', 'type');
      else if (version !== motionManifestBase.version)
        add('/version', 'invalid_value');
      else versionValid = true;
    }
    if (versionValid && has(input, 'spec')) {
      const spec = input.spec;
      if (!object(spec)) add('/spec', 'type');
      else {
        fields(
          spec,
          '/spec',
          [
            ...motionManifestBase.spec.required,
            ...motionManifestBase.spec.optional,
          ],
          motionManifestBase.spec.deferred,
        );
        required(spec, '/spec', motionManifestBase.spec.required);
        if (has(spec, 'keyframes')) keyframesIssues(spec.keyframes, add);
        specFieldIssues(spec, add);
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
