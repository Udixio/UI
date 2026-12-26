/// <reference types='vitest' />
import { defineConfig } from 'vite';
import dts from 'vite-plugin-dts';
import * as path from 'path';
import { existsSync, readdirSync, rmSync } from 'node:fs';
import { playwright } from '@vitest/browser-playwright';
import { configDefaults } from 'vitest/config';
import {
  INTERCEPTED_STATUS,
  INTERCEPTION_PROBE,
} from './src/test-utils/interception-probe.js';
import type { Page, Route } from 'playwright';
import type { BrowserCommand } from 'vitest/node';

const browsers = (process.env.MOTION_BROWSERS ?? 'chromium,firefox,webkit')
  .split(',')
  .map((browser) => browser.trim() as 'chromium' | 'firefox' | 'webkit');

// The development checks (`__MOTION_CHECKS__`, see src/build-flags.d.ts). The default build keeps them behind the test that
// reads `process`, which a plain page does not have. The `development` build (`vite build --mode development`) sets them on and
// goes to dist/development, which the `development` export condition of the publish map names.
const CHECKS =
  "(typeof process === 'object' && process.env.NODE_ENV !== 'production')";

/**
 * Empties what this build writes before it writes: the default build empties dist except dist/development, and the development
 * build empties dist/development.
 */
function keepOwnOutput(development: boolean) {
  // Vite runs one build per output format (es, then cjs), each with build start: the folder is emptied by the first of them,
  // before anything is written. Not in the config hook, which tools also run to read the config.
  let emptied = false;
  return {
    name: 'keep-own-output',
    apply: 'build' as const,
    buildStart() {
      if (emptied) return;
      emptied = true;
      const dist = path.join(import.meta.dirname, 'dist');
      if (!existsSync(dist)) return;
      if (development) {
        rmSync(path.join(dist, 'development'), {
          recursive: true,
          force: true,
        });
        return;
      }
      for (const name of readdirSync(dist))
        if (name !== 'development')
          rmSync(path.join(dist, name), { recursive: true, force: true });
    },
  };
}

/**
 * The browser specs whose tests hold a pointer capture with the real mouse. Firefox keeps the capture of a pointer for the whole
 * browser, so while one page holds it, the mouse events Playwright sends to the other pages of the run reach none of them: those specs
 * run in their own group, after the others, each engine with no other page moving the mouse.
 */
const POINTER_CAPTURE_SPECS = ['src/gesture-binding.browser.spec.ts'];

/**
 * The specs that measure the whole page in a trace (main-thread animation frames, compositor layers): the trace counts the frames of
 * every spec file the browser runs at the same time, so they run in their own group, last, each engine with no other page animating.
 */
const PAGE_MEASURE_SPECS = ['src/compositor.browser.spec.ts'];

/** The routes that fail the loads of a module in the browser specs, by pattern: see src/test-utils/module-loads.ts. */
interface WatchedLoads {
  readonly url: RegExp;
  readonly handler: (route: Route) => Promise<void>;
  requests: number;
  failing: number;
}

/**
 * The browser commands that fail the loads of a module: a dynamic import is a request to the dev server, and the route aborts the
 * first requests that match a pattern (or all of them), as a lost network does, and lets the others through.
 */
function moduleLoadCommands() {
  /**
   * The pages whose requests are intercepted. The route that answers the probe of `watchLoads` stays on each of them. With no route
   * left, Chromium stops the interception, and when it starts again a frame may still send a request around it for a moment: a
   * module asked right after a watch starts then loads, unseen by the watch.
   */
  const intercepted = new WeakMap<Page, Promise<unknown>>();
  const intercept = (page: Page) => {
    let started = intercepted.get(page);
    if (started === undefined) {
      started = page.route(new RegExp(INTERCEPTION_PROBE + '$'), (route) =>
        route.fulfill({ status: INTERCEPTED_STATUS }),
      );
      intercepted.set(page, started);
    }
    return started;
  };
  // By session and pattern: the files of a run share these commands, and the files that run at once each have their own page.
  const watched = new Map<string, WatchedLoads>();
  const keyOf = (sessionId: string, pattern: string) =>
    sessionId + ':' + pattern;
  const stop = async (page: Page, sessionId: string, pattern: string) => {
    const key = keyOf(sessionId, pattern);
    const watch = watched.get(key);
    if (watch === undefined) return;
    watched.delete(key);
    await page.unroute(watch.url, watch.handler);
  };
  const watchModuleLoads: BrowserCommand<
    [pattern: string, failFirst: number | 'all']
  > = async ({ page, sessionId }, pattern, failFirst) => {
    await intercept(page);
    await stop(page, sessionId, pattern);
    const url = new RegExp(pattern);
    const watch: WatchedLoads = {
      url,
      requests: 0,
      failing: failFirst === 'all' ? Infinity : failFirst,
      handler: async (route) => {
        watch.requests += 1;
        if (watch.failing > 0) {
          watch.failing -= 1;
          await route.abort();
        } else await route.fallback();
      },
    };
    watched.set(keyOf(sessionId, pattern), watch);
    await page.route(url, watch.handler);
  };
  const moduleLoadRequests: BrowserCommand<[pattern: string]> = (
    { sessionId },
    pattern,
  ) => watched.get(keyOf(sessionId, pattern))?.requests ?? 0;
  const restoreModuleLoads: BrowserCommand<[pattern: string]> = (
    { page, sessionId },
    pattern,
  ) => stop(page, sessionId, pattern);
  return { watchModuleLoads, moduleLoadRequests, restoreModuleLoads };
}

export default defineConfig(({ mode }) => {
  const development = mode === 'development';
  return {
    root: import.meta.dirname,
    cacheDir: '../../node_modules/.vite/packages/motion',
    define: {
      __MOTION_CHECKS__: development ? 'true' : CHECKS,
    },
    plugins: [
      // First, so that its build start runs before the declarations are written.
      keepOwnOutput(development),
      // The development build shares the declarations of the default build: it emits none of its own.
      ...(development
        ? []
        : [
            dts({
              entryRoot: 'src',
              tsconfigPath: path.join(import.meta.dirname, 'tsconfig.lib.json'),
            }),
          ]),
    ],
    // See: https://vite.dev/guide/build.html#library-mode
    build: {
      outDir: development ? './dist/development' : './dist',
      emptyOutDir: false,
      reportCompressedSize: true,
      lib: {
        // Each entry is named by the path of its module under src (`value-entry`, not `value`): with one file per module, a file
        // has one name whichever way a bundler reaches it, and the export map names it so.
        entry: {
          index: 'src/index.ts',
          'axis-split-entry': 'src/axis-split-entry.ts',
          'state-entry': 'src/state-entry.ts',
          'driver-entry': 'src/driver-entry.ts',
          policy: 'src/policy.ts',
          active: 'src/active.ts',
          presets: 'src/presets.ts',
          'preset-specs': 'src/preset-specs.ts',
          layout: 'src/layout.ts',
          'value-entry': 'src/value-entry.ts',
          'sequence-entry': 'src/sequence-entry.ts',
          'gesture-entry': 'src/gesture-entry.ts',
          'text-entry': 'src/text-entry.ts',
          'svg-entry': 'src/svg-entry.ts',
          'animate-entry': 'src/animate-entry.ts',
          'scope-entry': 'src/scope-entry.ts',
          'loaders-entry': 'src/loaders-entry.ts',
          inserted: 'src/inserted.ts',
          'attributes-entry': 'src/attributes-entry.ts',
          manifest: 'src/manifest.ts',
          'providers/waapi': 'src/providers/waapi.ts',
          'providers/animejs': 'src/providers/animejs.ts',
          'testing/index': 'src/testing/index.ts',
        },
        name: '@udixio/motion',
        fileName: (format, entryName) =>
          `${entryName}.${format === 'cjs' ? 'cjs' : 'js'}`,
        formats: ['es' as const, 'cjs' as const],
      },
      rollupOptions: {
        // animejs is the only JS animation engine: a dependency of this package, installed with it, which the bundle does not inline.
        external: ['animejs', 'animejs/svg'],
        output: {
          // One file per module of src, named by its path under src: the sideEffects list of package.json names these files.
          // The root is absolute, so that the names do not depend on the working directory.
          preserveModules: true,
          preserveModulesRoot: path.join(import.meta.dirname, 'src'),
        },
      },
    },
    test: {
      watch: false,
      globals: true,
      passWithNoTests: true,
      projects: [
        {
          test: {
            name: 'unit',
            environment: 'node',
            include: ['src/**/*.spec.ts'],
            exclude: ['**/*.browser.spec.ts'],
            setupFiles: ['scripts/vitest-checks-setup.mjs'],
          },
        },
        {
          test: {
            name: 'browser',
            include: ['src/**/*.browser.spec.ts'],
            setupFiles: [
              'scripts/vitest-browser-setup.mjs',
              'scripts/vitest-checks-setup.mjs',
            ],
            browser: {
              enabled: true,
              provider: playwright(),
              headless: true,
              instances: browsers.flatMap((browser) => [
                {
                  browser,
                  exclude: [
                    ...configDefaults.exclude,
                    ...POINTER_CAPTURE_SPECS,
                    ...PAGE_MEASURE_SPECS,
                  ],
                },
                {
                  browser,
                  name: `browser (${browser}, pointer capture)`,
                  include: POINTER_CAPTURE_SPECS,
                  sequence: { groupOrder: 1 },
                },
                {
                  browser,
                  name: `browser (${browser}, page measures)`,
                  include: PAGE_MEASURE_SPECS,
                  sequence: { groupOrder: 2 },
                },
              ]),
              commands: moduleLoadCommands(),
            },
          },
        },
      ],
      reporters: ['default'],
      coverage: {
        reportsDirectory: './test-output/vitest/coverage',
        provider: 'v8' as const,
      },
    },
  };
});
