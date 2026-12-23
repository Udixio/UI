// The public entry `@udixio/motion/drivers`. The main entry loads it with `loadDrivers` the first time it meets a `scroll`, a `pointer` or a
// `loop`. Evaluating it registers the `scroll` and `pointer` triggers and the `loop` binder with the engine, and makes `driversModule()`
// answer in the main entry.
import {
  registerBuiltInBinder,
  registerBuiltInTrigger,
} from './attachment-waiting.js';
import { provideDrivers } from './feature-loader.js';
import { loopBinder } from './triggers/loop.js';
import { pointerTrigger } from './triggers/pointer.js';
import { scrollTrigger } from './triggers/scroll.js';

registerBuiltInTrigger('scroll', scrollTrigger);
registerBuiltInTrigger('pointer', pointerTrigger);
registerBuiltInBinder('loop', loopBinder);
provideDrivers({});

export { pointerTrigger } from './triggers/pointer.js';
export { scrollTrigger } from './triggers/scroll.js';
export {
  documentScrollPosition,
  documentScrollProgress,
} from './scroll-progress.js';
export type { ScrollAxis } from './scroll-progress.js';
export {
  scrollPositionOf,
  scrollerOf,
  viewGeometry,
} from './scroll-geometry.js';
export {
  parseScrollRange,
  parseViewRange,
  scrollRangeProgress,
  scrollRangeText,
  viewProgress,
  viewRangeText,
} from './scroll-ranges.js';
export type {
  ScrollOffset,
  ViewGeometry,
  ViewOffset,
} from './scroll-ranges.js';
