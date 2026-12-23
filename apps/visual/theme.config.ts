import { defineConfig } from '@udixio/tailwind';

/** Every character of the examples has a font of the app: one of the system is not the same on another machine. */
const families = [
  'Roboto',
  'Noto Sans Arabic',
  'Noto Sans Symbols 2',
  'sans-serif',
];

export default defineConfig({
  sourceColor: '#6750A4',
  fontFamily: { expressive: families, neutral: families },
  outFile: 'src/udixio.generated.css',
});
