// The public entry `@udixio/motion/states`: the three state triggers `hover`, `focus` and `press`, and the spring of held states. The
// main entry loads it with `loadStates` the first time it meets one of them. Evaluating it registers the three triggers with the
// engine, gives the spring as the default state tween, and hands `press` to the main entry through `statesModule()`.
import { registerBuiltInTrigger } from './attachment-waiting.js';
import { provideStates } from './feature-loader.js';
import { defaultStateTween } from './player.js';
import { press } from './press.js';
import { springStateTween } from './state-tween.js';
import { focusTrigger } from './triggers/focus.js';
import { hoverTrigger } from './triggers/hover.js';
import { pressTrigger } from './triggers/press.js';

provideStates({ press });
registerBuiltInTrigger('hover', hoverTrigger);
registerBuiltInTrigger('focus', focusTrigger);
registerBuiltInTrigger('press', pressTrigger);
defaultStateTween(springStateTween);

export { focusTrigger } from './triggers/focus.js';
export { hoverTrigger } from './triggers/hover.js';
export { pressTrigger } from './triggers/press.js';
export {
  SPRING_PROPERTIES,
  SPRING_TOLERANCES,
  readSpringValue,
  springEndsOf,
  springStateTween,
  startVelocities,
} from './state-tween.js';
export type {
  ComponentSpring,
  SpringEnd,
  SpringEnds,
  SpringProperty,
  SpringValue,
} from './state-tween.js';
export {
  MAX_SAMPLED_SCALE,
  MIN_SAMPLED_SCALE,
  MIN_SAMPLES,
  SAMPLES_PER_SECOND,
  sampleSpring,
  springSampleCount,
} from './spring-samples.js';
export { springOffset, springSettleTime, springVelocity } from './spring.js';
export type { SpringParams } from './spring.js';
