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
