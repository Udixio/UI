/** `Props`, and the names that only `Other` has: given with a value, they are refused. */
type WithNamesOf<Props, Other> = Props & {
  [Name in Exclude<keyof Other, keyof Props>]?: undefined;
};

/**
 * The props of a component that renders one element or another, such as a button or a link: those of `First`, or those of `Second`.
 *
 * Both sides have the same names, because Svelte reads the names of the props of each component (`keyof Props`). For a union, TypeScript
 * intersects the names of its sides: two different sets of a few hundred attributes each are "too complex to represent" (TS2590).
 */
export type EitherProps<First, Second> =
  WithNamesOf<First, Second> | WithNamesOf<Second, First>;
