import { defineConfig } from '@udixio/tailwind';

export default defineConfig({
  sourceColor: '#5A7D3B',
  palettes: {
    tertiary: () => ({ hue: 45, chroma: 28 }),
    neutral: () => ({ hue: 95, chroma: 6 }),
  },
  fontFamily: {
    expressive: ['Caveat', 'Segoe Print', 'cursive'],
    neutral: ['Figtree', 'system-ui', 'sans-serif'],
  },
  fontStyles: {
    display: {
      large: { fontSize: 4.5, lineHeight: 4.75, fontWeight: 600 },
      medium: { fontSize: 3.75, lineHeight: 4, fontWeight: 600 },
      small: { fontSize: 3, lineHeight: 3.5, fontWeight: 600 },
    },
    headline: {
      large: { fontSize: 2.75, lineHeight: 3.25, fontWeight: 600 },
      medium: { fontSize: 2.25, lineHeight: 2.75, fontWeight: 600 },
      small: { fontSize: 1.875, lineHeight: 2.25, fontWeight: 600 },
    },
  },
  outFile: 'src/udixio.generated.css',
});
