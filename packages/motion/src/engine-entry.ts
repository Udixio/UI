// The public entry `@udixio/motion/engine`: the engine of the motion model, which the main entry holds too (spec §3.1). It re-exports
// the values it has always exported, so that a page that imports it gets the same objects as the main entry does.
export { presenceTrigger } from './triggers/presence.js';
export {
  CLAIM_LEVELS,
  claimsOf,
  compareClaims,
  handBackAim,
  settleClaims,
} from './claims.js';
export {
  claimExternally,
  legacyClaimer,
  LEVEL_OF_VERB,
} from './claim-bridge.js';
export { holdKeyframe, playPlan, setStateTween, stateTween } from './player.js';
export { NEUTRAL_AXIS_BASE, parseAxisBase, readAxisBase } from './axis-base.js';
export { AXIS_PROPERTIES } from './axis-names.js';
export type { AxisChannel, AxisProperty, SplitProperty } from './axis-names.js';
export type { ChannelTop } from './channel-split.js';
export { DRIVER_TIMING, EXIT_SPRING, planTiming } from './timing-plan.js';
export { springEasing } from './spring-easing.js';
export { reducedPlan } from './reduced-form.js';
export {
  SPATIAL_PROPERTIES,
  channelsOf,
  propertyOf,
  toWaapiKeyframes,
} from './keyframes.js';
export { dispatchMotionEnd, dispatchMotionStart } from './events.js';
export { attachedViewsOf } from './attached-views.js';
export {
  registerBuiltInTrigger,
  registerBuiltInBinder,
} from './attachment-waiting.js';
export {
  BUILT_IN_FACTS,
  DEFINED_TRIGGER_FACTS,
  RESERVED_TRIGGER_PREFIXES,
  RESERVED_TRIGGER_WORDS,
  defineTrigger,
  definedTriggers,
  onTriggerDefined,
  resolveTrigger,
} from './trigger.js';
export { readMotion } from './read-motion.js';
