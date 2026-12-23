import { resolve } from 'node:path';
import type { Page } from 'playwright';
import { build } from 'vite';

/** The controller fixtures a browser spec can load: their entry module and the global their exports are put on. */
const fixtures = {
  slider: {
    entry: '../../../core/src/lib/dom/slider.ts',
    global: 'SliderController',
  },
  switch: {
    entry: '../../../core/src/lib/dom/switch.ts',
    global: 'SwitchController',
  },
  progress: {
    entry: './progress-controller-entry.ts',
    global: 'ProgressControllers',
  },
} as const;

export type ControllerName = keyof typeof fixtures;

/** A controller bundled as ES modules: the files of its chunks by name, and the one its page starts from. */
export interface ControllerBundle {
  readonly entry: string;
  readonly global: string;
  readonly files: ReadonlyMap<string, string>;
}

/** The fixtures run the controllers as a production build does. */
const NODE_ENV = 'production';

/** The origin the chunks of a bundle are served from, in the page only (Playwright routes it, nothing listens). */
const ORIGIN = 'http://controller-fixture.test';
/** The module that loads the entry chunk and puts its exports on the global of the fixture. */
const INSTALL = 'install.js';

/**
 * Bundle the actual controller for use in a browser fixture. The bundle is split as a production build splits it: the
 * lazy features of `@udixio/motion` (the layout engine, the axis split) stay chunks of their own that the page loads on
 * first use, so a spec runs the controller as a site does.
 */
export async function bundleController(
  name: ControllerName,
): Promise<ControllerBundle> {
  const fixture = fixtures[name];
  const result = await build({
    configFile: false,
    logLevel: 'error',
    define: {
      'process.env.NODE_ENV': JSON.stringify(NODE_ENV),
      // The motion sources read their development checks from a build flag (packages/motion/src/build-flags.d.ts): off
      // in production, as the published build turns them off.
      __MOTION_CHECKS__: JSON.stringify(NODE_ENV !== 'production'),
    },
    resolve: { conditions: ['development'] },
    build: {
      write: false,
      minify: false,
      lib: {
        entry: resolve(__dirname, fixture.entry),
        formats: ['es'],
        fileName: name,
      },
    },
  });
  const output = Array.isArray(result) ? result[0] : result;
  if (!('output' in output)) throw new Error(`${name} bundle is a watcher`);
  const files = new Map<string, string>();
  let entry: string | undefined;
  for (const item of output.output) {
    if (item.type !== 'chunk') continue;
    files.set(item.fileName, item.code);
    if (item.isEntry) entry = item.fileName;
  }
  if (entry === undefined) throw new Error(`${name} bundle missing`);
  return { entry, global: fixture.global, files };
}

/**
 * Put the readings of `dom/testing/animated-style.ts` on `window.AnimatedStyle` (spec §6.3): the page reads the motions and
 * the kept frames of an element through the same functions the core specs use. The module is bundled as a classic script.
 */
export async function installAnimatedStyle(page: Page): Promise<void> {
  const result = await build({
    configFile: false,
    logLevel: 'error',
    build: {
      write: false,
      minify: false,
      lib: {
        entry: resolve(
          __dirname,
          '../../../core/src/lib/dom/testing/animated-style.ts',
        ),
        formats: ['iife'],
        name: 'AnimatedStyle',
        fileName: 'animated-style',
      },
    },
  });
  const output = Array.isArray(result) ? result[0] : result;
  if (!('output' in output))
    throw new Error('animated-style bundle is a watcher');
  for (const item of output.output) {
    if (item.type !== 'chunk') continue;
    await page.addScriptTag({ content: item.code });
    return;
  }
  throw new Error('animated-style bundle missing');
}

/**
 * Load a bundled controller into a page: its chunks are served on a fixture origin, and the exports of its entry are on
 * `window[bundle.global]` when this resolves.
 */
export async function installController(
  page: Page,
  bundle: ControllerBundle,
): Promise<void> {
  const install = `import * as controller from './${bundle.entry}';\nwindow[${JSON.stringify(bundle.global)}] = controller;\n`;
  await page.route(`${ORIGIN}/**`, (route) => {
    const file = new URL(route.request().url()).pathname.slice(1);
    const body = file === INSTALL ? install : bundle.files.get(file);
    if (body === undefined) return route.fulfill({ status: 404 });
    // The page is about:blank (setContent): a module from another origin is fetched in CORS mode.
    return route.fulfill({
      contentType: 'text/javascript',
      headers: { 'Access-Control-Allow-Origin': '*' },
      body,
    });
  });
  // A module script loads when it and the modules it imports have run.
  await page.addScriptTag({ url: `${ORIGIN}/${INSTALL}`, type: 'module' });
}
