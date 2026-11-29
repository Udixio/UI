// The measures of spec §7.5 (motion slice, step 3/8): the interrupted hover of the three candidates of spec §9.2 (A: the registry's own
// path; B and C: the fixture tweens), the first frames of a scroll motion while the drivers entry loads (cold, then warm), and the scale
// in a cascade and in a sequence. Each measure runs in a fresh page of the package's Vite server, in Chromium, Firefox and WebKit in
// series. The figures are observational: there are no thresholds, and no CPU throttling, since these measures show the shape of motion.
import { writeFile } from 'node:fs/promises';
import { loadavg } from 'node:os';
import { fileURLToPath } from 'node:url';
import { chromium, firefox, webkit } from 'playwright';
import { createServer } from 'vite';

const BROWSERS = { chromium, firefox, webkit };
const USAGE =
  'Usage: node bench/step3-run.mjs [--browser chromium|firefox|webkit]. Without a filter, the three browsers run in series and bench/step3-report.json is written. With a filter, only that browser runs, its results are printed, and the report is left untouched.';
const VIEWPORT = { width: 1280, height: 720 };
const LOAD_TIMEOUT_MS = 60000;
const CANDIDATES = ['A', 'B', 'C'];
const SPRINGS = ['default', 'fast'];
const SCALES = [0.5, 1, 4];
/** The scroll measure runs with the native timelines of the browser, and with them removed, as the package's cold test removes them. */
const SCROLL_MODES = {
  native: undefined,
  measure: () => {
    window.ViewTimeline = undefined;
    window.ScrollTimeline = undefined;
  },
};

const packageRoot = fileURLToPath(new URL('..', import.meta.url));
const repositoryRoot = fileURLToPath(new URL('../../../', import.meta.url));

/** The `--browser` filter, given as `--browser <name>` or `--browser=<name>`; undefined without it. */
function browserFilterOf(argv) {
  let filter;
  for (let index = 0; index < argv.length; index++) {
    const match = /^--browser(?:=(.*))?$/.exec(argv[index]);
    if (!match)
      throw new Error('Unknown argument "' + argv[index] + '". ' + USAGE);
    const value = match[1] ?? argv[++index];
    if (!Object.hasOwn(BROWSERS, value))
      throw new Error('Unknown browser "' + value + '". ' + USAGE);
    filter = value;
  }
  return filter;
}

/** One measure in a fresh page: `init` runs before the page's own scripts, and `call` names the page's function, given `input`. */
async function measure(browser, url, { init, call, input }) {
  const context = await browser.newContext({
    viewport: VIEWPORT,
    reducedMotion: 'no-preference',
  });
  try {
    if (init !== undefined) await context.addInitScript(init);
    const page = await context.newPage();
    await page.goto(url);
    await page.waitForFunction(
      () => typeof window.runHover === 'function',
      undefined,
      { timeout: LOAD_TIMEOUT_MS },
    );
    return await page.evaluate(
      ([name, value]) => window[name](value),
      [call, input],
    );
  } finally {
    await context.close();
  }
}

/** Every measure of one browser, in order. The first measure loads the page once, so that Vite optimises its dependencies first. */
async function measureBrowser(name, browser, url) {
  await measure(browser, url, { call: 'runCascade', input: { scale: 1 } });
  const hover = {};
  for (const spring of SPRINGS) {
    hover[spring] = {};
    for (const candidate of CANDIDATES) {
      hover[spring][candidate] = await measure(browser, url, {
        call: 'runHover',
        input: { candidate, spring },
      });
    }
  }
  const scroll = {};
  for (const [mode, init] of Object.entries(SCROLL_MODES)) {
    scroll[mode] = {
      cold: await measure(browser, url, {
        init,
        call: 'runScroll',
        input: { warm: false },
      }),
      warm: await measure(browser, url, {
        init,
        call: 'runScroll',
        input: { warm: true },
      }),
    };
  }
  const cascade = {};
  const sequence = {};
  for (const scale of SCALES) {
    cascade['scale' + scale] = await measure(browser, url, {
      call: 'runCascade',
      input: { scale },
    });
    sequence['scale' + scale] = await measure(browser, url, {
      call: 'runSequence',
      input: { scale },
    });
  }
  return {
    browser: name,
    version: browser.version(),
    hover,
    scroll,
    cascade,
    sequence,
  };
}

const filter = browserFilterOf(process.argv.slice(2));
const names = filter === undefined ? Object.keys(BROWSERS) : [filter];
const loadStart = loadavg()[0];
// anime.js is pre-bundled before the first page, so that no reload interrupts a measure.
const server = await createServer({
  root: packageRoot,
  configFile: false,
  server: { host: '127.0.0.1', port: 0, fs: { allow: [repositoryRoot] } },
  // The development checks are off, as in the default build for a page (its `process` check is false there).
  define: { __MOTION_CHECKS__: 'false' },
  optimizeDeps: { include: ['animejs'] },
});
try {
  await server.listen();
  const url =
    'http://127.0.0.1:' +
    server.httpServer.address().port +
    '/bench/step3-page.html';
  const browsers = [];
  for (const name of names) {
    const browser = await BROWSERS[name].launch({ headless: true });
    try {
      browsers.push(await measureBrowser(name, browser, url));
    } finally {
      await browser.close();
    }
  }
  if (filter !== undefined) {
    console.log(JSON.stringify(browsers, null, 2));
  } else {
    const report = {
      generatedAt: new Date().toISOString(),
      loadAverage: { start: loadStart, end: loadavg()[0] },
      viewport: VIEWPORT,
      cpuThrottling: 'none',
      candidates: {
        A: 'the registry path (the tween declines the card)',
        B: 'jsSpringTween',
        C: 'sampledSpringTween',
      },
      springs: {
        default: 'spring.default.spatial',
        fast: 'spring.fast.spatial',
      },
      browsers,
    };
    await writeFile(
      new URL('step3-report.json', import.meta.url),
      JSON.stringify(report, null, 2) + '\n',
    );
    console.log(
      'Wrote ' + browsers.length + ' browsers to bench/step3-report.json',
    );
  }
} finally {
  await server.close();
}
