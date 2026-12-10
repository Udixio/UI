// The manifest entry (`@udixio/motion/manifest`): the contract, with the facts of the built-in triggers, the claim levels and the
// spatial properties. Only this module builds them: the modules that read the contract or the validator do not load them.
import { AXIS_PROPERTIES } from './axis-names.js';
import {
  BUILT_IN_FACTS,
  BUILT_IN_TRIGGERS,
  CLAIM_LEVELS,
  type TriggerFacts,
} from './built-in-triggers.js';
import { freezeDeep, motionManifestBase } from './manifest-contract.js';
import { SPATIAL_PROPERTIES } from './spatial-properties.js';

export {
  type ManifestCurveTiming,
  type ManifestDurationToken,
  type ManifestEasingToken,
  type ManifestReduced,
  type ManifestSpringRef,
  type ManifestShorthand,
  NAME_PATTERN,
} from './manifest-contract.js';
export {
  type MotionDocument,
  type MotionValidationCode,
  type MotionValidationError,
  type MotionValidationResult,
  type TimingForm,
  timingIssues,
  validateMotionDocument,
} from './manifest-validation.js';

/**
 * The built-in triggers of the markup, in the order of `BUILT_IN_TRIGGERS`, each with a copy of its facts: its contract, the module
 * that holds it, its level (null for a flight, which is apart), its options, the live ones, its reduced form and whether it reads a timing.
 */
function builtInTriggers() {
  return BUILT_IN_TRIGGERS.map((name) => {
    const facts: TriggerFacts = BUILT_IN_FACTS[name];
    return {
      name,
      contract: facts.contract,
      module: facts.module,
      level: facts.apart === true ? null : facts.level,
      apart: facts.apart === true,
      options: [...facts.options],
      live: [...(facts.live ?? [])],
      reduced: facts.reduced,
      readsTiming: facts.readsTiming,
    };
  });
}

/** Experimental JSON contract; it does not register or execute motion. */
export const motionManifest = /* @__PURE__ */ buildMotionManifest();

/** Builds the manifest: its base, and the facts of the triggers, the claim levels and the axes. */
function buildMotionManifest() {
  return freezeDeep({
    ...motionManifestBase,
    // The facts of the new model, copied: the runtime reads the tables they come from in their own modules.
    triggers: builtInTriggers(),
    claimLevels: { ...CLAIM_LEVELS },
    spatialProperties: [...SPATIAL_PROPERTIES],
    axisProperties: Object.entries(AXIS_PROPERTIES).map(([axis, property]) => ({
      axis,
      ...property,
    })),
  } as const);
}
