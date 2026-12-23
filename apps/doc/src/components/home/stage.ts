/** What the opening act (Journey.astro) shares: the size of its words, and how the panel stands in the stage. */

/** One step of the text: as tall as what it says, with room around it so that the next one is already coming in. */
export const block =
  'flex min-h-[62svh] flex-col justify-center py-10 lg:min-h-[70svh] lg:py-16';

/** The size of a headline that is a sentence, and of one that is a single word. */
export const sentence =
  'text-[clamp(2.25rem,10vw,4rem)] lg:text-[clamp(2.5rem,4.5vw,6rem)]';
export const giant =
  'text-[clamp(3.5rem,17vw,7rem)] lg:text-[clamp(4rem,7.6vw,10rem)]';

export const body = 'text-body-large text-pretty lg:text-title-large';

/**
 * The panel stands in the middle of the stage, or at its top on a narrow screen, where the stage is lower than the panel.
 * `data-live-panel` on it lets the visitor use the panel (`panel/panelLook.ts`).
 */
export const slot =
  'pointer-events-none absolute inset-x-0 top-8 bottom-0 flex items-start justify-center lg:top-0 lg:items-center';
