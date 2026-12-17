import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import { vitePlugin } from '@udixio/theme';
import { udixioChanges } from '@udixio/design-check/vite';

export default defineConfig({
  plugins: [tailwindcss(), vitePlugin(), udixioChanges()],
});
