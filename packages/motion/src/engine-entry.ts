// The public entry `@udixio/motion/engine`: the engine of the motion model, which the main entry does not hold. The main
// entry loads it with `loadEngine`; evaluating it hands `claimsOf` to the main entry through `engineModule()`.
import { bindAttachment, registerBuiltInTrigger, registerPresenceTrigger } from './attachment.js';
import { claimLegacy, settleClaims } from './claim-bridge.js';
import { claimsOf } from './claims.js';
import { provideEngine } from './feature-loader.js';
import { presenceTrigger } from './triggers/presence.js';

provideEngine({
  claimsOf,
  bindAttachment,
  registerBuiltInTrigger,
  claimLegacy,
  settleClaims,
});
registerPresenceTrigger(presenceTrigger);
export { presenceTrigger } from './triggers/presence.js';
export {
  CLAIM_LEVELS,
  claimsOf,
  compareClaims,
  handBackAim,
} from './claims.js';
export {
  claimExternally,
  claimLegacy,
  externalClaimsOf,
  onExternalClaims,
  registerSettler,
  settleClaims,
} from './claim-bridge.js';
export { holdKeyframe, playPlan, setStateTween, stateTween } from './player.js';
export { NEUTRAL_AXIS_BASE, parseAxisBase, readAxisBase } from './axis-base.js';
export { DRIVER_TIMING, EXIT_SPRING, planTiming } from './timing-plan.js';
export { reducedPlan } from './reduced-form.js';
export {
  SPATIAL_PROPERTIES,
  channelsOf,
  propertyOf,
  toWaapiKeyframes,
} from './keyframes.js';
export { dispatchMotionEnd, dispatchMotionStart } from './events.js';
export {
  registerBuiltInTrigger,
  registerPresenceTrigger,
} from './attachment.js';
export {
  BUILT_IN_TRIGGERS,
  DEFINED_TRIGGER_FACTS,
  RESERVED_TRIGGER_PREFIXES,
  RESERVED_TRIGGER_WORDS,
  defineTrigger,
  onTriggerDefined,
  resolveTrigger,
} from './trigger.js';
export { readMotion } from './read-motion.js';
