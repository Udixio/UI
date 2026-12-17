import { elementClassTokens, utilityOf } from '../class-sources.mjs';

const GRID_DISPLAY = /^(?:inline-)?grid$/;
/**
 * A utility that only a real two-dimensional grid needs. `col-span-*` and `row-start-*` are not in the list:
 * they place the element in its parent's grid and say nothing about its own children.
 */
const REAL_GRID_UTILITY = [
  /^grid-cols-(?:[2-9]|\d{2,}|\[.+\]|\(.+\)|subgrid)$/,
  /^grid-rows-(?:[2-9]|\d{2,}|\[.+\]|\(.+\)|subgrid)$/,
  /^auto-(?:cols|rows)-.+$/,
  /^grid-flow-.+$/,
  /^\[grid-.+\]$/,
];
const GRID_STYLE_KEY = /^grid(?:Template|Auto|Column|Row|Area)/;

/**
 * A grid container that is only one row or one column is a flex container: `grid gap-4` stacks its
 * children, `grid grid-cols-1` too. A grid earns its name with several columns (at any breakpoint),
 * several rows, an explicit template or an auto flow.
 */
export function createPreferFlexRule() {
  return {
    meta: {
      type: 'suggestion',
      docs: {
        description: 'prefer flex over a grid used as a single row or column',
      },
      schema: [],
      messages: {
        preferFlex:
          'This `grid` has a single row or column (no `grid-cols-*` above one at any breakpoint, no `grid-rows-*`). Use `flex` (`flex-col` for a column).',
      },
    },
    create(context) {
      const { sourceCode } = context;

      return {
        JSXOpeningElement(node) {
          const utilities = elementClassTokens(node, sourceCode).map(utilityOf);
          if (!utilities.some((utility) => GRID_DISPLAY.test(utility))) return;
          if (
            utilities.some((utility) =>
              REAL_GRID_UTILITY.some((pattern) => pattern.test(utility)),
            )
          )
            return;
          if (hasGridStyle(node)) return;
          context.report({ node: node.name, messageId: 'preferFlex' });
        },
      };
    },
  };
}

/** An inline `style={{ gridTemplateColumns: ... }}` (or a spread style) makes the grid a real one. */
function hasGridStyle(opening) {
  const style = opening.attributes.find(
    (attribute) =>
      attribute.type === 'JSXAttribute' && attribute.name.name === 'style',
  );
  const expression =
    style?.value?.type === 'JSXExpressionContainer'
      ? style.value.expression
      : null;
  if (expression?.type !== 'ObjectExpression') return Boolean(expression);
  return expression.properties.some(
    (property) =>
      property.type !== 'Property' ||
      property.computed ||
      GRID_STYLE_KEY.test(property.key.name ?? String(property.key.value)),
  );
}
