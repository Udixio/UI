// The public entry `@udixio/motion/states`, which holds `press()`. The main entry loads it with `loadStates` the first time it
// meets a `hover` or a `press`, after the engine; evaluating it hands `press` to the main entry through `statesModule()`.
import { provideStates } from './feature-loader.js';
import { press } from './press.js';

provideStates({ press });
export { press } from './press.js';
export type { PressStart } from './press.js';
