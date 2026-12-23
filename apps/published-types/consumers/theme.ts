import { defineConfig } from '@udixio/tailwind';
import udixioVite from '@udixio/tailwind/vite';
import * as theme from '@udixio/theme';
import { esbuildPlugin, webpackPlugin } from '@udixio/theme';
import rollupPlugin from '@udixio/theme/rollup';
import vitePlugin from '@udixio/theme/vite';
import type { UserConfig } from 'vite';

export const config = defineConfig({
  sourceColor: '#6750A4',
  // One role, one size, one property: the rest keeps its default.
  fontStyles: { headline: { medium: { fontWeight: 600 } } },
});
export const vite: UserConfig = { plugins: [vitePlugin(), udixioVite()] };
export { esbuildPlugin, rollupPlugin, theme, webpackPlugin };
