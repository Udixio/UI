// docs-server on a small static directory: no astro build.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { serve } from './docs-server.mjs';

async function makeSite(t) {
  const root = await mkdtemp(join(tmpdir(), 'docs-server-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, 'components'), { recursive: true });
  await writeFile(join(root, 'llms.txt'), '# Docs\n');
  await writeFile(join(root, 'index.html'), '<h1>home</h1>');
  await writeFile(join(root, '404.html'), '<h1>missing</h1>');
  await writeFile(join(root, 'components.md'), '# Components\n');
  await writeFile(join(root, 'components', 'switch.react.md'), '# Switch\n');
  await writeFile(join(root, 'components', 'switch.html'), '<h1>switch</h1>');
  return root;
}

async function get(port, path, init) {
  return fetch('http://127.0.0.1:' + port + path, init);
}

test('serves the pages, the llms.txt and the .md mirrors with their types', async (t) => {
  const root = await makeSite(t);
  const { port, stop } = await serve(root, { port: 0 });
  t.after(stop);
  const llms = await get(port, '/llms.txt');
  assert.equal(llms.status, 200);
  assert.match(llms.headers.get('content-type'), /text\/plain/);
  assert.equal(await (await get(port, '/')).text(), '<h1>home</h1>');
  const mirror = await get(port, '/components.md');
  assert.match(mirror.headers.get('content-type'), /text\/markdown/);
  assert.equal(await mirror.text(), '# Components\n');
  assert.equal(
    await (await get(port, '/components/switch.react.md')).text(),
    '# Switch\n',
  );
  assert.equal(
    await (await get(port, '/components/switch')).text(),
    '<h1>switch</h1>',
  );
});

test('answers a missing page with the 404 page and refuses to leave the root', async (t) => {
  const root = await makeSite(t);
  const { port, stop } = await serve(root, { port: 0 });
  t.after(stop);
  const missing = await get(port, '/nope');
  assert.equal(missing.status, 404);
  assert.equal(await missing.text(), '<h1>missing</h1>');
  const escaped = await get(port, '/..%2f..%2fetc/passwd');
  assert.equal(escaped.status, 404);
  assert.equal((await get(port, '/llms.txt', { method: 'HEAD' })).status, 200);
});

test('the watchdog starts the server again when it stops answering', async (t) => {
  const root = await makeSite(t);
  const messages = [];
  const { port, stop } = await serve(root, {
    port: 0,
    intervalMs: 100,
    log: (message) => messages.push(message),
  });
  t.after(stop);
  // The probe file disappears: the probe fails, the watchdog restarts, and the server is up again.
  await rm(join(root, 'llms.txt'));
  await new Promise((done) => setTimeout(done, 500));
  await writeFile(join(root, 'llms.txt'), '# Docs\n');
  await new Promise((done) => setTimeout(done, 500));
  assert.ok(
    messages.some((message) => /restarting/.test(message)),
    messages.join('|'),
  );
  assert.equal((await get(port, '/llms.txt')).status, 200);
});
