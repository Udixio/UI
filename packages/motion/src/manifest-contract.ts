// The data of the motion manifest, the contract every module reads. It imports no built-in trigger and no spatial property:
// `manifest.ts` adds those facts, so an entry that reads only the contract loads neither table.
import { curveData } from './curve-data.generated.js';
import { springSettleEpsilon } from './spring-data.generated.js';
import type { CurveTiming, DurationToken, EasingToken } from './tokens.js';
import { MAX_SETTLE_TIME, MAX_STIFFNESS, MIN_DAMPING_RATIO } from './spring.js';

/** Motion names and shared identities are kebab-case. */
export const NAME_PATTERN = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

export function freezeDeep<T>(value: T): T {
  if (value !== null && typeof value === 'object') {
    for (const child of Object.values(value)) freezeDeep(child);
    Object.freeze(value);
  }
  return value;
}

/**
 * The base of the JSON contract: every field but the three facts that the manifest entry adds (`manifest.ts`).
 * The modules that read the contract take this base, so no entry they reach loads the tables of those facts.
 */
export const motionManifestBase = /* @__PURE__ */ buildManifestBase();

/** Builds the base of the manifest: its tables, frozen. */
function buildManifestBase() {
  return freezeDeep({
    version: 2,
    domains: {
      springs: [
        'spring.fast.spatial',
        'spring.fast.effects',
        'spring.default.spatial',
        'spring.default.effects',
        'spring.slow.spatial',
        'spring.slow.effects',
      ],
      durations: Object.keys(curveData.duration).map(
        (key) => `duration.${key}` as DurationToken,
      ),
      easings: Object.keys(curveData.easing).map(
        (key) => `easing.${key}` as EasingToken,
      ),
      // The words that the markup and the targets take: an interruption, a cascade's step and origin, a split, an axis.
      interrupt: ['carry', 'restart'],
      stagger: ['tight', 'normal', 'loose'],
      origin: ['first', 'last', 'center'],
      split: ['chars', 'words', 'lines'],
      axis: ['block', 'inline'],
    },
    // The fields of a keyframe that are shorthands for a transform or a path, written by the engine (`keyframes.ts`).
    shorthands: [
      'x',
      'y',
      'scale',
      'scaleX',
      'scaleY',
      'rotate',
      'draw',
      'along',
    ],
    envelope: { required: ['version', 'spec'] },
    // The keys of a motion spec and the renders a spec takes as its `reduced` option (`reduced-form.ts`).
    spec: {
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
    },
    deferredDomains: {
      direction: { values: ['start', 'end', 'up', 'down'], source: '§8.2.3' },
    },
    constraints: {
      minKeyframes: 1,
      minFrameFields: 1,
      finiteVisualValues: true,
      // The fractions of a shape drawn (`draw`) or travelled along its path (`along`): from 0 to 1.
      fractionVisualFields: ['draw', 'along'],
      // The fields that take a length: a number (px), or a string of a number and one of the units of `lengthUnits`.
      lengthVisualFields: ['x', 'y'],
      // The units a length takes after its number.
      lengthUnits: [
        'px',
        '%',
        'em',
        'rem',
        'vw',
        'vh',
        'vmin',
        'vmax',
        'svw',
        'svh',
        'lvw',
        'lvh',
        'dvw',
        'dvh',
        'ch',
      ],
      // The free spring (`SpringParams`, spec §3.2): a stiffness above 0 and at most its maximum, a damping from its minimum to 1, and a
      // settle within the seconds at the epsilon. The bounds are the ones `spring.ts` enforces (`isValidSpringParams`).
      freeSpring: {
        stiffness: { exclusiveMinimum: 0, maximum: MAX_STIFFNESS },
        dampingRatio: { minimum: MIN_DAMPING_RATIO, maximum: 1 },
        settle: {
          withinSeconds: MAX_SETTLE_TIME,
          epsilon: springSettleEpsilon,
        },
      },
    },
    reserved: {
      names: [
        'enter',
        'exit',
        'in',
        'out',
        'transition',
        'animate',
        'initial',
        'AnimatePresence',
      ],
      // The words a motion name may not take: only `defineMotion` checks this list, so a shared identity or a sequence may.
      motionNames: [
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
      ],
      prefixes: ['view-transition-'],
      exhaustive: false,
      source: '§8.1',
    },
  } as const);
}

export type Domain<K extends keyof typeof motionManifestBase.domains> =
  (typeof motionManifestBase.domains)[K][number];
export type ManifestSpringRef = Domain<'springs'>;
export type ManifestDurationToken = DurationToken;
export type ManifestEasingToken = EasingToken;
export type ManifestCurveTiming = CurveTiming;
export type ManifestReduced =
  (typeof motionManifestBase.spec.reducedValues)[number];
export type ManifestShorthand = (typeof motionManifestBase.shorthands)[number];
export type ManifestLengthUnit =
  (typeof motionManifestBase.constraints.lengthUnits)[number];
export type ManifestLength = `${number}${ManifestLengthUnit}`;
export type ManifestLengthField =
  (typeof motionManifestBase.constraints.lengthVisualFields)[number];
