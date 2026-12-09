// The public entry `@udixio/motion/text`: the splitting of an element's text into pieces, which the main entry does not hold.
// The main entry loads it with `loadText`, the first time a text is split; evaluating it hands the functions to the main entry.
import { provideText } from './feature-loader.js';
import { getSplit, splitText } from './text.js';

provideText({ splitText, getSplit });
export { getSplit, splitText } from './text.js';
export type { SplitBy, TextSplit } from './text.js';
