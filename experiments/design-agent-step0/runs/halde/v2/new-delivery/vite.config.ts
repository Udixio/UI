import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import { vitePlugin } from '@udixio/theme';

export default defineConfig({
  plugins: [tailwindcss(), vitePlugin()],
});
