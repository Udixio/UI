// The measures of spec §7.5 (motion step 4/8): the sampling of a spring as an easing, the kept frames of `animateStyle`, the split per
// axis (its entry and its merge) and the check of an inline spec (ruling 8). Each measure runs in a fresh page of the package's Vite
// server, in Chromium, Firefox and WebKit in series. The figures are observational: there are no thresholds, and no CPU throttling.
import { writeFile } from 'node:fs/promises';
import { loadavg } from 'node:os';
import { fileURLToPath } from 'node:url';
import { chromium, firefox, webkit } from 'playwright';
import { createServer } from 'vite';

const BROWSERS = { chromium, firefox, webkit };
const MEASURES = ['spring', 'keptFrames', 'split', 'check'];
const USAGE =
  'Usage: node bench/step4-run.mjs [--browser chromium|firefox|webkit] [--measure spring|keptFrames|split|check]. Without a filter, the three browsers run in series, every measure, and bench/step4-report.json is written. With a filter, only that browser and that measure run, their results are printed, and the report is left untouched.';
const VIEWPORT = { width: 1280, height: 720 };
const LOAD_TIMEOUT_MS = 60000;

const packageRoot = fileURLToPath(new URL('..', import.meta.url));
const repositoryRoot = fileURLToPath(new URL('../../../', import.meta.url));

/** The `--browser` and `--measure` filters, given as `--name <value>` or `--name=<value>`; undefined without one. */
function filtersOf(argv) {
  const filters = {};
  for (let index = 0; index < argv.length; index++) {
    const match = /^--(browser|measure)(?:=(.*))?$/.exec(argv[index]);
    if (!match)
      throw new Error('Unknown argument "' + argv[index] + '". ' + USAGE);
    const value = match[2] ?? argv[++index];
    const valid =
      match[1] === 'browser'
        ? Object.hasOwn(BROWSERS, value)
        : MEASURES.includes(value);
    if (!valid)
      throw new Error('Unknown ' + match[1] + ' "' + value + '". ' + USAGE);
    filters[match[1]] = value;
  }
  return filters;
}

/** One measure in a fresh page: the page's function of that name, called with no input. An undefined name only loads the page. */
async function measure(browser, url, name) {
  const context = await browser.newContext({
    viewport: VIEWPORT,
    reducedMotion: 'no-preference',
  });
  try {
    const page = await context.newPage();
    await page.goto(url);
    await page.waitForFunction(() => window.measures !== undefined, undefined, {
      timeout: LOAD_TIMEOUT_MS,
    });
    if (name === undefined) return undefined;
    return await page.evaluate((key) => window.measures[key](), name);
  } finally {
    await context.close();
  }
}

/** Every measure of one browser, in order. The first load of the page lets Vite optimise its dependencies before a measure. */
async function measureBrowser(name, browser, url, measures) {
  await measure(browser, url, undefined);
  const results = {};
  for (const key of measures) results[key] = await measure(browser, url, key);
  return { browser: name, version: browser.version(), ...results };
}

const filters = filtersOf(process.argv.slice(2));
const names =
  filters.browser === undefined ? Object.keys(BROWSERS) : [filters.browser];
const measures = filters.measure === undefined ? MEASURES : [filters.measure];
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
    '/bench/step4-page.html';
  const browsers = [];
  for (const name of names) {
    const browser = await BROWSERS[name].launch({ headless: true });
    try {
      browsers.push(await measureBrowser(name, browser, url, measures));
    } finally {
      await browser.close();
    }
  }
  if (filters.browser !== undefined || filters.measure !== undefined) {
    console.log(JSON.stringify(browsers, null, 2));
  } else {
    const report = {
      generatedAt: new Date().toISOString(),
      loadAverage: { start: loadStart, end: loadavg()[0] },
      viewport: VIEWPORT,
      cpuThrottling: 'none',
      browsers,
    };
    await writeFile(
      new URL('step4-report.json', import.meta.url),
      JSON.stringify(report, null, 2) + '\n',
    );
    console.log(
      'Wrote ' + browsers.length + ' browsers to bench/step4-report.json',
    );
  }
} finally {
  await server.close();
}
