// The page views of the lab: the digest of the page's sources, the feed that captures the page when its sources changed,
// and the capture that starts the page server of the project and stops it again, with a tiny server of our own in place
// of the project's, and a capture of our own in place of the reference capture (no browser is started here).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import {
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  capturePageView,
  createPageViewFeed,
  digestPageSources,
  PAGE_SERVER_SIGNALS,
  pageServerArgs,
  PICTURE_WHAT,
  pictureFiles,
  SERVER_LOG_FILE,
  SERVER_LOG_TAIL_LINES,
  writeCacheConfig,
} from './lab-view.mjs';

const LAB_VIEW = fileURLToPath(new URL('./lab-view.mjs', import.meta.url));

// A project with the sources the digest covers, and files it does not.
async function project(t) {
  const root = await mkdtemp(join(tmpdir(), 'lab-view-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, 'src', 'nested'), { recursive: true });
  await writeFile(join(root, 'src', 'App.tsx'), 'app');
  await writeFile(join(root, 'src', 'nested', 'Card.tsx'), 'card');
  await mkdir(join(root, 'public'));
  await writeFile(join(root, 'public', 'logo.txt'), 'logo');
  await writeFile(join(root, 'DESIGN.md'), 'design');
  return root;
}

// A capture of our own: it writes the whole-page picture of the width into outDir, and records what it was asked.
function recordingCapture(calls) {
  return async ({ projectDir, outDir, width, cacheDir }) => {
    calls.push({ projectDir, outDir, width, cacheDir });
    await mkdir(outDir, { recursive: true });
    await writeFile(join(outDir, 'page-' + width + '.png'), 'picture');
    return [
      { path: join(outDir, 'page-' + width + '.png'), what: PICTURE_WHAT.page },
    ];
  };
}

test('the digest changes when a file under src changes, is added or is removed', async (t) => {
  const root = await project(t);
  const before = await digestPageSources(root);
  assert.match(before, /^[0-9a-f]{64}$/);
  await writeFile(join(root, 'src', 'App.tsx'), 'app, changed');
  const changed = await digestPageSources(root);
  assert.notEqual(changed, before);
  await writeFile(join(root, 'src', 'Added.tsx'), 'added');
  const added = await digestPageSources(root);
  assert.notEqual(added, changed);
  await rm(join(root, 'src', 'Added.tsx'));
  assert.equal(
    await digestPageSources(root),
    changed,
    'the same files give the same digest',
  );
  await rm(join(root, 'src', 'nested', 'Card.tsx'));
  assert.notEqual(await digestPageSources(root), changed);
});

test('the digest ignores what is not a page source', async (t) => {
  const root = await project(t);
  const before = await digestPageSources(root);
  await writeFile(join(root, 'DESIGN.md'), 'design, revised');
  await writeFile(join(root, 'notes.md'), 'notes');
  assert.equal(
    await digestPageSources(root),
    before,
    'nothing outside the sources',
  );
});

test('the digest counts public/, index.html, theme.config.ts and the build and style configurations when they exist', async (t) => {
  const root = await project(t);
  const before = await digestPageSources(root);
  await writeFile(join(root, 'public', 'logo.txt'), 'another logo');
  const withLogo = await digestPageSources(root);
  assert.notEqual(withLogo, before, 'a file of public/ is a source');
  await writeFile(join(root, 'public', 'new.txt'), 'new');
  assert.notEqual(await digestPageSources(root), withLogo);
  let current = await digestPageSources(root);
  for (const name of [
    'index.html',
    'theme.config.ts',
    'vite.config.ts',
    'vite.config.js',
    'package.json',
    'tailwind.config.ts',
    'tailwind.config.js',
  ]) {
    await writeFile(join(root, name), name);
    const next = await digestPageSources(root);
    assert.notEqual(next, current, name + ' is a source');
    current = next;
  }
  await writeFile(join(root, 'index.html'), '<html>revised</html>');
  assert.notEqual(await digestPageSources(root), current);
});

test('a project with no sources has a digest too', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'lab-view-empty-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  assert.match(await digestPageSources(root), /^[0-9a-f]{64}$/);
});

test('the pictures of a width are the first screen, the whole page and the two films, in that order', () => {
  assert.deepEqual(pictureFiles(1440), [
    {
      name: 'first-screen-1440x900.png',
      what: 'the first screen, as the page opens',
    },
    {
      name: 'page-1440.png',
      what: 'the whole page, top to bottom, reduced to fit: read it for the layout, not for the size of its text',
    },
    {
      name: 'film-load-1440.png',
      what: 'the page as it loads: frames in time order, left to right then top to bottom, each labelled with its time',
    },
    {
      name: 'film-scroll-1440.png',
      what: 'the page while it is scrolled: frames in order, left to right then top to bottom, each labelled with its scroll position',
    },
  ]);
  assert.equal(pictureFiles(390)[0].name, 'first-screen-390x844.png');
});

test("the page server is the project's own vite, run by node with its config, on the port, strictly", () => {
  assert.deepEqual(
    pageServerArgs({
      projectDir: '/work/project',
      port: 5173,
      configFile: '/lab/.vite-cache/vite.cache.config.mjs',
    }),
    [
      join('/work/project', 'node_modules', 'vite', 'bin', 'vite.js'),
      '--config',
      '/lab/.vite-cache/vite.cache.config.mjs',
      '--port',
      '5173',
      '--strictPort',
    ],
  );
});

test('the feed captures nothing until a source changes, then once into the folder of its turn', async (t) => {
  const root = await project(t);
  const calls = [];
  const outRoot = join(root, 'client-view');
  const nextView = await createPageViewFeed({
    projectDir: root,
    outRoot,
    width: 390,
    cacheDir: join(root, 'cache'),
    capture: recordingCapture(calls),
  });
  assert.deepEqual(await nextView(1), { pictures: [] });
  assert.deepEqual(calls, []);
  await writeFile(join(root, 'src', 'App.tsx'), 'app, changed');
  const view = await nextView(2);
  assert.deepEqual(calls, [
    {
      projectDir: root,
      outDir: join(outRoot, '02'),
      width: 390,
      cacheDir: join(root, 'cache'),
    },
  ]);
  assert.deepEqual(view, {
    pictures: [
      { path: join(outRoot, '02', 'page-390.png'), what: PICTURE_WHAT.page },
    ],
  });
  assert.deepEqual(await nextView(3), { pictures: [] });
  assert.equal(
    calls.length,
    1,
    'nothing changed since the last capture: no second one',
  );
});

test('a capture error reaches the turn as one line, whatever its lines', async (t) => {
  const root = await project(t);
  const failing = async () => {
    throw new Error('the page server did not start\n\nlast line of the log\n');
  };
  const nextView = await createPageViewFeed({
    projectDir: root,
    outRoot: join(root, 'client-view'),
    width: 390,
    capture: failing,
  });
  await writeFile(join(root, 'src', 'App.tsx'), 'app, changed');
  assert.deepEqual(await nextView(1), {
    pictures: [],
    error: 'the page server did not start | last line of the log',
  });
});

test('the page as it was when the feed was created is the baseline, never captured', async (t) => {
  const root = await project(t);
  await writeFile(
    join(root, 'src', 'App.tsx'),
    'changed before the conversation',
  );
  const calls = [];
  const nextView = await createPageViewFeed({
    projectDir: root,
    outRoot: join(root, 'client-view'),
    width: 390,
    capture: recordingCapture(calls),
  });
  assert.deepEqual(await nextView(1), { pictures: [] });
  assert.deepEqual(calls, []);
});

test('a capture that throws is an error for its turn, and the next turn tries again', async (t) => {
  const root = await project(t);
  const calls = [];
  let attempts = 0;
  const flaky = async (options) => {
    attempts += 1;
    if (attempts === 1) throw new Error('the page server did not start');
    return recordingCapture(calls)(options);
  };
  const nextView = await createPageViewFeed({
    projectDir: root,
    outRoot: join(root, 'client-view'),
    width: 390,
    capture: flaky,
  });
  await writeFile(join(root, 'src', 'App.tsx'), 'app, changed');
  assert.deepEqual(await nextView(1), {
    pictures: [],
    error: 'the page server did not start',
  });
  const again = await nextView(2);
  assert.equal(again.error, undefined);
  assert.equal(again.pictures.length, 1);
  assert.equal(attempts, 2);
});

// A tiny page server: it answers 200 on every path, on localhost, and takes its port from its argument.
const SERVER_SCRIPT = [
  "import { createServer } from 'node:http';",
  'createServer((request, response) => {',
  "  response.writeHead(200, { 'content-type': 'text/plain' });",
  "  response.end('the page');",
  "}).listen(Number(process.argv[2]), 'localhost');",
].join('\n');

// The serve of a test: the tiny server as a detached child, as startPageServer starts the project's one.
async function tinyServe(t) {
  const folder = await mkdtemp(join(tmpdir(), 'lab-view-server-'));
  t.after(() => rm(folder, { recursive: true, force: true }));
  const script = join(folder, 'server.mjs');
  await writeFile(script, SERVER_SCRIPT);
  return ({ port }) =>
    spawn(process.execPath, [script, String(port)], {
      detached: true,
      stdio: 'ignore',
    });
}

test('capturePageView captures the served page, returns the pictures the capture left, and stops the server', async (t) => {
  const root = await project(t);
  const serve = await tinyServe(t);
  const outDir = join(root, 'out');
  let seenUrl = null;
  const pictures = await capturePageView({
    projectDir: root,
    outDir,
    width: 390,
    serve,
    capture: async ({ url, outDir: target, width }) => {
      seenUrl = url;
      assert.equal(width, 390);
      const response = await fetch(url);
      assert.equal(response.status, 200);
      await mkdir(target, { recursive: true });
      await writeFile(join(target, 'page-390.png'), await response.text());
    },
  });
  assert.deepEqual(pictures, [
    { path: join(outDir, 'page-390.png'), what: PICTURE_WHAT.page },
  ]);
  await assert.rejects(fetch(seenUrl), 'the port no longer answers');
});

test('capturePageView stops the server when the capture throws, and the error goes to the caller', async (t) => {
  const root = await project(t);
  const serve = await tinyServe(t);
  let seenUrl = null;
  await assert.rejects(
    capturePageView({
      projectDir: root,
      outDir: join(root, 'out'),
      width: 390,
      serve,
      capture: async ({ url }) => {
        seenUrl = url;
        await fetch(url);
        throw new Error('the screenshot failed');
      },
    }),
    /the screenshot failed/,
  );
  await assert.rejects(fetch(seenUrl), 'the port no longer answers');
});

test('capturePageView does not capture when the page server stops before it answers', async (t) => {
  const root = await project(t);
  const serve = () =>
    spawn(process.execPath, ['-e', ''], { detached: true, stdio: 'ignore' });
  let captured = false;
  await assert.rejects(
    capturePageView({
      projectDir: root,
      outDir: join(root, 'out'),
      width: 390,
      serve,
      capture: async () => {
        captured = true;
      },
    }),
    /the page server stopped before/,
  );
  assert.equal(captured, false);
});

const sleep = (ms) =>
  new Promise((resolveSleep) => setTimeout(resolveSleep, ms));

// Whether no process has pid any more, within three seconds: a child's exit is reaped by the system, not at once.
async function isGone(pid) {
  const deadline = Date.now() + 3000;
  for (;;) {
    try {
      process.kill(pid, 0);
    } catch (error) {
      return error.code === 'ESRCH';
    }
    if (Date.now() >= deadline) return false;
    await sleep(100);
  }
}

// A script that never answers: it stays alive, as a server that does not start listening would.
async function idleScript(t) {
  const folder = await mkdtemp(join(tmpdir(), 'lab-view-idle-'));
  t.after(() => rm(folder, { recursive: true, force: true }));
  const script = join(folder, 'idle.mjs');
  await writeFile(script, 'setInterval(() => {}, 1000);');
  return script;
}

test('the config of the page server sets the cache folder, and wraps the project vite config when it has one', async (t) => {
  const root = await project(t);
  const cacheDir = join(root, 'cache');
  const bare = await readFile(await writeCacheConfig(root, cacheDir), 'utf8');
  assert.ok(bare.includes('cacheDir: ' + JSON.stringify(cacheDir)));
  assert.equal(bare.includes('import'), false, 'no project config to wrap');
  await writeFile(join(root, 'vite.config.js'), 'export default {};');
  const wrapped = await readFile(
    await writeCacheConfig(root, cacheDir),
    'utf8',
  );
  assert.ok(
    wrapped.includes(
      'import base from ' + JSON.stringify(join(root, 'vite.config.js')),
    ),
  );
  assert.ok(wrapped.includes('cacheDir: ' + JSON.stringify(cacheDir)));
});

// A stand-in for the project's vite: it answers 200 with its arguments and its working folder, on the port it is given,
// and prints its URL as vite does.
const FAKE_VITE = [
  "const { createServer } = require('node:http');",
  'const args = process.argv.slice(2);',
  "const port = Number(args[args.indexOf('--port') + 1]);",
  'const body = JSON.stringify({ args, cwd: process.cwd() });',
  'createServer((request, response) => {',
  "  response.writeHead(200, { 'content-type': 'application/json' });",
  '  response.end(body);',
  "}).listen(port, 'localhost');",
  "console.log('Local: http://localhost:' + port + '/');",
].join('\n');

test("the default server is the project's vite, run by node, with its cache outside the install and its output in server.log", async (t) => {
  const root = await project(t);
  await mkdir(join(root, 'node_modules', 'vite', 'bin'), { recursive: true });
  await writeFile(
    join(root, 'node_modules', 'vite', 'bin', 'vite.js'),
    FAKE_VITE,
  );
  await writeFile(join(root, 'vite.config.ts'), 'export default {};');
  const cacheDir = join(root, 'lab-cache');
  const outDir = join(root, 'out');
  let seen = null;
  let seenUrl = null;
  await capturePageView({
    projectDir: root,
    outDir,
    width: 390,
    cacheDir,
    capture: async ({ url, outDir: target }) => {
      seenUrl = url;
      seen = JSON.parse(await (await fetch(url)).text());
      await mkdir(target, { recursive: true });
      await writeFile(join(target, 'page-390.png'), 'picture');
    },
  });
  const config = seen.args[seen.args.indexOf('--config') + 1];
  assert.equal(
    dirname(config),
    cacheDir,
    'the config is written in the cache folder',
  );
  assert.equal(
    seen.args[seen.args.indexOf('--port') + 1],
    new URL(seenUrl).port,
  );
  assert.ok(seen.args.includes('--strictPort'));
  assert.equal(
    seen.cwd,
    await realpath(root),
    'the server runs in the project',
  );
  const text = await readFile(config, 'utf8');
  assert.ok(text.includes('cacheDir: ' + JSON.stringify(cacheDir)));
  await assert.rejects(stat(join(root, 'node_modules', '.vite')), {
    code: 'ENOENT',
  });
  assert.ok(
    (await readFile(join(outDir, SERVER_LOG_FILE), 'utf8')).includes(
      'Local: ' + seenUrl,
    ),
  );
});

test('the stop ends the whole process group of the page server: a child it started is gone too', async (t) => {
  const root = await project(t);
  const folder = await mkdtemp(join(tmpdir(), 'lab-view-group-'));
  t.after(() => rm(folder, { recursive: true, force: true }));
  const script = join(folder, 'parent.cjs');
  const childPidFile = join(folder, 'child.pid');
  await writeFile(
    script,
    [
      "const { spawn } = require('node:child_process');",
      "const { createServer } = require('node:http');",
      "const { writeFileSync } = require('node:fs');",
      "const child = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' });",
      'writeFileSync(process.argv[3], String(child.pid));',
      "createServer((request, response) => response.end('the page')).listen(Number(process.argv[2]), 'localhost');",
    ].join('\n'),
  );
  let childPid = null;
  await capturePageView({
    projectDir: root,
    outDir: join(root, 'out'),
    width: 390,
    serve: ({ port }) =>
      spawn(process.execPath, [script, String(port), childPidFile], {
        detached: true,
        stdio: 'ignore',
      }),
    capture: async ({ url }) => {
      await fetch(url);
      childPid = Number(await readFile(childPidFile, 'utf8'));
      assert.equal(
        process.kill(childPid, 0),
        true,
        'the child runs while the server does',
      );
    },
  });
  assert.equal(
    await isGone(childPid),
    true,
    'the child is gone after the stop',
  );
});

test('a page server that ignores SIGTERM is killed once the stop timeout has passed', async (t) => {
  const root = await project(t);
  const folder = await mkdtemp(join(tmpdir(), 'lab-view-term-'));
  t.after(() => rm(folder, { recursive: true, force: true }));
  const script = join(folder, 'stubborn.cjs');
  await writeFile(
    script,
    [
      "const { createServer } = require('node:http');",
      "process.on('SIGTERM', () => {});",
      "createServer((request, response) => response.end('the page')).listen(Number(process.argv[2]), 'localhost');",
    ].join('\n'),
  );
  let server = null;
  await capturePageView({
    projectDir: root,
    outDir: join(root, 'out'),
    width: 390,
    stopTimeoutMs: 300,
    serve: ({ port }) => {
      server = spawn(process.execPath, [script, String(port)], {
        detached: true,
        stdio: 'ignore',
      });
      return server;
    },
    capture: async ({ url }) => {
      await fetch(url);
    },
  });
  assert.equal(await isGone(server.pid), true);
});

test('a page server that never answers is stopped at the start timeout, and the error says so', async (t) => {
  const root = await project(t);
  const script = await idleScript(t);
  let server = null;
  let captured = false;
  await assert.rejects(
    capturePageView({
      projectDir: root,
      outDir: join(root, 'out'),
      width: 390,
      startTimeoutMs: 300,
      serve: ({ port }) => {
        server = spawn(process.execPath, [script, String(port)], {
          detached: true,
          stdio: 'ignore',
        });
        return server;
      },
      capture: async () => {
        captured = true;
      },
    }),
    /did not answer 200 within 300 ms/,
  );
  assert.equal(captured, false);
  assert.equal(await isGone(server.pid), true);
});

test('a capture that does not end is an error at the capture timeout, and its server is stopped', async (t) => {
  const root = await project(t);
  const serve = await tinyServe(t);
  let server = null;
  await assert.rejects(
    capturePageView({
      projectDir: root,
      outDir: join(root, 'out'),
      width: 390,
      captureTimeoutMs: 300,
      serve: async (options) => {
        server = serve(options);
        return server;
      },
      capture: async ({ url }) => {
        await fetch(url);
        return new Promise(() => {});
      },
    }),
    /the capture did not end within 300 ms/,
  );
  assert.equal(await isGone(server.pid), true);
});

test('the folder of the turn is emptied before the capture: a picture of an earlier capture is not shown', async (t) => {
  const root = await project(t);
  const serve = await tinyServe(t);
  const outDir = join(root, 'out');
  await mkdir(outDir);
  await writeFile(join(outDir, 'page-390.png'), 'stale');
  const pictures = await capturePageView({
    projectDir: root,
    outDir,
    width: 390,
    serve,
    capture: async () => {},
  });
  assert.deepEqual(pictures, []);
  await assert.rejects(stat(join(outDir, 'page-390.png')), { code: 'ENOENT' });
});

test('a page server that stops before it answers: its error carries the last lines of its log', async (t) => {
  const root = await project(t);
  const lines = Array.from(
    { length: SERVER_LOG_TAIL_LINES + 5 },
    (_, index) => 'log line ' + String(index + 1).padStart(2, '0'),
  );
  const outDir = join(root, 'out');
  await assert.rejects(
    capturePageView({
      projectDir: root,
      outDir,
      width: 390,
      serve: async ({ logFile }) => {
        await writeFile(logFile, lines.join('\n') + '\n');
        return spawn(process.execPath, ['-e', 'process.exit(1)'], {
          detached: true,
          stdio: 'ignore',
        });
      },
      capture: async () => {},
    }),
    (error) => {
      const tail = error.message.split('the last lines of the server log: ')[1];
      assert.ok(tail, error.message);
      assert.equal(tail.split(' | ').length, SERVER_LOG_TAIL_LINES);
      assert.ok(tail.endsWith('log line 20'));
      assert.equal(tail.includes('log line 05'), false);
      return true;
    },
  );
  assert.ok(
    (await readFile(join(outDir, SERVER_LOG_FILE), 'utf8')).includes(
      'log line 01',
    ),
  );
});

test('the signal handlers are installed while the page server runs, and removed after it', async (t) => {
  const root = await project(t);
  const serve = await tinyServe(t);
  const before = PAGE_SERVER_SIGNALS.map((signal) =>
    process.listenerCount(signal),
  );
  await capturePageView({
    projectDir: root,
    outDir: join(root, 'out'),
    width: 390,
    serve,
    capture: async ({ url }) => {
      await fetch(url);
      PAGE_SERVER_SIGNALS.forEach((signal, index) =>
        assert.ok(process.listenerCount(signal) > before[index], signal),
      );
    },
  });
  assert.deepEqual(
    PAGE_SERVER_SIGNALS.map((signal) => process.listenerCount(signal)),
    before,
  );
});

test('an interrupted lab stops the page server group and exits with the code of the signal', async (t) => {
  const root = await project(t);
  const folder = await mkdtemp(join(tmpdir(), 'lab-view-signal-'));
  t.after(() => rm(folder, { recursive: true, force: true }));
  const idle = await idleScript(t);
  const driver = join(folder, 'driver.mjs');
  await writeFile(
    driver,
    [
      "import { spawn } from 'node:child_process';",
      'import { capturePageView } from ' +
        JSON.stringify(pathToFileURL(LAB_VIEW).href) +
        ';',
      'const [projectDir, outDir, cacheDir, server] = process.argv.slice(2);',
      'await capturePageView({',
      '  projectDir, outDir, width: 390, cacheDir,',
      '  serve: ({ port }) => {',
      '    const child = spawn(process.execPath, [server, String(port)], { detached: true, stdio: "ignore" });',
      // Printed once the handlers are in place: the driver's own handlers are installed after serve returns.
      "    setImmediate(() => console.log('server ' + child.pid));",
      '    return child;',
      '  },',
      '  capture: async () => {},',
      '});',
    ].join('\n'),
  );
  const expected = [
    ['SIGINT', 130],
    ['SIGTERM', 143],
    ['SIGHUP', 129],
  ];
  for (const [signal, code] of expected) {
    const lab = spawn(
      process.execPath,
      [
        driver,
        root,
        join(folder, signal, 'out'),
        join(folder, signal, 'cache'),
        idle,
      ],
      { stdio: ['ignore', 'pipe', 'inherit'] },
    );
    const [chunk] = await once(lab.stdout, 'data');
    const serverPid = Number(/server (\d+)/.exec(String(chunk))[1]);
    lab.kill(signal);
    const [exitCode] = await once(lab, 'exit');
    assert.equal(exitCode, code, signal);
    assert.equal(
      await isGone(serverPid),
      true,
      signal + ': the server is gone',
    );
  }
});
