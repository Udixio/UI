/** One row of an options table: the option, what values it takes, its default (none when it has none), and what it does. */
export type OptionRow = {
  name: string;
  values: string;
  default?: string;
  description: string;
};

/** The row of `shared`, the key a shared element takes: it is read beside the options of a layout. */
export const sharedOptionRow: OptionRow = {
  name: 'shared',
  values: 'a key, as a string',
  description:
    'The key that makes the elements bearing it one thing for the eye, such as a thumbnail and the detail it opens.',
};

/** The options of a layout trigger, as the Options tables of the layout pages show them. */
export const layoutOptionRows: OptionRow[] = [
  {
    name: 'timing',
    values: 'spring.* · { duration, easing }',
    default: 'spring.default.spatial',
    description:
      'The spring or the curve the move plays on. Without it, the move plays on the default spatial spring.',
  },
  {
    name: 'watch',
    values: 'a value, as it changes with the style',
    description:
      'The value that changes with an inline style, which the layout does not observe. A change of it compares the layout at once, and flies the element if its box has moved.',
  },
  {
    name: 'interrupt',
    values: 'carry · restart',
    default: 'carry',
    description:
      'What a new move does during a move: carry keeps its velocity and continues from where it is, restart begins again from the first frame.',
  },
];
