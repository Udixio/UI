import { beat, type Beat } from './journeyBeats';

/** What the scenes of the pinned stage (Journey.astro) share: where things stand, and how they follow the scroll. */

/** The motion of an element of the scene: the document's scroll plays it over its beat. */
export const scrolled = (motion: string, range: Beat) => ({
  'data-motion-scroll': motion,
  'data-motion-scroll-track': 'container',
  'data-motion-scroll-container': 'html',
  'data-journey-beat': beat(range),
});

export const scene =
  'absolute inset-0 motion-reduce:relative motion-reduce:min-h-svh [@media(scripting:none)]:relative [@media(scripting:none)]:min-h-svh';

/** A scene that covers the previous ones when the scroll uncovers it. */
export const covered =
  'overflow-clip [clip-path:inset(100%_0_0_0)] motion-reduce:[clip-path:none] [@media(scripting:none)]:[clip-path:none]';

/**
 * Where the panel stands: on the right of the stage, or at its bottom edge on a narrow screen. Every scene shares it.
 * The frame never catches the pointer: it is wider than the panel drawn on a small laptop, and would cover the words. `data-live-panel` on
 * it lets the visitor use the panel (`panel/panelLook.ts`).
 */
export const slot =
  'pointer-events-none absolute top-[46%] left-1/2 -translate-x-1/2 lg:top-1/2 lg:right-[7%] lg:left-auto lg:translate-x-0 lg:-translate-y-1/2';

export const words =
  'relative px-6 pt-10 lg:absolute lg:inset-y-0 lg:left-0 lg:flex lg:flex-col lg:justify-center lg:pl-[6%] lg:pt-0';

/** The size of a headline that is a sentence, and of one that is a single word. */
export const sentence =
  'text-[clamp(2.25rem,10vw,4rem)] lg:text-[clamp(3rem,min(5vw,9.5svh),6.5rem)]';
export const giant =
  'text-[clamp(3.5rem,17vw,7rem)] lg:text-[clamp(5rem,min(8.4vw,16svh),11rem)]';
