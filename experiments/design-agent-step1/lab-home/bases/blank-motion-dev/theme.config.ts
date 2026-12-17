import { defineConfig } from '@udixio/tailwind';
import { Color } from '@udixio/theme';

export default defineConfig({
  sourceColor: Color.fromHex('#6750A4'),
  outFile: 'src/udixio.generated.css',
});
