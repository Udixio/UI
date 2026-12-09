import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, firefox, webkit } from 'playwright';

// A plain page: no bundler, no `process`, the built package loaded through an import map.
const root = fileURLToPath(new URL('../', import.meta.url));
const engines = { chromium, firefox, webkit };
const browsers = (process.env.MOTION_BROWSERS ?? 'chromium,firefox,webkit')
  .split(',')
  .map((name) => name.trim());
const types = { '.js': 'text/javascript', '.css': 'text/css' };

const page = `<!doctype html>
<meta charset="utf-8">
<title>Plain page</title>
<script type="importmap">${JSON.stringify({
  imports: {
    '@udixio/motion': '/dist/index.js',
    '@udixio/motion/presets': '/dist/presets.js',
    '@udixio/motion/layout': '/dist/layout.js',
  },
})}</script>
<script type="module">
  import { attach, connectMotion, defineMotion, getBinding } from '@udixio/motion';
  import '@udixio/motion/presets';
  import '@udixio/motion/layout';
  // Records the finished promise of the first animation made on the card, when it is made. Motion cancels the animation once it
  // has finished, and a cancelled animation hands out a new promise that never settles: the test cannot read it afterwards.
  const nativeAnimate = Element.prototype.animate;
  window.seedAnimations = 0;
  Element.prototype.animate = function (...args) {
    const animation = nativeAnimate.apply(this, args);
    if (this.id === 'card' && window.cardFinished === undefined) window.cardFinished = animation.finished;
    if (this.id === 'seed') window.seedAnimations += 1;
    return animation;
  };
  try {
    defineMotion('plain-page-refused', { keyframes: [] });
  } catch (error) {
    window.refusal = error.message;
  }
  // An invalid inline spec beside a valid trigger, on a page with no process: nothing throws, the valid trigger binds, nothing is logged.
  const beside = document.createElement('p');
  beside.id = 'beside';
  document.body.append(beside);
  window.besideThrew = false;
  try {
    attach(beside, { hover: { keyframes: [] }, press: 'fade' });
  } catch {
    window.besideThrew = true;
  }
  window.getBinding = getBinding;
  // Content already on the page when it connects: it is read once the triggers entry has landed, and plays no entry (A5).
  const seed = document.createElement('p');
  seed.id = 'seed';
  seed.dataset.motionPresence = 'fade';
  window.seedStarts = 0;
  seed.addEventListener('motion-start', () => {
    window.seedStarts += 1;
  });
  document.body.append(seed);
  connectMotion();
  window.connected = true;
  // An element plays its entry only when the triggers entry was there at its insertion: the card is inserted once the seed is bound.
  await new Promise(function waitForSeed(resolve) {
    if (getBinding(seed, 'presence') !== undefined) resolve();
    else setTimeout(() => waitForSeed(resolve), 10);
  });
  const card = document.createElement('p');
  card.id = 'card';
  card.dataset.motionPresence = 'fade';
  card.textContent = 'Inserted after connect';
  document.body.append(card);
</script>
`;

/** Serves the page and the built files under dist/, and nothing else. */
function serve() {
  return new Promise((resolve) => {
    const server = createServer(async (request, response) => {
      const { pathname } = new URL(request.url, 'http://localhost');
      if (pathname === '/') {
        response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
        response.end(page);
        return;
      }
      if (!pathname.startsWith('/dist/')) {
        response.writeHead(404).end();
        return;
      }
      try {
        const body = await readFile(join(root, decodeURIComponent(pathname)));
        response.writeHead(200, {
          'content-type':
            types[extname(pathname)] ?? 'application/octet-stream',
        });
        response.end(body);
      } catch {
        response.writeHead(404).end();
      }
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

for (const name of browsers) {
  test(
    `a plain page connects the built package and animates an inserted element (${name})`,
    { timeout: 90_000 },
    async () => {
      const server = await serve();
      const browser = await engines[name].launch();
      try {
        const tab = await browser.newPage();
        const errors = [];
        tab.on('pageerror', (error) => errors.push(error.message));
        const logged = [];
        tab.on('console', (message) => {
          logged.push(message.text());
          if (message.type() === 'error') errors.push(message.text());
        });
        await tab.goto(`http://127.0.0.1:${server.address().port}/`);
        await tab
          .waitForFunction(() => window.connected === true, null, {
            timeout: 15_000,
          })
          .catch(() => {});
        assert.deepEqual(
          errors,
          [],
          'no page error while the package loads and connects',
        );
        assert.equal(
          await tab.evaluate(() => window.connected === true),
          true,
          'connectMotion ran',
        );
        assert.match(
          String(await tab.evaluate(() => window.refusal ?? null)),
          /^Invalid motion spec "plain-page-refused": \/spec\/keyframes: empty$/,
          'a plain page refuses an invalid definition, naming it',
        );
        await tab.waitForFunction(
          () =>
            window.getBinding(document.getElementById('beside'), 'press') !==
            undefined,
          null,
          { timeout: 15_000 },
        );
        assert.equal(
          await tab.evaluate(() => window.besideThrew),
          false,
          'an invalid inline spec does not throw on a plain page',
        );
        assert.equal(
          await tab.evaluate(
            () => document.getElementById('beside').getAnimations().length,
          ),
          0,
          'the invalid trigger leaves its element at rest',
        );
        await tab.waitForFunction(
          () => window.cardFinished !== undefined,
          null,
          { timeout: 15_000 },
        );
        assert.equal(
          await tab.evaluate(() => window.cardFinished.then(() => true)),
          true,
          'the animation made on the inserted element runs to its end',
        );
        assert.deepEqual(
          errors,
          [],
          'no page error while the inserted element animates',
        );
        assert.deepEqual(
          await tab.evaluate(() => ({
            animations: window.seedAnimations,
            starts: window.seedStarts,
            phase: document
              .getElementById('seed')
              .getAttribute('data-motion-phase'),
          })),
          { animations: 0, starts: 0, phase: 'rest' },
          'the content on the page when it connects plays no entry',
        );
        assert.deepEqual(
          logged,
          [],
          'a plain page logs no console message for an invalid inline spec',
        );
      } finally {
        await browser.close();
        server.close();
      }
    },
  );
}
