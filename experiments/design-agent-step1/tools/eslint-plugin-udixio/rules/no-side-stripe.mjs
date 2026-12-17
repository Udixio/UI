import { elementClassTokens, utilityOf } from '../class-sources.mjs';

/** The width, in px, from which a one-side border next to a corner radius is a stripe. */
export const MIN_STRIPE_WIDTH = 2;
/** The width, in px, from which a one-side border on a filled element is a stripe, with or without a radius. */
export const MIN_FILLED_STRIPE_WIDTH = 3;

const SIDE_BORDER = /^border-([lrtbse])(?:-(.+))?$/;
const ARBITRARY_WIDTH = /^\[(\d*\.?\d+)(px|rem|em)?\]$/;
const ROUNDED = /^rounded(?:-(?!none$)|$)/;
const BACKGROUND =
  /^bg-(?!none$|clip-|origin-|position-|repeat|size-|blend-|fixed$|local$|scroll$|linear|radial|conic|gradient|\[(?:length|position|size|url|image):)/;
const PX_PER_REM = 16;
/** Non-width utilities that share the `border-<side>-` prefix: colours and styles. */
const NOT_A_WIDTH = /^(?:solid|dashed|dotted|double|hidden|none)$/;

const EXCEPTION =
  /\{\s*\/\*\s*udixio\/no-side-stripe\s+--\s*[\s\S]*?\*\/\s*\}\s*$/;
const BLOCK_EXCEPTION = /\/\*\s*udixio\/no-side-stripe\s+--\s*[\s\S]*?\*\/\s*$/;
const LINE_EXCEPTION = /\/\/\s*udixio\/no-side-stripe\s+--\s*.*?\n\s*$/;

/**
 * The width in px of a one-side border utility, or null when the utility is not one.
 * `border-l` is 1px, `border-l-4` is 4px, `border-l-[3px]` is 3px; `border-l-primary` is a colour.
 */
function sideBorderWidth(utility) {
  const match = SIDE_BORDER.exec(utility);
  if (!match) return null;
  const value = match[2];
  if (value === undefined) return 1;
  if (/^\d+$/.test(value)) return Number(value);
  const arbitrary = ARBITRARY_WIDTH.exec(value);
  if (arbitrary) {
    const amount = Number(arbitrary[1]);
    return arbitrary[2] === 'rem' || arbitrary[2] === 'em'
      ? amount * PX_PER_REM
      : amount;
  }
  if (NOT_A_WIDTH.test(value)) return null;
  return null;
}

/**
 * The "side-stripe card": a thick border on one side, usually with rounded corners, to colour-code a
 * block. It flags a one-side border of ${MIN_STRIPE_WIDTH}px or more on an element that also has a corner
 * radius, and one of ${MIN_FILLED_STRIPE_WIDTH}px or more on any element that has a background colour class.
 * A comment `udixio/no-side-stripe -- reason` right before the element turns the rule off for it.
 */
export function createNoSideStripeRule() {
  return {
    meta: {
      type: 'suggestion',
      docs: {
        description:
          'forbid a thick one-side border combined with a radius or a background (the side-stripe card)',
      },
      schema: [],
      messages: {
        sideStripe:
          'One-side thick border on a card reads as AI-generated: show the category with a fill, an icon or a label instead.',
      },
    },
    create(context) {
      const { sourceCode } = context;

      return {
        JSXOpeningElement(node) {
          const utilities = elementClassTokens(node, sourceCode).map(utilityOf);
          const widths = utilities
            .map(sideBorderWidth)
            .filter((width) => width !== null);
          if (widths.length === 0) return;
          const widest = Math.max(...widths);
          const rounded = utilities.some((utility) => ROUNDED.test(utility));
          const filled = utilities.some((utility) => BACKGROUND.test(utility));
          const isStripe =
            (rounded && widest >= MIN_STRIPE_WIDTH) ||
            (filled && widest >= MIN_FILLED_STRIPE_WIDTH);
          if (!isStripe) return;
          const preceding = sourceCode.text.slice(0, node.range[0]);
          if (
            [EXCEPTION, BLOCK_EXCEPTION, LINE_EXCEPTION].some((pattern) =>
              pattern.test(preceding),
            )
          )
            return;
          context.report({ node: node.name, messageId: 'sideStripe' });
        },
      };
    },
  };
}
