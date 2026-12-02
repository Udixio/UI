// The public entry `@udixio/motion/engine`: the engine of the motion model, which the main entry does not hold. The main
// entry loads it with `loadEngine`; evaluating it hands `claimsOf` to the main entry through `engineModule()`.
import {
  attachedViewsOf,
  bindAttachment,
  registerBuiltInTrigger,
  registerPresenceTrigger,
} from './attachment.js';
import { ensureLegacyClaims } from './claim-bridge.js';
import { claimsOf, settleClaims } from './claims.js';
import { provideEngine } from './feature-loader.js';
import { defaultStateTween, setStateTween, stateTween } from './player.js';
import { presenceTrigger } from './triggers/presence.js';
import {
  definedTriggers,
  onTriggerDefined,
  resolveTrigger,
} from './trigger.js';

// The legacy claims made before the engine landed are the registry's from here on: they are taken before the engine's functions are
// provided, so that the runs that waited for the engine see every one of them (spec §5.1). The presence trigger is registered before
// them too: the attachments made before the engine landed bind in those runs, and a presence among them binds at once.
ensureLegacyClaims();
registerPresenceTrigger(presenceTrigger);
provideEngine({
  claimsOf,
  bindAttachment,
  attachedViewsOf,
  registerBuiltInTrigger,
  settleClaims,
  definedTriggers,
  onTriggerDefined,
  resolveTrigger,
  setStateTween,
  stateTween,
  defaultStateTween,
});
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
export {
  attachedViewsOf,
  registerBuiltInTrigger,
  registerPresenceTrigger,
} from './attachment.js';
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
