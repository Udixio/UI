import { defineConfig } from '@playwright/test';
import { frameworks, type Framework } from './tests/frameworks';

const PORT = 4317;

/**
 * One set of reference images, written by React (the reference adapter) and read by the three frameworks: an Angular or
 * Svelte component that no longer looks like the React one fails, as a component that no longer looks like itself does.
 */
export default defineConfig<{ framework: Framework }>({
  testDir: 'tests',
  outputDir: 'results',
  snapshotPathTemplate: 'references/{arg}{ext}',
  // Only `pnpm references` writes an image: a missing one is a failure, not a new reference.
  updateSnapshots: 'none',
  fullyParallel: true,
  workers: 4,
  forbidOnly: Boolean(process.env['CI']),
  reporter: [
    [process.env['CI'] ? 'dot' : 'line'],
    ['html', { outputFolder: 'report', open: 'never' }],
  ],
  expect: {
    toHaveScreenshot: { threshold: 0.02, maxDiffPixels: 0 },
  },
  use: {
    actionTimeout: 5_000,
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 720, height: 560 },
    locale: 'en-US',
    timezoneId: 'UTC',
    contextOptions: { reducedMotion: 'reduce' },
    launchOptions: {
      executablePath: process.env['VISUAL_CHROMIUM'],
      args: [
        // The same glyphs on every Linux machine, whatever its font settings.
        '--font-render-hinting=none',
        '--disable-lcd-text',
        // The same edges in every run: an area is drawn whole, never patched, and without the shortcuts of one processor.
        '--disable-partial-raster',
        '--disable-skia-runtime-opts',
      ],
    },
  },
  projects: frameworks.map((framework) => ({
    name: framework,
    use: { framework },
  })),
  webServer: {
    command: `pnpm exec vite build --logLevel error && pnpm exec vite preview --port ${PORT} --strictPort`,
    port: PORT,
    timeout: 120_000,
  },
});
