// The public entry `@udixio/motion/drivers`. The main entry loads it with `loadDrivers` the first time it meets a `scroll`, after the
// engine. Evaluating it registers the `scroll` trigger with the engine, and makes `driversModule()` answer in the main entry.
import {
  engineModule,
  loadEngine,
  provideDrivers,
  whenEngine,
} from './feature-loader.js';
import { scrollTrigger } from './triggers/scroll.js';

/** Registers the `scroll` trigger with the engine, which binds the attachments that name it. */
function register(): void {
  engineModule()?.registerBuiltInTrigger('scroll', scrollTrigger);
}

// Through the engine's API, never by an import of its modules: a static import would cut them out of the engine's chunk (spec §6.5).
whenEngine(register);
// A failed load of the engine is reported by the attachment that asked for it, in development: this entry stays silent, so that the
// failure is reported once, and the next load that succeeds still registers the trigger.
void loadEngine().catch(() => undefined);
provideDrivers({});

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
