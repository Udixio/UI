import { defineConfig } from '@udixio/tailwind';
import { siteFontFamily } from './src/lib/theme-fonts';

export default defineConfig({
  sourceColor: '#D0BCFE',
  palettes: {
    success: () => ({ chroma: 75, hue: 139 }),
  },
  subThemes: {
    warning: '#ffcc00',
  },
  fontFamily: {
    expressive: [siteFontFamily('expressive'), 'sans-serif'],
    neutral: [siteFontFamily('neutral'), 'sans-serif'],
  },
  outFile: 'src/styles/udixio.generated.css',
});
