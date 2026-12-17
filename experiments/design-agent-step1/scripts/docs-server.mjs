// A stable docs server for the design agents: builds the documentation site once (astro build, static
// output) and serves dist/client over HTTP on port 4321, the address the agents read (/llms.txt, the
// /*.md mirror routes, the pages). Run: node scripts/docs-server.mjs [--port <n>] [--docs <appDir>]
// [--rebuild] [--no-build].
//
// Why a build and not the dev server: the dev server dies under load (a run's agent saw a refused
// connection at every step of a whole run) and recompiles on first access. The build is static, so
// the server has nothing to crash, and the build keeps every route: the .md mirrors
// (src/pages/[...url].md.ts, components.md.ts) are endpoints that the static output writes as files.
// A watchdog still fetches /llms.txt from the server every 15 s and starts it again when it does not
// answer. The build is skipped when dist/client/llms.txt exists (--rebuild forces it, --no-build never
// builds); it takes about two minutes, most of it compression.
//
// Needs the workspace packages built (the docs build imports packages/*/dist): when the build fails on
// a missing export, run "npx nx build <package>" for the package it names.
import { spawn } from 'node:child_process';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const DEFAULT_PORT = 4321;
// The docs app of the worktree whose docs the experiment reads.
// The docs the lab serves: built from the maintainer's checkout with `astro build --outDir <lab>/docs-build/dist`,
// so that the agents read the docs of the packages they install (an older worktree's docs lacked whole pages).
export const DEFAULT_DOCS_DIR = '/home/joel/udixio-design-lab/docs-build';
export const BUILD_OUTPUT = join('dist', 'client');
export const PROBE_PATH = '/llms.txt';
export const WATCHDOG_INTERVAL_MS = 15000;
const PROBE_TIMEOUT_MS = 5000;
const BUILD_TIMEOUT_MS = 20 * 60 * 1000;

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.wasm': 'application/wasm',
};

async function isFile(path) {
  try {
    return (await stat(path)).isFile();
  } catch {
    return false;
  }
}

// The file that answers a URL path under root: the file itself, a directory's index.html, or
// <path>.html (a page written without its extension); null when there is none.
export async function resolveFile(root, urlPath) {
  const decoded = decodeURIComponent(urlPath.split('?')[0]);
  const target = normalize(join(root, decoded));
  // A path that climbs out of the root is not served.
  if (target !== root && !target.startsWith(root + sep)) return null;
  for (const candidate of [
    target,
    join(target, 'index.html'),
    target + '.html',
  ])
    if (await isFile(candidate)) return candidate;
  return null;
}

// The HTTP server of a static directory; 404 answers with the site's 404.html when it has one.
export function createStaticServer(root) {
  return createServer(async (request, response) => {
    try {
      const file = await resolveFile(root, request.url ?? '/');
      const notFound = file ? null : join(root, '404.html');
      const served = file ?? ((await isFile(notFound)) ? notFound : null);
      if (!served) {
        response.writeHead(404, {
          'content-type': 'text/plain; charset=utf-8',
        });
        response.end('Not found');
        return;
      }
      response.writeHead(file ? 200 : 404, {
        'content-type':
          CONTENT_TYPES[extname(served)] ?? 'application/octet-stream',
        'cache-control': 'no-cache',
      });
      if (request.method === 'HEAD') response.end();
      else createReadStream(served).pipe(response);
    } catch {
      response.writeHead(400);
      response.end('Bad request');
    }
  });
}

function listen(server, port) {
  return new Promise((resolveListen, reject) => {
    server.once('error', reject);
    server.listen(port, () => {
      server.off('error', reject);
      resolveListen();
    });
  });
}

function close(server) {
  return new Promise((done) => {
    server.close(() => done());
    server.closeAllConnections?.();
  });
}

// Serves root on port and keeps it up: every intervalMs the watchdog fetches PROBE_PATH, and a server that
// does not answer is closed and started again. Resolves { port, stop } once listening.
export async function serve(
  root,
  {
    port = DEFAULT_PORT,
    intervalMs = WATCHDOG_INTERVAL_MS,
    log = () => {},
  } = {},
) {
  let server = createStaticServer(root);
  await listen(server, port);
  const actual = server.address().port;
  let restarting = false;
  const timer = setInterval(async () => {
    if (restarting) return;
    try {
      const reply = await fetch('http://127.0.0.1:' + actual + PROBE_PATH, {
        signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
      });
      if (reply.ok) return;
      throw new Error('status ' + reply.status);
    } catch (error) {
      restarting = true;
      log('docs server did not answer (' + error.message + '): restarting');
      await close(server);
      server = createStaticServer(root);
      await listen(server, actual).catch((failure) =>
        log('restart failed: ' + failure.message),
      );
      restarting = false;
    }
  }, intervalMs);
  return {
    port: actual,
    stop: async () => {
      clearInterval(timer);
      await close(server);
    },
  };
}

// Runs "astro build" in the docs app; rejects with its output when it fails.
export function buildDocs(docsDir) {
  return new Promise((resolveBuild, reject) => {
    const child = spawn('npx', ['astro', 'build'], {
      cwd: docsDir,
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: BUILD_TIMEOUT_MS,
    });
    let output = '';
    child.stdout.on('data', (chunk) => (output += chunk));
    child.stderr.on('data', (chunk) => (output += chunk));
    child.on('error', reject);
    child.on('exit', (code) =>
      code === 0
        ? resolveBuild()
        : reject(
            new Error(
              'astro build exited with ' + code + ':\n' + output.slice(-4000),
            ),
          ),
    );
  });
}

function option(args, name, fallback) {
  const index = args.indexOf(name);
  return index === -1 ? fallback : args[index + 1];
}

async function main() {
  const args = process.argv.slice(2);
  const port = Number(option(args, '--port', DEFAULT_PORT));
  const docsDir = resolve(option(args, '--docs', DEFAULT_DOCS_DIR));
  const root = join(docsDir, BUILD_OUTPUT);
  const built = await isFile(join(root, PROBE_PATH));
  if (args.includes('--rebuild') || (!built && !args.includes('--no-build'))) {
    console.log('building the docs in ' + docsDir + ' (about two minutes)');
    await buildDocs(docsDir);
  }
  if (!(await isFile(join(root, PROBE_PATH)))) {
    console.error('no build in ' + root + ': run without --no-build');
    process.exit(1);
  }
  const { port: listening } = await serve(root, { port, log: console.error });
  console.log('docs on http://localhost:' + listening + PROBE_PATH);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    await main();
  } catch (error) {
    console.error('docs-server error: ' + error.message);
    process.exit(1);
  }
}
