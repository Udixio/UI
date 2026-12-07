// The data of the motion manifest, the contract every module reads. It imports no built-in trigger and no spatial property:
// `manifest.ts` adds those facts, so an entry that reads only the contract loads neither table.
import { curveData } from './curve-data.generated.js';
import type { CurveTiming, DurationToken, EasingToken } from './tokens.js';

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
 * The base of the experimental JSON contract: every field but the three facts that the manifest entry adds (`manifest.ts`).
 * The modules that read the contract take this base, so no entry they reach loads the tables of those facts.
 */
export const motionManifestBase = /* @__PURE__ */ buildManifestBase();

/** Builds the base of the manifest: its tables, frozen. */
function buildManifestBase() {
  return freezeDeep({
    version: 1,
    domains: {
      verbs: [
        'appear',
        'disappear',
        'emphasize',
        'reveal',
        'scrub',
        'loop',
        'layout',
      ],
      supportedVerbs: [
        'appear',
        'disappear',
        'emphasize',
        'reveal',
        'scrub',
        'loop',
        'layout',
      ],
      // The old verbs the new model refuses: a motion that takes one is unread, with the reason of its verb (read-motion.ts).
      refusedVerbs: ['disappear'],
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
      reduced: ['fade', 'instant', 'static', 'neutral', 'frozen'],
      interrupt: ['carry', 'restart'],
      stagger: ['tight', 'normal', 'loose'],
      origin: ['first', 'last', 'center'],
      split: ['chars', 'words', 'lines'],
      exit: ['in-place', 'out-of-flow'],
      repeat: ['once', 'always'],
      axis: ['block', 'inline'],
      range: ['enter', 'cross', 'exit', 'contain'],
      pause: ['control', 'essential'],
      visualFields: [
        'opacity',
        'x',
        'y',
        'scale',
        'scaleX',
        'scaleY',
        'rotate',
        'draw',
        'along',
      ],
      deferredVisualFields: ['color', 'backgroundColor', 'clipPath', 'blur'],
      // The units a length takes after its number: x and y take a number (px), or a number and one of these units.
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
    },
    envelope: { required: ['version', 'spec'] },
    spec: {
      required: ['verb', 'keyframes'],
      optional: [
        'timing',
        'reduced',
        'interrupt',
        'stagger',
        'origin',
        'split',
        'exit',
        'shared',
        'repeat',
        'axis',
        'range',
        'pause',
        'reason',
      ],
      deferred: ['direction', 'distance'],
      interruptVerbs: ['emphasize', 'layout'],
      staggerVerbs: ['appear', 'disappear', 'reveal'],
      splitVerbs: ['appear', 'disappear', 'reveal'],
      exitVerbs: ['appear', 'disappear'],
      // A layout motion takes no keyframes: it may omit them, or give an empty list. Every other verb requires them.
      keyframelessVerbs: ['layout'],
      sharedVerbs: ['layout'],
      repeatVerbs: ['reveal'],
      axisVerbs: ['reveal', 'scrub'],
      rangeVerbs: ['scrub'],
      pauseVerbs: ['loop'],
      reasonVerbs: ['loop'],
      untimedVerbs: ['scrub'],
      curveTimingVerbs: ['loop'],
      // The renders under reduced motion that a verb takes as its `reduced` option, each one a rendering the runtime gives it.
      // A verb not listed takes no `reduced`: under reduced motion it renders as `defaults[verb].reduced`, whatever its definition says.
      reducedValues: {
        appear: ['fade', 'instant'],
        disappear: ['fade', 'instant'],
        emphasize: ['static', 'fade'],
        reveal: ['instant', 'fade'],
      },
    },
    // The keys of a spec without a verb, and the reduced forms its validator reads (`validateVerblessSpec`, `define-motion.ts`).
    verbless: {
      required: ['keyframes'],
      optional: [
        'timing',
        'timingBy',
        'delay',
        'iterations',
        'alternate',
        'reduced',
      ],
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
      // The visual fields that take a length: a number (px), or a string of a number and one of the units of domains.lengthUnits.
      lengthVisualFields: ['x', 'y'],
    },
    // What each verb does when its definition sets no option: the default of each option the verb takes, and the verb's fixed
    // trigger, interruption and render under reduced motion. `reduced` is listed for every verb: `spec.reducedValues` names the
    // renders a definition may set, and the entry here is what a verb that takes none renders.
    defaults: {
      appear: {
        trigger: 'load',
        interrupt: 'carry',
        reduced: 'fade',
        timing: ['spring.default.spatial', 'spring.default.effects'],
      },
      disappear: {
        trigger: 'unmount',
        interrupt: 'carry',
        reduced: 'fade',
        // An exit has one spring: its movement fades with its opacity, so it is over within a frame of the opacity.
        timing: ['spring.default.effects'],
      },
      emphasize: {
        trigger: 'state',
        interrupt: 'restart',
        reduced: 'static',
        timing: ['spring.fast.spatial'],
      },
      reveal: {
        trigger: 'view',
        interrupt: 'restart',
        reduced: 'instant',
        // As an appear motion: a movement on the spatial spring, an opacity on the effects spring.
        timing: ['spring.default.spatial', 'spring.default.effects'],
      },
      scrub: {
        trigger: 'scroll',
        interrupt: 'carry',
        reduced: 'neutral',
        timing: [],
      },
      loop: {
        trigger: 'load',
        interrupt: 'restart',
        reduced: 'frozen',
        // A loop has no spring: its default is the curve, held apart from the spring lists the other verbs read.
        timing: [],
        curve: { duration: 'duration.extraLong4', easing: 'easing.linear' },
        pause: 'required',
      },
      layout: {
        trigger: 'state',
        interrupt: 'carry',
        reduced: 'instant',
        timing: ['spring.default.spatial'],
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
      ],
      prefixes: ['view-transition-'],
      exhaustive: false,
      source: '§8.1',
    },
  } as const);
}

export type Domain<K extends keyof typeof motionManifestBase.domains> =
  (typeof motionManifestBase.domains)[K][number];
export type ManifestVerb = Domain<'verbs'>;
export type ManifestSpringRef = Domain<'springs'>;
export type ManifestDurationToken = DurationToken;
export type ManifestEasingToken = EasingToken;
export type ManifestCurveTiming = CurveTiming;
export type ManifestReduced = Domain<'reduced'>;
export type ManifestVisualField = Domain<'visualFields'>;
export type ManifestLengthUnit = Domain<'lengthUnits'>;
export type ManifestLength = `${number}${ManifestLengthUnit}`;
export type ManifestLengthField =
  (typeof motionManifestBase.constraints.lengthVisualFields)[number];
