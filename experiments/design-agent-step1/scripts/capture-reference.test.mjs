// The reference capture: the banner matcher as a unit, then the capture of local pages (a file: URL and
// a page with a cookie banner) in the browser the other captures use. Nothing reaches the live web.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from '../../design-agent-step0/scripts/capture.mjs';
import {
  REFERENCE_VIEWPORTS,
  captureReference,
  dismissCookieBanner,
  isAcceptLabel,
} from './capture-reference.mjs';

// The scratch folders of the tests live under the lab, not in the system's temporary directory.
const SCRIPTS_DIR = dirname(fileURLToPath(import.meta.url));
const LAB_ROOT = resolve(SCRIPTS_DIR, '..');
const CLI = join(SCRIPTS_DIR, 'capture-reference.mjs');

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
const WEBM_SIGNATURE = Buffer.from([0x1a, 0x45, 0xdf, 0xa3]);

async function scratchDir(t) {
  const dir = await mkdtemp(join(LAB_ROOT, '.test-capture-reference-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

// The size of a PNG, read from its IHDR chunk.
function pngSize(bytes) {
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

// Runs the command with args; resolves its exit code and its output.
function runCli(args) {
  return new Promise((done) =>
    execFile(
      process.execPath,
      [CLI, ...args],
      { timeout: 600000 },
      (error, stdout, stderr) =>
        done({ code: error ? error.code : 0, stdout, stderr }),
    ),
  );
}

test('the banner matcher accepts the labels of accept buttons', () => {
  for (const label of [
    'Accept',
    'Accept all',
    'Accept all cookies',
    'Accepter',
    'Tout accepter',
    'Accepter et fermer',
    'I agree',
    'Agree and continue',
    'OK',
    'ok, got it',
    '  Tout   accepter \n',
  ])
    assert.equal(isAcceptLabel(label), true, label);
});

test('the matcher refuses other buttons, refusals and long texts', () => {
  for (const label of [
    '',
    'Sign up',
    'Book a demo',
    'Cookie settings',
    'Reject all',
    'Tout refuser',
    'Do not accept',
    'Manage preferences',
    'Look',
    'We use cookies to improve your experience. By clicking OK you accept them.',
  ])
    assert.equal(isAcceptLabel(label), false, label);
});

async function withPage(html, run) {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.setContent(html);
    return await run(page);
  } finally {
    await browser.close();
  }
}

const BANNER = `<div id="banner"><p>We use cookies. OK?</p>
  <button id="settings">Cookie settings</button><button id="reject">Reject all</button>
  <button id="accept" onclick="document.getElementById('banner').remove()">Accept all</button></div>`;

test('the banner is dismissed by its accept button, and only that', async () => {
  await withPage(BANNER, async (page) => {
    assert.equal(await dismissCookieBanner(page), true);
    assert.equal(await page.locator('#banner').count(), 0);
  });
});

test('a page without a banner, or with a hidden one, goes on', async () => {
  await withPage('<main><button>Sign up</button></main>', async (page) => {
    assert.equal(await dismissCookieBanner(page), false);
  });
  await withPage(
    '<button style="display:none" onclick="document.title=1">Accept</button>',
    async (page) => {
      assert.equal(await dismissCookieBanner(page), false);
      assert.equal(await page.title(), '');
    },
  );
});

test('captureReference writes a desktop and a mobile full-page PNG of a local page', async (t) => {
  const dir = await scratchDir(t);
  const pagePath = join(dir, 'page.html');
  await writeFile(
    pagePath,
    `<!doctype html><body style="margin:0">${BANNER}<div style="height:3000px;background:linear-gradient(red,blue)"></div></body>`,
  );
  const outDir = join(dir, 'out');
  const result = await captureReference(pathToFileURL(pagePath).href, outDir);
  assert.deepEqual(Object.keys(result), ['desktop', 'mobile']);
  assert.equal(result.desktop.dismissed, true);
  for (const name of ['desktop', 'mobile']) {
    const png = await readFile(join(outDir, `${name}.png`));
    assert.deepEqual(png.subarray(0, 4), PNG_SIGNATURE);
    // The IHDR chunk holds the width and the height: a full page is taller than the viewport.
    assert.equal(png.readUInt32BE(16), REFERENCE_VIEWPORTS[name].width);
    assert.ok(png.readUInt32BE(20) >= 3000, `${name} is a full-page capture`);
  }
});

test('captureReference refuses a URL that is not a web page', async (t) => {
  const dir = await scratchDir(t);
  await assert.rejects(
    captureReference('ftp://example.test/', join(dir, 'unused')),
    /unsupported URL protocol/,
  );
});

const SET_PAGE = `<!doctype html><style>h1, h2 { margin: 0 }</style><body style="margin:0">
<header style="height:64px"><nav><a href="#">Home</a></nav></header>
<main>
  <section id="hero" style="height:700px"><h1>Hero</h1></section>
  <section id="features" style="height:700px"><h2>Features</h2></section>
  <section id="cta" style="height:700px"><h2>Call to action</h2></section>
</main>
<footer style="height:100px">Footer</footer>`;

test('with no option the command writes desktop.png and mobile.png, and no capture.json', async (t) => {
  const dir = await scratchDir(t);
  const pagePath = join(dir, 'page.html');
  await writeFile(pagePath, SET_PAGE);
  const outDir = join(dir, 'out');
  const { code, stderr } = await runCli([pathToFileURL(pagePath).href, outDir]);
  assert.equal(code, 0, stderr);
  assert.ok(existsSync(join(outDir, 'desktop.png')));
  assert.ok(existsSync(join(outDir, 'mobile.png')));
  assert.equal(existsSync(join(outDir, 'capture.json')), false);
});

test('the set writes the first screen, the page, the outline and the blocks of each width, and capture.json', async (t) => {
  const dir = await scratchDir(t);
  const pagePath = join(dir, 'page.html');
  await writeFile(pagePath, SET_PAGE);
  const url = pathToFileURL(pagePath).href;
  const outDir = join(dir, 'out');
  const { code, stderr } = await runCli([
    url,
    outDir,
    '--widths',
    '1440,390',
    '--blocks',
    '2',
  ]);
  assert.equal(code, 0, stderr);

  const manifest = JSON.parse(
    await readFile(join(outDir, 'capture.json'), 'utf8'),
  );
  assert.equal(manifest.url, url);
  assert.equal(manifest.locale, 'en-US');
  assert.ok(manifest.userAgent.length > 0);
  assert.ok(!Number.isNaN(Date.parse(manifest.date)));
  assert.deepEqual(manifest.dismissed, { 1440: false, 390: false });
  for (const width of [1440, 390]) {
    for (const name of [
      `page-${width}.png`,
      `outline-${width}.json`,
      `block-00-${width}.png`,
      `block-01-${width}.png`,
      `block-02-${width}.png`,
    ])
      assert.ok(manifest.files.includes(name), name);
    assert.equal(manifest.files.includes(`block-03-${width}.png`), false);
  }
  assert.ok(manifest.files.includes('first-screen-1440x900.png'));
  assert.ok(manifest.files.includes('first-screen-390x844.png'));
  assert.deepEqual(
    manifest.files.slice().sort(),
    (await readdir(outDir)).filter((name) => name !== 'capture.json').sort(),
  );

  // The sizes: the viewport, the full page (64 + 3 x 700 + 100), a header and a section.
  assert.deepEqual(
    pngSize(await readFile(join(outDir, 'first-screen-1440x900.png'))),
    { width: 1440, height: 900 },
  );
  assert.deepEqual(pngSize(await readFile(join(outDir, 'page-390.png'))), {
    width: 390,
    height: 2264,
  });
  assert.deepEqual(pngSize(await readFile(join(outDir, 'block-00-1440.png'))), {
    width: 1440,
    height: 64,
  });
  assert.deepEqual(pngSize(await readFile(join(outDir, 'block-01-390.png'))), {
    width: 390,
    height: 700,
  });

  const outline = JSON.parse(
    await readFile(join(outDir, 'outline-390.json'), 'utf8'),
  );
  assert.deepEqual(
    outline.map((entry) => entry.id),
    ['', 'hero', 'features', 'cta'],
  );
  assert.equal(outline[0].header, true);
  assert.equal(outline[1].top, 64);
  assert.equal(outline[1].heading, 'Hero');
});

test('the film option writes the filmstrips of both motion settings and the load video', async (t) => {
  const dir = await scratchDir(t);
  const pagePath = join(dir, 'page.html');
  await writeFile(pagePath, SET_PAGE);
  const outDir = join(dir, 'out');
  const { code, stderr } = await runCli([
    pathToFileURL(pagePath).href,
    outDir,
    '--widths',
    '390',
    '--film',
    '390',
  ]);
  assert.equal(code, 0, stderr);
  for (const name of [
    'film-load-390.png',
    'film-load-390-reduced.png',
    'film-scroll-390.png',
    'film-scroll-390-reduced.png',
  ])
    assert.deepEqual(
      (await readFile(join(outDir, name))).subarray(0, 4),
      PNG_SIGNATURE,
      name,
    );
  assert.deepEqual(
    (await readFile(join(outDir, 'load-390.webm'))).subarray(0, 4),
    WEBM_SIGNATURE,
  );
  const manifest = JSON.parse(
    await readFile(join(outDir, 'capture.json'), 'utf8'),
  );
  assert.ok(manifest.files.includes('load-390.webm'));
  assert.deepEqual(
    (await readdir(outDir)).filter((name) => name.startsWith('.')),
    [],
  );
});

test('a page that answers with an error status fails the run and writes no capture', async (t) => {
  const server = createServer((request, response) => {
    response.writeHead(404, { 'content-type': 'text/plain' });
    response.end('not found');
  });
  await new Promise((listening) => server.listen(0, '127.0.0.1', listening));
  t.after(() => server.close());
  const dir = await scratchDir(t);
  const outDir = join(dir, 'out');
  const { code, stderr } = await runCli([
    `http://127.0.0.1:${server.address().port}/`,
    outDir,
    '--widths',
    '390',
  ]);
  assert.equal(code, 1);
  assert.match(stderr, /HTTP 404/);
  assert.equal(existsSync(join(outDir, 'page-390.png')), false);
  assert.equal(existsSync(join(outDir, 'capture.json')), false);
});

test('a command line without its two arguments exits with 2 and the usage', async () => {
  const { code, stderr } = await runCli(['https://example.test/']);
  assert.equal(code, 2);
  assert.match(stderr, /usage: node scripts\/capture-reference\.mjs/);
});

// A local server for the page loads of the command: it serves a page that reports, when it loads, its
// navigator.language, its width and its reduced motion setting, and it records each report with the
// Accept-Language header the request carried. The page has a cookie banner that shows on narrow screens only.
const REPORTING_PAGE = `<!doctype html><meta charset="utf-8">
<style>
  body { margin: 0 } h1, h2 { margin: 0 } header { height: 64px } section { height: 700px }
  #banner { display: none; position: fixed; left: 0; right: 0; bottom: 0; padding: 16px; background: #111 }
  @media (max-width: 600px) { #banner { display: block } }
</style>
<body>
<header><nav><a href="#">Home</a></nav></header>
<main><section id="hero"><h1>Hero</h1></section><section id="features"><h2>Features</h2></section></main>
<div id="banner"><button onclick="this.parentNode.remove()">Accept all</button></div>
<script>
  fetch('/report?lang=' + encodeURIComponent(navigator.language) + '&width=' + innerWidth +
    '&reduced=' + matchMedia('(prefers-reduced-motion: reduce)').matches);
</script>
</body>`;

async function startPageServer(t, html) {
  const reports = [];
  const server = createServer((request, response) => {
    const url = new URL(request.url, 'http://127.0.0.1');
    if (url.pathname === '/report') {
      reports.push({
        acceptLanguage: request.headers['accept-language'] ?? null,
        lang: url.searchParams.get('lang'),
        width: Number(url.searchParams.get('width')),
        reduced: url.searchParams.get('reduced') === 'true',
      });
      response.writeHead(204).end();
      return;
    }
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    response.end(html);
  });
  await new Promise((listening) => server.listen(0, '127.0.0.1', listening));
  t.after(() => server.close());
  return { url: `http://127.0.0.1:${server.address().port}/`, reports };
}

test('--locale reaches the browser of every width capture and every film: navigator.language and Accept-Language', async (t) => {
  const server = await startPageServer(t, REPORTING_PAGE);
  const dir = await scratchDir(t);
  const outDir = join(dir, 'out');
  const { code, stderr } = await runCli([
    server.url,
    outDir,
    '--widths',
    '1440,390',
    '--film',
    '390',
    '--locale',
    'fr-FR',
  ]);
  assert.equal(code, 0, stderr);
  // One page load per width, and five for the film of 390: the load and the scroll in each motion setting, and the video.
  assert.equal(server.reports.length, 7, JSON.stringify(server.reports));
  for (const report of server.reports) {
    assert.equal(report.lang, 'fr-FR', JSON.stringify(report));
    assert.match(report.acceptLanguage ?? '', /^fr-FR/, JSON.stringify(report));
  }
  assert.ok(
    server.reports.some((report) => report.width === 1440 && !report.reduced),
  );
  assert.ok(
    server.reports.some((report) => report.width === 390 && !report.reduced),
  );
  assert.ok(
    server.reports.some((report) => report.width === 390 && report.reduced),
  );
  const manifest = JSON.parse(
    await readFile(join(outDir, 'capture.json'), 'utf8'),
  );
  assert.equal(manifest.locale, 'fr-FR');
});

test('capture.json says true for each width where a cookie banner was dismissed', async (t) => {
  const server = await startPageServer(t, REPORTING_PAGE);
  const dir = await scratchDir(t);
  const outDir = join(dir, 'out');
  // The banner shows at 390 px only: it is dismissed there, and not at 1440.
  const { code, stderr } = await runCli([
    server.url,
    outDir,
    '--widths',
    '1440,390',
  ]);
  assert.equal(code, 0, stderr);
  const manifest = JSON.parse(
    await readFile(join(outDir, 'capture.json'), 'utf8'),
  );
  assert.deepEqual(manifest.dismissed, { 1440: false, 390: true });
});
