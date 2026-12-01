// Browser captures of one run: a dev server on the run, six screenshots (desktop and mobile, light and
// dark, plus light with reduced motion) and the checks read from the page. Run:
// node scripts/capture.mjs <runDir>. It writes the PNGs and capture.json to shots/<brand>/<variant>/<screen>/.
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { EXPERIMENT_ROOT } from './new-run.mjs';

// Playwright is hoisted by pnpm into the store's shared directory, not to the repository root.
const REPO_ROOT = resolve(EXPERIMENT_ROOT, '..', '..');
const PLAYWRIGHT_ENTRY = join(
  REPO_ROOT,
  'node_modules',
  '.pnpm',
  'node_modules',
  'playwright',
  'index.mjs',
);
const { chromium } = await import(pathToFileURL(PLAYWRIGHT_ENTRY).href);

const DEV_PORT = 5199;
const DEV_START_TIMEOUT_MS = 60000;
// The theme's dark mode is a class on the root element, set before the page loads.
const DARK_CLASS = 'dark';
const SURFACE_VARIABLE = '--color-surface';
const FAVICON_PATH = '/favicon.ico';

const VIEWPORTS = {
  desktop: { width: 1440, height: 900 },
  mobile: { width: 390, height: 844 },
};

// One capture per entry: its file name, viewport, colour scheme and motion preference.
const CAPTURES = [
  { name: 'desktop-light', viewport: 'desktop', dark: false, reduced: false },
  { name: 'desktop-dark', viewport: 'desktop', dark: true, reduced: false },
  { name: 'mobile-light', viewport: 'mobile', dark: false, reduced: false },
  { name: 'mobile-dark', viewport: 'mobile', dark: true, reduced: false },
  {
    name: 'desktop-light-reduced',
    viewport: 'desktop',
    dark: false,
    reduced: true,
  },
  {
    name: 'mobile-light-reduced',
    viewport: 'mobile',
    dark: false,
    reduced: true,
  },
];

// Starts the run's dev server and resolves its URL; the caller stops it. vite is run with node
// directly: through npx, the server would outlive the child that is stopped.
function startDevServer(runDir) {
  return new Promise((resolveUrl, reject) => {
    const child = spawn(
      process.execPath,
      [
        join(runDir, 'node_modules', 'vite', 'bin', 'vite.js'),
        '--port',
        String(DEV_PORT),
        '--strictPort',
      ],
      { cwd: runDir, stdio: ['ignore', 'pipe', 'pipe'] },
    );
    let output = '';
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`dev server did not start in ${runDir}:\n${output}`));
    }, DEV_START_TIMEOUT_MS);
    const onData = (chunk) => {
      output += chunk;
      const match = output.match(/Local:\s+(http\S+)/);
      if (!match) return;
      clearTimeout(timer);
      resolveUrl({ url: match[1], child });
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    child.on('error', reject);
    child.on('exit', (code) => {
      clearTimeout(timer);
      reject(
        new Error(`dev server exited with ${code} in ${runDir}:\n${output}`),
      );
    });
  });
}

async function stopDevServer(child) {
  if (child.exitCode !== null) return;
  const exited = new Promise((done) => child.once('exit', done));
  child.kill();
  await exited;
}

// Runs before the page's scripts: adds the dark class as soon as the root element exists.
// Passed to addInitScript with the class name as its argument.
function addDarkClass(className) {
  const apply = () => document.documentElement.classList.add(className);
  if (document.documentElement) return apply();
  new MutationObserver((_, observer) => {
    if (!document.documentElement) return;
    apply();
    observer.disconnect();
  }).observe(document, { childList: true, subtree: true });
}

async function captureOne(browser, url, outDir, capture, problems) {
  const context = await browser.newContext({
    viewport: VIEWPORTS[capture.viewport],
  });
  const page = await context.newPage();
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    if (message.location().url.endsWith(FAVICON_PATH)) return;
    problems.push(`${capture.name}: ${message.text()}`);
  });
  page.on('pageerror', (error) =>
    problems.push(`${capture.name}: ${error.message}`),
  );
  if (capture.dark) {
    await page.addInitScript(addDarkClass, DARK_CLASS);
  }
  await page.emulateMedia({
    reducedMotion: capture.reduced ? 'reduce' : 'no-preference',
  });
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const measured = await page.evaluate(
    (variable) => ({
      surface: getComputedStyle(document.documentElement)
        .getPropertyValue(variable)
        .trim(),
      overflowX:
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth,
      blank: document.body.innerText.trim() === '',
    }),
    SURFACE_VARIABLE,
  );
  await page.screenshot({
    path: join(outDir, `${capture.name}.png`),
    fullPage: true,
  });
  await context.close();
  return measured;
}

// Captures every screen of the run into outDir and returns the report of the run.
export async function captureRun(runDir, outDir) {
  await mkdir(outDir, { recursive: true });
  const { url, child } = await startDevServer(resolve(runDir));
  const problems = [];
  const measured = {};
  let browser;
  try {
    browser = await chromium.launch();
    for (const capture of CAPTURES) {
      measured[capture.name] = await captureOne(
        browser,
        url,
        outDir,
        capture,
        problems,
      );
    }
  } finally {
    await browser?.close();
    await stopDevServer(child);
  }
  const light = measured['desktop-light'];
  const dark = measured['desktop-dark'];
  return {
    shots: CAPTURES.map((capture) => `${capture.name}.png`),
    consoleErrors: problems,
    overflowX: {
      desktop: measured['desktop-light'].overflowX,
      mobile: measured['mobile-light'].overflowX,
    },
    surfaceLight: light.surface,
    surfaceDark: dark.surface,
    blank: Object.values(measured).some((result) => result.blank),
  };
}

async function main() {
  if (!process.argv[2]) {
    console.error('usage: node scripts/capture.mjs <runDir>');
    process.exit(2);
  }
  const runDir = resolve(process.argv[2]);
  const screen = basename(runDir);
  const variant = basename(dirname(runDir));
  const brand = basename(dirname(dirname(runDir)));
  const outDir = join(EXPERIMENT_ROOT, 'shots', brand, variant, screen);
  const report = await captureRun(runDir, outDir);
  await writeFile(
    join(outDir, 'capture.json'),
    `${JSON.stringify(report, null, 2)}\n`,
  );
  console.log(outDir);
  console.log(
    `consoleErrors: ${report.consoleErrors.length}, blank: ${report.blank}, overflowX: ${JSON.stringify(report.overflowX)}`,
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
