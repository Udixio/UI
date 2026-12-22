import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { vitePlugin } from '@udixio/theme';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [
    vitePlugin(),
    tailwindcss(),
    sveltekit({ adapter: adapter({ out: 'dist' }) }),
  ],
});
