/**
 * The brand is square and flat: every Udixio component that draws a corner or
 * a shadow gets these, on each part that paints one.
 */
export const flatButton = {
  shape: 'squared',
  shapeFeedback: 'none',
  size: 'xSmall',
} as const;

export const flatButtonParts = {
  button: 'rounded-none shadow-none',
  stateLayer: 'rounded-none',
} as const;
