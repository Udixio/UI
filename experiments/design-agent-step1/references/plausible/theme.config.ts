import { defineConfig } from '@udixio/tailwind';
import { Variants } from '@udixio/theme';

// Tamis: privacy-first web analytics from an independent team in Lyon.
// The look of a plain, precise instrument: crisp near-white surfaces, one action colour, the numbers do the talking.
export default defineConfig({
  outFile: 'src/udixio.generated.css',

  // Deep teal-green (hue 178, chroma 40, tone 42): sober and trustworthy, one single action colour.
  // The product's own charts should use this hue, so the captures and the page read as one tool.
  sourceColor: '#00705E',

  // Udixio: the library default; its adaptive contrast keeps every pair readable.
  // Vibrant or Expressive would shout over the figures.
  variant: Variants.Udixio,

  // A notch above the Material baseline: figures and small print are read at a glance, often on a phone.
  contrastLevel: 0.3,

  palettes: {
    // Wheat, rotated away from the source hue: kept for the rare data highlight, never for actions or decoration.
    tertiary: ({ sourceColor }) => ({
      hue: sourceColor.rotate(-90).hue,
      chroma: 38,
    }),
    // Neutrals on the source hue at almost no chroma: light mode reads crisp white, dark mode a neutral slate.
    neutral: ({ sourceColor }) => ({
      hue: sourceColor.hue,
      chroma: sourceColor.withChroma(2).chroma,
    }),
  },

  fontFamily: {
    // Public Sans: a plain, neutral grotesque for display and headlines, firm at 600, almost invisible.
    expressive: ['Public Sans', 'Arial', 'sans-serif'],
    // Source Sans 3: open-source, very legible, with tabular figures for prices and statistics.
    neutral: ['Source Sans 3', 'Arial', 'sans-serif'],
  },

  fontStyles: {
    // Display and headlines semibold with tight tracking: short, firm sentences.
    // The home h1 uses display-small below md and display-large from md (see kit/design/components/section.md).
    display: {
      large: { fontSize: 3.5, lineHeight: 3.75, fontWeight: 600, letterSpacing: -0.03 },
      medium: { fontWeight: 600, letterSpacing: -0.02 },
      small: { fontWeight: 600, letterSpacing: -0.02 },
    },
    headline: {
      large: { fontWeight: 600, letterSpacing: -0.01 },
      medium: { fontWeight: 600, letterSpacing: -0.01 },
      small: { fontWeight: 600 },
    },
  },
});
