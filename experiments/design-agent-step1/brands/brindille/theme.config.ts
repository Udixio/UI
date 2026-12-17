import { defineConfig } from '@udixio/tailwind';
import { Variants } from '@udixio/theme';

export default defineConfig({
  // A leaf green with a little yellow in it (hue 133, chroma 38, mid tone): a living plant, not a clinical mint.
  sourceColor: '#5F7F3E',
  // Udixio follows the source's own chroma (a gentle 38) and derives soft secondaries and near-grey neutrals: calm by construction, nothing shouts.
  variant: Variants.Udixio,
  // A notch above the Material standard: read one-handed, standing, in morning light, without turning harsh.
  contrastLevel: 0.25,
  outFile: 'src/udixio.generated.css',

  palettes: {
    // Terracotta, the colour of the pot, 90 degrees round the wheel from the leaf: the warm accent for "today" and "late", so a late task is never red.
    tertiary: ({ sourceColor }) => ({
      hue: sourceColor.rotate(-90).hue,
      chroma: sourceColor.chroma * 0.95,
    }),
    // Cream paper instead of cold grey: surfaces lean 40 degrees towards yellow, with just enough chroma to feel warm.
    neutral: ({ sourceColor }) => ({
      hue: sourceColor.rotate(-40).hue,
      chroma: sourceColor.chroma * 0.16,
    }),
  },

  fontFamily: {
    // Soft serif with a human hand, for the few big words (display and headline).
    expressive: ['Fraunces', 'Georgia', 'serif'],
    // Open, friendly humanist sans, easy to read small on a phone, for everything else.
    neutral: ['Nunito Sans', 'system-ui', 'sans-serif'],
  },
});
