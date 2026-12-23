import { elementRule } from '../rule';
import type { ElementStyle } from '../model';
import { utilityOf } from '../tailwind-class';

const GRID_DISPLAY = /^(?:inline-)?grid$/;
/**
 * A utility that only a real two-dimensional grid needs. `col-span-*` and `row-start-*` are not in the list: they place
 * the element in its parent's grid and say nothing about its own children.
 */
const REAL_GRID_UTILITY = [
  /^grid-cols-(?:[2-9]|\d{2,}|\[.+\]|\(.+\)|subgrid)$/,
  /^grid-rows-(?:[2-9]|\d{2,}|\[.+\]|\(.+\)|subgrid)$/,
  /^auto-(?:cols|rows)-.+$/,
  /^grid-flow-.+$/,
  /^\[grid-.+\]$/,
];
// A grid property of an inline style, in the camelCase of JSX and in the kebab-case of CSS.
const GRID_STYLE_PROPERTY =
  /^(?:grid(?:Template|Auto|Column|Row|Area)|grid-(?:template|auto|column|row|area))/;

/** An inline style that sets a grid property, or that cannot be read, makes the grid a real one. */
function hasGridStyle(style: ElementStyle | null): boolean {
  if (style === null) return false;
  return (
    style.dynamic ||
    style.properties.some((property) => GRID_STYLE_PROPERTY.test(property))
  );
}

/**
 * A grid container that is only one row or one column is a flex container: `grid gap-4` stacks its children,
 * `grid grid-cols-1` too. A grid earns its name with several columns (at any breakpoint), several rows, an explicit
 * template or an auto flow.
 */
export const preferFlex = elementRule('prefer-flex', 'WARN', (element) => {
  const utilities = element.classTokens.map((token) => utilityOf(token.text));
  if (!utilities.some((utility) => GRID_DISPLAY.test(utility))) return null;
  if (
    utilities.some((utility) =>
      REAL_GRID_UTILITY.some((pattern) => pattern.test(utility)),
    )
  )
    return null;
  if (hasGridStyle(element.style)) return null;
  return 'This `grid` has a single row or column (no `grid-cols-*` above one at any breakpoint, no `grid-rows-*`). Use `flex` (`flex-col` for a column).';
});
