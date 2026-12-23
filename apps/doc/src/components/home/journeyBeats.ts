/**
 * The timeline of the home page's pinned scene, in screens of scroll counted from the moment the stage is pinned. The page
 * writes a beat on each element that follows the scroll (`data-journey-beat`), and `journey.ts` turns it into a range in px.
 */
export type Beat = readonly [from: number, to: number];

/** How long the stage stays pinned, in screens. The frame is one screen taller: the stage's own. */
export const JOURNEY_SCREENS = 8.8;

export const JOURNEY = {
  /** The full stop of the headline grows until it is the background. */
  flood: [0, 0.75],
  /** The panel crosses the screen with it, waits while the roles rise, and goes back to its place. */
  traveller: [0, 2.2],
  paletteCopy: [0.6, 1.95],
  /** The first role rises here, and each one after it a little later. */
  roles: [0.65, 1.15],
  /** The other mode is wiped over the whole stage, then off it. */
  modeWipe: [1.15, 1.8],
  /** The settings of the theme file, each one uncovered over the previous one. The five variants follow each other faster. */
  tonalSpot: [2.2, 2.45],
  neutral: [2.52, 2.77],
  vibrant: [2.84, 3.09],
  expressive: [3.16, 3.41],
  udixio: [3.48, 3.73],
  brand: [4, 4.3],
  subTheme: [4.7, 5],
  standard: [5.4, 5.65],
  contrast: [5.75, 6],
  file: [6.35, 6.65],
  react: [7.05, 7.3],
  angular: [7.6, 7.85],
  svelte: [8.15, 8.4],
} as const satisfies Record<string, Beat>;

/** Where each scene rests: the page scrolls there when the keyboard's focus enters the scene. */
export const JOURNEY_RESTS = {
  hero: 0,
  file: 6.85,
  react: 7.45,
  angular: 8,
  svelte: 8.6,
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
