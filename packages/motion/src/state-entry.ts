// The public entry `@udixio/motion/states`: `press()`, the two state triggers `hover` and `press`, and the spring of held states. The main
// entry loads it with `loadStates` the first time it meets a `hover` or a `press`, after the engine. Evaluating it hands `press` to the main
// entry through `statesModule()`, and registers the two triggers with the engine, and the spring as the default state tween: at once when the
// engine has evaluated, else when it does. It imports no module of the engine, so that the engine stays in `dist/engine.js`.
import {
  engineModule,
  loadEngine,
  provideStates,
  whenEngine,
} from './feature-loader.js';
import { press } from './press.js';
import { springStateTween } from './state-tween.js';
import { hoverTrigger } from './triggers/hover.js';
import { pressTrigger } from './triggers/press.js';

/** Registers the two state triggers with the engine, which binds each one at the level its name gives. */
function registerTriggers(): void {
  const engine = engineModule();
  engine?.registerBuiltInTrigger('hover', hoverTrigger);
  engine?.registerBuiltInTrigger('press', pressTrigger);
}

/** Gives the spring to the engine as the default state tween: a tween the page set, or null, is kept whichever comes first. */
function installSpring(): void {
  engineModule()?.defaultStateTween(springStateTween);
}

provideStates({ press });
whenEngine(registerTriggers);
whenEngine(installSpring);
// A failed load of the engine is reported by the attachment that asked for it, in development: this entry stays silent, so that the
// failure is reported once, and the next load that succeeds still registers the triggers.
void loadEngine().catch(() => undefined);

export { press } from './press.js';
export type { PressOptions, PressStart } from './press.js';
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
