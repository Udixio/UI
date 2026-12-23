import { defineConfig } from '@udixio/tailwind';

export default defineConfig({
  sourceColor: '#1F3A93',
  contrastLevel: 0.5,
  palettes: {
    neutral: () => ({ hue: 90, chroma: 5 }),
    tertiary: () => ({ hue: 75, chroma: 70 }),
    error: () => ({ hue: 28, chroma: 100 }),
  },
  responsiveBreakPoints: { lg: 1 },
  fontStyles: {
    display: {
      large: {
        fontSize: 3.5,
        lineHeight: 3.75,
        fontWeight: 700,
        letterSpacing: 0,
      },
      medium: {
        fontSize: 2.75,
        lineHeight: 3,
        fontWeight: 700,
        letterSpacing: 0,
      },
      small: {
        fontSize: 2.25,
        lineHeight: 2.5,
        fontWeight: 700,
        letterSpacing: 0,
      },
    },
    headline: {
      large: {
        fontSize: 2,
        lineHeight: 2.25,
        fontWeight: 700,
        letterSpacing: 0,
      },
      medium: {
        fontSize: 1.5,
        lineHeight: 1.75,
        fontWeight: 700,
        letterSpacing: 0,
      },
      small: {
        fontSize: 1.25,
        lineHeight: 1.5,
        fontWeight: 700,
        letterSpacing: 0,
      },
    },
    title: {
      large: {
        fontSize: 1.125,
        lineHeight: 1.5,
        fontWeight: 700,
        letterSpacing: 0,
      },
      medium: {
        fontSize: 0.9375,
        lineHeight: 1.25,
        fontWeight: 700,
        letterSpacing: 0,
      },
      small: {
        fontSize: 0.8125,
        lineHeight: 1.125,
        fontWeight: 700,
        letterSpacing: 0,
      },
    },
    label: {
      large: {
        fontSize: 0.875,
        lineHeight: 1.125,
        fontWeight: 500,
        letterSpacing: 0,
      },
      medium: {
        fontSize: 0.75,
        lineHeight: 1,
        fontWeight: 500,
        letterSpacing: 0,
      },
      small: {
        fontSize: 0.6875,
        lineHeight: 1,
        fontWeight: 500,
        letterSpacing: 0,
      },
    },
    body: {
      large: { fontSize: 1, lineHeight: 1.375, letterSpacing: 0 },
      medium: { fontSize: 0.875, lineHeight: 1.125, letterSpacing: 0 },
      small: { fontSize: 0.75, lineHeight: 1, letterSpacing: 0 },
    },
  },
  fontFamily: {
    expressive: ['IBM Plex Mono', 'ui-monospace', 'monospace'],
    neutral: ['IBM Plex Sans Condensed', 'system-ui', 'sans-serif'],
  },
  outFile: 'src/udixio.generated.css',
});
