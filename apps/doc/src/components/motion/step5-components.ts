// The components of the step 5c fixture (spec §8, D11): the Snackbar, the Badge, the Menu and the two progress indicators. Shared by the
// React, Angular and Svelte readings, so that the page and the three islands name them the same way. Not a documentation example.

/** A component of the fixture: the figure's `data-step5c` value. */
export type FixtureComponent =
  'snackbar' | 'badge' | 'menu' | 'circular-progress' | 'linear-progress';

/** The component of the fixture, in the order the page shows them. */
export const FIXTURE_COMPONENTS: readonly FixtureComponent[] = [
  'snackbar',
  'badge',
  'menu',
  'circular-progress',
  'linear-progress',
];

/**
 * The author's pair on a Snackbar: a hover that plays on it (`snackbar-lift`, which writes `y`, a channel the Snackbar does not hold)
 * and one that is refused by it (`snackbar-grow`, which writes `scale`, a channel it reserves).
 */
export type AuthorFigure = 'snackbar-lift' | 'snackbar-grow';

/** Each figure of the page: a component, or an author's figure. */
export type FixtureFigure = FixtureComponent | AuthorFigure;

/** The author's figures, shown after the components in each reading. */
export const AUTHOR_FIGURES: readonly AuthorFigure[] = [
  'snackbar-lift',
  'snackbar-grow',
];
