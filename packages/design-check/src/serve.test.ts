import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  ServeError,
  freePort,
  planServing,
  resolveViteScript,
  serveProject,
  waitForPage,
  withServedProject,
  type ServedProject,
} from './serve';
import { startTestServer, type TestServer } from './test-support/page-server';
import { makeProject, type TestProject } from './test-support/project';

// A server written as a node script: it listens on the port it is given as its last argument.
const SERVER_SCRIPT = [
  "const http = require('node:http');",
  'const port = Number(process.argv[process.argv.length - 1]);',
  "http.createServer((_, response) => response.end('served')).listen(port);",
].join('\n');
// The same, as the vite of a project: its script reads --port.
const VITE_SCRIPT = [
  "const http = require('node:http');",
  "const port = Number(process.argv[process.argv.indexOf('--port') + 1]);",
  "if (!process.argv.includes('--strictPort')) process.exit(9);",
  "http.createServer((_, response) => response.end('vite')).listen(port);",
].join('\n');

// A server that ignores the stop signal, as a dev server's watcher child may: only a kill ends it.
const STUBBORN_SERVER_SCRIPT = [
  "const http = require('node:http');",
  "process.on('SIGTERM', () => undefined);",
  'const port = Number(process.argv[process.argv.length - 1]);',
  "http.createServer((_, response) => response.end('served')).listen(port);",
].join('\n');

// A server that starts (its starts are written to starts.log) and then never listens on its port.
const HANGING_SERVER_SCRIPT = [
  "const fs = require('node:fs');",
  "fs.appendFileSync('starts.log', 'started\\n');",
  'setInterval(() => undefined, 1000);',
].join('\n');
// A server that ends at once, after writing its start to starts.log: as a port taken by another run makes one.
const EARLY_EXIT_SCRIPT = [
  "const fs = require('node:fs');",
  "fs.appendFileSync('starts.log', 'started\\n');",
  "console.error('port taken');",
  'process.exit(2);',
].join('\n');

const FAKE_VITE = {
  'package.json': JSON.stringify({ devDependencies: { vite: '8' } }),
  'node_modules/vite/package.json': JSON.stringify({
    name: 'vite',
    version: '8.0.0',
    bin: { vite: 'bin/vite.js' },
  }),
  'node_modules/vite/bin/vite.js': VITE_SCRIPT,
};

let project: TestProject | null = null;
let server: TestServer | null = null;
let served: ServedProject | null = null;
afterEach(async () => {
  await served?.stop();
  await server?.close();
  await project?.remove();
  served = null;
  server = null;
  project = null;
});

const answers = async (url: string): Promise<boolean> => {
  try {
    return (await fetch(url, { signal: AbortSignal.timeout(1000) })).ok;
  } catch {
    return false;
  }
};

describe('freePort', () => {
  it('gives a port a server can listen on', async () => {
    const port = await freePort();
    expect(Number.isInteger(port) && port > 0).toBe(true);
  });
});

describe('waitForPage', () => {
  it('resolves once the page answers 200', async () => {
    server = await startTestServer({ '/': 'ok' });
    await expect(
      waitForPage(server.origin + '/', { timeoutMs: 2000 }),
    ).resolves.toBeUndefined();
  });

  it('names the status of a page that never answers 200', async () => {
    server = await startTestServer({});
    await expect(
      waitForPage(server.origin + '/missing', { timeoutMs: 400 }),
    ).rejects.toThrow(/answers with status 404/);
  });

  it('stops waiting for a server that ended', async () => {
    await expect(
      waitForPage('http://127.0.0.1:1/', {
        timeoutMs: 5000,
        ended: () => true,
      }),
    ).rejects.toThrow(/the server ended/);
  });
});

describe('serveProject', () => {
  it('uses --url as it is and starts nothing', async () => {
    server = await startTestServer({ '/': 'ok' });
    served = await serveProject({
      projectDir: '/nowhere',
      url: server.origin,
      path: '/',
      config: { command: 'would-start-something' },
    });
    expect(served.origin).toBe(server.origin);
    expect(served.source).toBe('--url');
  });

  it("says nothing answers at an origin that no server listens on, whether it is --url or the config's", async () => {
    const port = await freePort();
    const origin = 'http://127.0.0.1:' + port;
    await expect(
      serveProject({
        projectDir: '/nowhere',
        url: origin,
        path: '/',
        config: {},
      }),
    ).rejects.toThrow(new RegExp('nothing answers at ' + origin));
    await expect(
      serveProject({
        projectDir: '/nowhere',
        url: null,
        path: '/',
        config: { url: origin },
      }),
    ).rejects.toThrow(/nothing answers at/);
  });

  it('announces the command it starts before it waits for the page', async () => {
    project = await makeProject({ 'server.js': SERVER_SCRIPT });
    const announced: string[] = [];
    served = await serveProject({
      projectDir: project.dir,
      url: null,
      path: '/',
      config: { command: 'node server.js {port}' },
      announce: (line) => announced.push(line),
    });
    expect(announced).toHaveLength(1);
    expect(announced[0]).toContain(
      'node server.js ' + served.origin.split(':')[2],
    );
  });

  it("uses the config's url before starting anything", async () => {
    server = await startTestServer({ '/': 'ok' });
    served = await serveProject({
      projectDir: '/nowhere',
      url: null,
      path: '/',
      config: { url: server.origin, command: 'x' },
    });
    expect(served.origin).toBe(server.origin);
    expect(served.source).toBe('.udixio/design.json url');
  });

  it("uses the config's port as a server that already runs there", async () => {
    project = await makeProject({ 'server.js': SERVER_SCRIPT });
    const running = await serveProject({
      projectDir: project.dir,
      url: null,
      path: '/',
      config: { command: 'node server.js {port}' },
    });
    try {
      served = await serveProject({
        projectDir: '/nowhere',
        url: null,
        path: '/',
        config: { port: Number(new URL(running.origin).port) },
      });
      expect(served.origin).toBe(running.origin);
    } finally {
      await running.stop();
    }
  });

  it("starts the config's command on a free port, waits for the page and stops it", async () => {
    project = await makeProject({ 'server.js': SERVER_SCRIPT });
    served = await serveProject({
      projectDir: project.dir,
      url: null,
      path: '/',
      config: { command: 'node server.js {port}' },
    });
    expect(served.origin).toMatch(/^http:\/\/localhost:\d+$/);
    expect(await answers(served.origin)).toBe(true);
    await served.stop();
    expect(await answers(served.origin)).toBe(false);
  });

  it("gives the config's command the port the config names", async () => {
    project = await makeProject({ 'server.js': SERVER_SCRIPT });
    const port = await freePort();
    served = await serveProject({
      projectDir: project.dir,
      url: null,
      path: '/',
      config: { command: 'node server.js {port}', port },
    });
    expect(served.origin).toBe('http://localhost:' + port);
  });

  it("starts the project's vite on a free port with --strictPort", async () => {
    project = await makeProject(FAKE_VITE);
    served = await serveProject({
      projectDir: project.dir,
      url: null,
      path: '/',
      config: {},
    });
    expect(served.source).toMatch(/^vite on port \d+$/);
    expect(await answers(served.origin)).toBe(true);
    await served.stop();
    expect(await answers(served.origin)).toBe(false);
  });

  it('stops the whole command it started: the shell around the server and a child that ignores the stop signal', async () => {
    project = await makeProject({ 'server.js': STUBBORN_SERVER_SCRIPT });
    served = await serveProject({
      projectDir: project.dir,
      url: null,
      path: '/',
      config: { command: 'node server.js {port}; true' },
    });
    expect(await answers(served.origin)).toBe(true);
    await served.stop();
    expect(await answers(served.origin)).toBe(false);
  });

  it('stops the server it started when the callback of withServedProject throws', async () => {
    project = await makeProject(FAKE_VITE);
    let origin = '';
    await expect(
      withServedProject(
        { projectDir: project.dir, url: null, path: '/', config: {} },
        async (started) => {
          origin = started.origin;
          throw new Error('the page broke');
        },
      ),
    ).rejects.toThrow('the page broke');
    expect(await answers(origin)).toBe(false);
  });

  it('does not start a server again when it is alive and does not answer in time', async () => {
    project = await makeProject({ 'hang.js': HANGING_SERVER_SCRIPT });
    await expect(
      serveProject({
        projectDir: project.dir,
        url: null,
        path: '/',
        config: { command: 'node hang.js {port}' },
        startTimeoutMs: 1000,
      }),
    ).rejects.toThrow(/did not answer in 1 s/);
    const starts = await readFile(join(project.dir, 'starts.log'), 'utf8');
    expect(
      starts.split('\n').filter((line) => line === 'started'),
    ).toHaveLength(1);
  });

  it('starts again on another port when the server ends at once, and says what it printed', async () => {
    project = await makeProject({ 'early.js': EARLY_EXIT_SCRIPT });
    await expect(
      serveProject({
        projectDir: project.dir,
        url: null,
        path: '/',
        config: { command: 'node early.js {port}' },
      }),
    ).rejects.toThrow(/the server ended[\s\S]*port taken/);
    const starts = await readFile(join(project.dir, 'starts.log'), 'utf8');
    expect(
      starts.split('\n').filter((line) => line === 'started'),
    ).toHaveLength(3);
  });

  it('says what to pass when nothing can be served', async () => {
    project = await makeProject({ 'package.json': '{}' });
    const request = {
      projectDir: project.dir,
      url: null,
      path: '/',
      config: {},
    };
    await expect(serveProject(request)).rejects.toBeInstanceOf(ServeError);
    await expect(serveProject(request)).rejects.toThrow(
      /pass --url <origin>.*\.udixio\/design\.json/,
    );
  });

  it('says so when the project uses vite and it is not installed', async () => {
    project = await makeProject({
      'package.json': JSON.stringify({ devDependencies: { vite: '8' } }),
    });
    await expect(
      serveProject({
        projectDir: project.dir,
        url: null,
        path: '/',
        config: {},
      }),
    ).rejects.toThrow(/uses vite but it is not installed/);
  });

  it('reports a server that ends at once, with what it printed', async () => {
    project = await makeProject();
    await expect(
      serveProject({
        projectDir: project.dir,
        url: null,
        path: '/',
        config: {
          command:
            'node -e "console.error(\'boom on start\'); process.exit(2)"',
          port: await freePort(),
        },
      }),
    ).rejects.toThrow(/the server ended[\s\S]*boom on start/);
  });
});

describe('planServing', () => {
  it('decides without starting anything', async () => {
    project = await makeProject(FAKE_VITE);
    const base = { projectDir: project.dir, url: null };
    expect(
      await planServing({ ...base, config: { command: 'x', port: 3 } }),
    ).toEqual({
      kind: 'command',
      command: 'x',
      port: 3,
    });
    const plan = await planServing({ ...base, config: {} });
    expect(plan.kind).toBe('vite');
  });
});

describe('resolveViteScript', () => {
  it('is the script the vite package names as its bin', async () => {
    project = await makeProject(FAKE_VITE);
    expect(resolveViteScript(project.dir)).toMatch(
      /node_modules\/vite\/bin\/vite\.js$/,
    );
  });

  it('is null for a project with no vite', async () => {
    project = await makeProject({ 'package.json': '{}' });
    expect(resolveViteScript(project.dir)).toBeNull();
  });
});
