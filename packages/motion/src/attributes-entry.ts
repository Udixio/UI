// The public entry `@udixio/motion/attributes`: the reading of the trigger attributes of the markup (spec §3.10). The scanner loads it with
// the engine the first time it meets a trigger attribute. Evaluating it hands its functions to the main entry through `attributesModule()`.
import { provideAttributes } from './feature-loader.js';
import { attributeNames, readTriggerAttributes } from './html-attributes.js';

provideAttributes({ attributeNames, readTriggerAttributes });

export {
  attributeNames,
  BUILT_IN_OPTIONS,
  readTriggerAttributes,
} from './html-attributes.js';
export type { ReadOptions, TriggerLookup } from './html-attributes.js';
