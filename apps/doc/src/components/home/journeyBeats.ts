/**
 * The timeline of the home page's pinned scene, in screens of scroll counted from the moment the stage is pinned. The page
 * writes a beat on each element that follows the scroll (`data-journey-beat`), and `journey.ts` turns it into a range in px.
 */
export type Beat = readonly [from: number, to: number];

/** How long the stage stays pinned, in screens. The frame is one screen taller: the stage's own. */
export const JOURNEY_SCREENS = 5.6;

export const JOURNEY = {
  /** The full stop of the headline grows until it is the background. */
  flood: [0, 0.9],
  /** The panel crosses the screen with it, waits while the roles rise, and goes back to its place. */
  traveller: [0, 2.7],
  paletteCopy: [0.72, 2.2],
  /** The first role rises here, and each one after it a little later. */
  roles: [0.8, 1.35],
  /** The other mode is wiped over the panel, then off it. */
  modeWipe: [1.3, 2.35],
  react: [2.75, 3.2],
  angular: [3.75, 4.2],
  svelte: [4.75, 5.2],
} as const satisfies Record<string, Beat>;

/** Where each scene rests: the page scrolls there when the keyboard's focus enters the scene. */
export const JOURNEY_RESTS = {
  hero: 0,
  react: 3.4,
  angular: 4.4,
  svelte: 5.4,
} as const;

/** The beat of the role at `index`, among `count` roles that rise one after the other. */
export function roleBeat(index: number, count: number): Beat {
  const [from, to] = JOURNEY.roles;
  const rise = 0.35;
  const start = from + ((to - from - rise + 0.3) * index) / (count - 1);
  return [start, start + rise];
}

/** A beat as its attribute. */
export const beat = ([from, to]: Beat): string => `${from} ${to}`;
