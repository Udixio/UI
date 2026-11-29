import type { Channel } from './keyframes.js';

/**
 * The channels that move a layout flight: the two axes of `translate` and of `scale` (spec §3.9). The registry and the layout both
 * read them, and the layout never imports the registry, so the list lives in this module.
 */
export const AXIS_CHANNELS: readonly Channel[] = ['x', 'y', 'scaleX', 'scaleY'];
