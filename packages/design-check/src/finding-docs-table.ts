// The docs page that explains each kind of finding, as a path of the documentation (docs <path> reads it, see docs.ts).
// A command prints a "see" line for the page of each kind it found that has one here; a kind with no page is left out
// rather than given a guess. Each path is a page of apps/doc: finding-docs.test.ts checks that it exists.
export const FINDING_DOCS: Readonly<Record<string, string>> = {
  'theme-error-like': 'theme/advanced/palettes',
  'theme-palette': 'theme/advanced/palettes',
  'theme-palette-token': 'theme/advanced/palettes',
  contrast: 'theme/colors',
  'pixel-contrast': 'theme/colors',
  'pure-black-card': 'theme/colors',
  'no-tailwind-classes': 'theme/colors',
  'no-text-style-classes': 'theme/typography',
  'tab-height-jump': 'components/tabs',
  'offscreen-tab': 'components/tabs',
  'no-native-buttons': 'components/button',
  'abrupt-reversal': 'motion/tokens',
  'fast-motion': 'motion/tokens',
  'long-running': 'motion/tokens',
};
