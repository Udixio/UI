import { defineConfig } from '@udixio/tailwind';
import { Color } from '@udixio/theme';

export default defineConfig({
  sourceColor: Color.fromHex('#5146D9'),
  outFile: 'src/udixio.generated.css',
});
