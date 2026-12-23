import type { LintRule } from '../rule';
import { noImportantTailwindClasses } from './no-important-tailwind-classes';
import { noInteractionBackgroundClasses } from './no-interaction-background-classes';
import { noNativeButtons } from './no-native-buttons';
import { noRepeatedEyebrow } from './no-repeated-eyebrow';
import { noSideStripe } from './no-side-stripe';
import { noTailwindClasses } from './no-tailwind-classes';
import { noTextStyleClasses } from './no-text-style-classes';
import { preferFlex } from './prefer-flex';

/** The rules of the design system. What the design agent must not do, the linter tells it instead of prose. */
export const RULES: readonly LintRule[] = [
  noTailwindClasses, // colours are the theme's tokens: no palette, no arbitrary value, no opacity suffix
  noTextStyleClasses, // text uses text-<role>-<size> and the theme's text colours, no raw font utility
  noInteractionBackgroundClasses, // hover, focus and active backgrounds go through StateLayer
  noSideStripe, // no thick one-side border on a rounded or filled card
  noImportantTailwindClasses, // no ! modifier
  noNativeButtons, // Button / IconButton instead of <button>
  preferFlex, // a grid with one row or one column is a flex
  noRepeatedEyebrow, // at most two uppercase tracked labels per file
];
