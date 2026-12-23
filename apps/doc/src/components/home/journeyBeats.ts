/**
 * The timeline of the home page's pinned scene, in screens of scroll counted from the moment the stage is pinned. The page
 * writes a beat on each element that follows the scroll (`data-journey-beat`), and `journey.ts` turns it into a range in px.
 */
export type Beat = readonly [from: number, to: number];

/** How long the stage stays pinned, in screens. The frame is one screen taller: the stage's own. */
export const JOURNEY_SCREENS = 12;

export const JOURNEY = {
  /** The full stop of the headline grows until it is the background. */
  flood: [0, 0.9],
  /** The panel crosses the screen with it, waits while the roles rise, and goes back to its place. */
  traveller: [0, 2.7],
  paletteCopy: [0.72, 2.3],
  /** The first role rises here, and each one after it a little later. */
  roles: [0.8, 1.35],
  /** The other mode is wiped over the whole stage, then off it. */
  modeWipe: [1.35, 2.15],
  /** The settings of the theme file, each one uncovered over the previous one. The five variants follow each other faster. */
  tonalSpot: [2.7, 3],
  neutral: [3.1, 3.4],
  vibrant: [3.5, 3.8],
  expressive: [3.9, 4.2],
  udixio: [4.3, 4.6],
  brand: [5, 5.35],
  subTheme: [6, 6.35],
  standard: [7, 7.3],
  contrast: [7.45, 7.75],
  file: [8.35, 8.7],
  react: [9.45, 9.8],
  angular: [10.3, 10.65],
  svelte: [11.15, 11.5],
} as const satisfies Record<string, Beat>;

/** Where each scene rests: the page scrolls there when the keyboard's focus enters the scene. */
export const JOURNEY_RESTS = {
  hero: 0,
  file: 9.05,
  react: 10.05,
  angular: 10.9,
  svelte: 11.75,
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
