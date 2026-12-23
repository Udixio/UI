/**
 * The timeline of the home page's pinned scene, in screens of scroll counted from the moment the stage is pinned. The page
 * writes a beat on each element that follows the scroll (`data-journey-beat`), and `journey.ts` turns it into a range in px.
 */
export type Beat = readonly [from: number, to: number];

/** How long the stage stays pinned, in screens. The frame is one screen taller: the stage's own. */
export const JOURNEY_SCREENS = 6.6;

export const JOURNEY = {
  /** The full stop of the headline grows until it is the background. */
  flood: [0, 0.6],
  /** The panel crosses the screen with it, waits while the roles rise, and goes back to its place. */
  traveller: [0, 1.75],
  paletteCopy: [0.45, 1.55],
  /** The first role rises here, and each one after it a little later. */
  roles: [0.5, 0.95],
  /** The other mode is wiped over the whole stage, then off it. */
  modeWipe: [0.9, 1.45],
  /** The settings of the theme file, each one uncovered over the previous one. */
  neutral: [1.75, 1.95],
  expressive: [2.2, 2.4],
  udixio: [2.65, 2.85],
  brand: [3.15, 3.4],
  file: [3.75, 4],
  react: [4.45, 4.7],
  angular: [5.15, 5.4],
  svelte: [5.85, 6.1],
} as const satisfies Record<string, Beat>;

/** Where each scene rests: the page scrolls there when the keyboard's focus enters the scene. */
export const JOURNEY_RESTS = {
  hero: 0,
  file: 4.2,
  react: 4.9,
  angular: 5.6,
  svelte: 6.35,
} as const;

/** The beat of the role at `index`, among `count` roles that rise one after the other. */
export function roleBeat(index: number, count: number): Beat {
  const [from, to] = JOURNEY.roles;
  const rise = 0.3;
  const start = from + ((to - from - rise + 0.3) * index) / (count - 1);
  return [start, start + rise];
}

/** A beat as its attribute. */
export const beat = ([from, to]: Beat): string => `${from} ${to}`;
