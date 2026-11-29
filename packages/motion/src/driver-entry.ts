// The public entry `@udixio/motion/drivers`. The main entry loads it with `loadDrivers` the first time it meets a `scroll`, after
// the engine; evaluating it makes `driversModule()` answer in the main entry.
import { provideDrivers } from './feature-loader.js';

provideDrivers({});
