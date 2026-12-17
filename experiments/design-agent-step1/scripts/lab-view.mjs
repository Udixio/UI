// The pictures of the project's page that the user simulator is shown after an agent turn. A digest of the page's
// sources says whether the page changed since the last picture (digestPageSources); when it did, the reference capture
// of the page at one width takes the pictures, from the project's own vite server, which is stopped after the capture
// (capturePageView). createPageViewFeed keeps the digest from one agent turn to the next.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstat, mkdir, open, readFile, rm, writeFile } from 'node:fs/promises';
import { constants as osConstants } from 'node:os';
import { join, relative, resolve, sep } from 'node:path';
import { freePort } from './free-port.mjs';
import { filesUnder } from './lab-share.mjs';
import { DEFAULT_LOCALE } from './reference-options.mjs';
import { viewportFor } from './reference-viewports.mjs';

// The digest covers every regular file under each of PAGE_SOURCE_DIRS, and each of PAGE_SOURCE_FILES that exists: what
// the page is built and served from (the sources, the public folder, the build and style configurations).
export const PAGE_SOURCE_DIRS = ['src', 'public'];
export const PAGE_SOURCE_FILES = [
  'index.html',
  'theme.config.ts',
  'vite.config.ts',
  'vite.config.js',
  'package.json',
  'tailwind.config.ts',
  'tailwind.config.js',
];
// The project's vite config, which the config of the page server wraps: the first of these that exists.
export const VITE_CONFIG_FILES = ['vite.config.ts', 'vite.config.js'];
// The page server is the project's own vite, run by node from the install: npx may download, and vite keeps its
// dependency cache in the install. Its config, written in the cache folder, sets the cache to that folder.
export const VITE_ENTRY = join('node_modules', 'vite', 'bin', 'vite.js');
export const CACHE_CONFIG_FILE = 'vite.cache.config.mjs';
// The output of the page server goes to SERVER_LOG_FILE in the turn's folder; the last SERVER_LOG_TAIL_LINES lines of
// it go into the error of a server that failed.
export const SERVER_LOG_FILE = 'server.log';
export const SERVER_LOG_TAIL_LINES = 15;
// The longest wait for the server to answer 200, the pause between two probes, the longest probe, the longest wait for
// the server's process group to end before it is killed, and the longest capture of the page.
export const PAGE_SERVER_START_TIMEOUT_MS = 60000;
export const PAGE_SERVER_POLL_MS = 250;
export const PAGE_SERVER_PROBE_TIMEOUT_MS = 2000;
export const PAGE_SERVER_STOP_TIMEOUT_MS = 5000;
export const PAGE_CAPTURE_TIMEOUT_MS = 300000;
// The signals that end the lab while a page server runs, and the base of the exit code of a process ended by a signal.
export const PAGE_SERVER_SIGNALS = ['SIGINT', 'SIGTERM', 'SIGHUP'];
export const SIGNAL_EXIT_BASE = 128;
// The separator between the lines of a message that is kept on one line.
export const LINE_SEPARATOR = ' | ';
// What each picture shows, in the words the simulator reads.
export const PICTURE_WHAT = {
  firstScreen: 'the first screen, as the page opens',
  page: 'the whole page, top to bottom, reduced to fit: read it for the layout, not for the size of its text',
  load: 'the page as it loads: frames in time order, left to right then top to bottom, each labelled with its time',
  scroll:
    'the page while it is scrolled: frames in order, left to right then top to bottom, each labelled with its scroll position',
};

const sleep = (ms) =>
  new Promise((resolveSleep) => setTimeout(resolveSleep, ms));
const byName = (a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);

// The pictures a reference capture of width writes for the page, in the order the simulator is shown them: the name of
// the file in the capture folder, and what it shows.
export function pictureFiles(width) {
  return [
    {
      name: 'first-screen-' + width + 'x' + viewportFor(width).height + '.png',
      what: PICTURE_WHAT.firstScreen,
    },
    { name: 'page-' + width + '.png', what: PICTURE_WHAT.page },
    { name: 'film-load-' + width + '.png', what: PICTURE_WHAT.load },
    { name: 'film-scroll-' + width + '.png', what: PICTURE_WHAT.scroll },
  ];
}

// Whether path is a regular file: a symbolic link is not one, and a path that is not there is not one either.
const isRegularFile = (path) =>
  lstat(path).then(
    (stats) => stats.isFile(),
    () => false,
  );

// The non-blank lines of a text, trimmed.
export const nonBlankLines = (text) =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '');

// A message kept on one line: its non-blank lines joined by LINE_SEPARATOR.
export const singleLine = (text) => nonBlankLines(text).join(LINE_SEPARATOR);

// The absolute paths of the page's sources: the files under PAGE_SOURCE_DIRS, then the PAGE_SOURCE_FILES that exist.
async function pageSourcePaths(projectDir) {
  const named = await Promise.all(
    PAGE_SOURCE_FILES.map(async (name) => {
      const path = join(projectDir, name);
      return (await isRegularFile(path)) ? [path] : [];
    }),
  );
  const folders = await Promise.all(
    PAGE_SOURCE_DIRS.map((dir) => filesUnder(join(projectDir, dir))),
  );
  return [...folders.flat(), ...named.flat()];
}

// A SHA-256 over the paths and the bytes of the page's sources, taken in path order. It changes when a source changes,
// is added or is removed, and not when anything else in the project does.
export async function digestPageSources(projectDir) {
  const entries = await Promise.all(
    (await pageSourcePaths(projectDir)).map(async (path) => ({
      name: relative(projectDir, path).split(sep).join('/'),
      bytes: await readFile(path),
    })),
  );
  const hash = createHash('sha256');
  for (const { name, bytes } of entries.sort(byName)) {
    hash.update(name + '\0' + bytes.length + '\0');
    hash.update(bytes);
  }
  return hash.digest('hex');
}

// The first of VITE_CONFIG_FILES that the project has, as a path, or null when it has none.
async function projectViteConfig(projectDir) {
  for (const name of VITE_CONFIG_FILES) {
    const path = join(projectDir, name);
    if (await isRegularFile(path)) return path;
  }
  return null;
}

// Writes the config that vite is given into cacheDir and resolves its path: the project's own config (when it has one)
// with cacheDir set, so that the dependency cache is kept outside the install the project links to.
export async function writeCacheConfig(projectDir, cacheDir) {
  await mkdir(cacheDir, { recursive: true });
  const base = await projectViteConfig(projectDir);
  const cache = '  cacheDir: ' + JSON.stringify(cacheDir) + ',';
  const lines =
    base === null
      ? ['export default {', cache, '};']
      : [
          'import base from ' + JSON.stringify(base) + ';',
          'export default async (env) => ({',
          '  ...(typeof base === "function" ? await base(env) : await base),',
          cache,
          '});',
        ];
  const path = join(cacheDir, CACHE_CONFIG_FILE);
  await writeFile(path, lines.join('\n') + '\n');
  return path;
}

// The arguments of the page server: the project's vite, with its config, on the port, strictly on that port.
export function pageServerArgs({ projectDir, port, configFile }) {
  return [
    join(projectDir, VITE_ENTRY),
    '--config',
    configFile,
    '--port',
    String(port),
    '--strictPort',
  ];
}

// The default server: the project's vite run by node in projectDir, its output in logFile, as a detached child so that
// its process group can be stopped as a whole. Resolves the child.
export async function startPageServer({ projectDir, port, cacheDir, logFile }) {
  const configFile = await writeCacheConfig(projectDir, cacheDir);
  const log = await open(logFile, 'w');
  try {
    return spawn(
      process.execPath,
      pageServerArgs({ projectDir, port, configFile }),
      { cwd: projectDir, detached: true, stdio: ['ignore', log.fd, log.fd] },
    );
  } finally {
    await log.close();
  }
}

// Whether url answers 200 now.
async function answersOk(url) {
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(PAGE_SERVER_PROBE_TIMEOUT_MS),
    });
    await response.arrayBuffer();
    return response.status === 200;
  } catch {
    return false;
  }
}

// An error that says what went wrong with a page server, followed by the last lines of its log, which say why.
async function serverError(message, logFile) {
  const log = await readFile(logFile, 'utf8').catch(() => '');
  const tail = nonBlankLines(log).slice(-SERVER_LOG_TAIL_LINES);
  return new Error(
    tail.length === 0
      ? message
      : message +
          '; the last lines of the server log: ' +
          tail.join(LINE_SEPARATOR),
  );
}

// Resolves once url answers 200. Rejects at once when the server has stopped, and when it has not answered within
// timeoutMs.
async function waitForPage(url, { hasStopped, timeoutMs, logFile }) {
  const deadline = Date.now() + timeoutMs;
  while (!(await answersOk(url))) {
    if (hasStopped())
      throw await serverError(
        'the page server stopped before ' + url + ' answered',
        logFile,
      );
    if (Date.now() >= deadline)
      throw await serverError(
        url + ' did not answer 200 within ' + timeoutMs + ' ms',
        logFile,
      );
    await sleep(PAGE_SERVER_POLL_MS);
  }
}

// A function that tells whether the child has stopped: an exit, or a failure to start (an error event, which is then
// not an unhandled one).
function trackStop(child) {
  let stopped = false;
  const mark = () => {
    stopped = true;
  };
  child.on('exit', mark);
  child.on('error', mark);
  return () => stopped;
}

// Sends signal to the process group led by pid. A group with no process left gets nothing.
function signalGroup(pid, signal) {
  try {
    process.kill(-pid, signal);
  } catch (error) {
    if (error.code !== 'ESRCH') throw error;
  }
}

// Whether the process group led by pid still has a process: one that is there but may not be signalled counts.
function groupAlive(pid) {
  try {
    process.kill(-pid, 0);
    return true;
  } catch (error) {
    return error.code === 'EPERM';
  }
}

// Resolves whether the process group is gone, within timeoutMs.
async function waitGroupGone(pid, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (groupAlive(pid)) {
    if (Date.now() >= deadline) return false;
    await sleep(PAGE_SERVER_POLL_MS);
  }
  return true;
}

// Stops a page server: SIGTERM to its whole process group, then SIGKILL to what is still there after stopTimeoutMs.
// Resolves once the group has no process left.
export async function stopPageServer(
  child,
  stopTimeoutMs = PAGE_SERVER_STOP_TIMEOUT_MS,
) {
  if (child.pid === undefined) return;
  const { pid } = child;
  signalGroup(pid, 'SIGTERM');
  if (await waitGroupGone(pid, stopTimeoutMs)) return;
  signalGroup(pid, 'SIGKILL');
  await waitGroupGone(pid, stopTimeoutMs);
}

// Stops the page server's process group when the lab is interrupted: on each of PAGE_SERVER_SIGNALS, the group is killed
// and the process exits with the code of the signal (SIGNAL_EXIT_BASE plus its number), since a handler cannot wait for
// stopPageServer. Resolves the function that removes the handlers.
export function stopOnSignals(child) {
  const handlers = PAGE_SERVER_SIGNALS.map((signal) => {
    const handler = () => {
      if (child.pid !== undefined) signalGroup(child.pid, 'SIGKILL');
      process.exit(SIGNAL_EXIT_BASE + osConstants.signals[signal]);
    };
    process.on(signal, handler);
    return [signal, handler];
  });
  return () => {
    for (const [signal, handler] of handlers) process.off(signal, handler);
  };
}

// The reference capture of the page at width, as capture-reference.mjs --widths <width> --film <width> takes it. The
// capture module is loaded on first use, so that a lab that takes no picture needs no browser.
export async function captureReferencePage({ url, outDir, width }) {
  const { captureReferenceSet } = await import('./reference-set.mjs');
  await captureReferenceSet(url, outDir, {
    widths: [width],
    blocks: null,
    film: [width],
    locale: DEFAULT_LOCALE,
  });
}

// The promise's outcome, or a rejection once ms have passed: the capture of a page that never ends must not hold the lab.
async function withDeadline(promise, ms) {
  let timer;
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(
      () => reject(new Error('the capture did not end within ' + ms + ' ms')),
      ms,
    );
  });
  try {
    return await Promise.race([promise, deadline]);
  } finally {
    clearTimeout(timer);
  }
}

// The pictures of width that exist in outDir, as { path, what } with absolute paths, in pictureFiles order.
async function existingPictures(outDir, width) {
  const found = await Promise.all(
    pictureFiles(width).map(async ({ name, what }) => {
      const path = join(outDir, name);
      return (await isRegularFile(path)) ? [{ path, what }] : [];
    }),
  );
  return found.flat();
}

// Captures the page of the project at width into outDir, which is emptied first: a page server of the project on a free
// port, its output in outDir/SERVER_LOG_FILE, the capture once the server answers 200, then the server stopped, also when
// the capture fails. Resolves the pictures the capture left. serve({ projectDir, port, cacheDir, logFile }) starts the
// server (default startPageServer); capture({ url, outDir, width }) takes the pictures (default captureReferencePage).
// The server must answer within startTimeoutMs, the capture end within captureTimeoutMs, and the server's group end
// within stopTimeoutMs of the stop.
export async function capturePageView({
  projectDir,
  outDir,
  width,
  cacheDir,
  serve = startPageServer,
  capture = captureReferencePage,
  startTimeoutMs = PAGE_SERVER_START_TIMEOUT_MS,
  stopTimeoutMs = PAGE_SERVER_STOP_TIMEOUT_MS,
  captureTimeoutMs = PAGE_CAPTURE_TIMEOUT_MS,
}) {
  const target = resolve(outDir);
  await rm(target, { recursive: true, force: true });
  await mkdir(target, { recursive: true });
  const port = await freePort();
  const logFile = join(target, SERVER_LOG_FILE);
  const server = await serve({ projectDir, port, cacheDir, logFile });
  const hasStopped = trackStop(server);
  const releaseSignals = stopOnSignals(server);
  try {
    const url = 'http://localhost:' + port + '/';
    await waitForPage(url, { hasStopped, timeoutMs: startTimeoutMs, logFile });
    await withDeadline(
      capture({ url, outDir: target, width }),
      captureTimeoutMs,
    );
    return await existingPictures(target, width);
  } finally {
    try {
      await stopPageServer(server, stopTimeoutMs);
    } finally {
      releaseSignals();
    }
  }
}

// The page views of one conversation: nextView(turn) resolves { pictures } for the agent turn just given. The digest of
// the page is read when the feed is created, so the page as it was before the conversation is never captured; at each
// turn it is read again, and the page is captured into outRoot/<turn> only when its sources changed since the last
// capture. A capture that fails resolves { pictures: [], error } and is not remembered: the next turn tries again.
// cacheDir is where the page server keeps its dependency cache.
export async function createPageViewFeed({
  projectDir,
  outRoot,
  width,
  cacheDir,
  capture = capturePageView,
  digest = digestPageSources,
}) {
  let remembered = await digest(projectDir);
  return async function nextView(turn) {
    try {
      const current = await digest(projectDir);
      if (current === remembered) return { pictures: [] };
      const pictures = await capture({
        projectDir,
        outDir: join(outRoot, String(turn).padStart(2, '0')),
        width,
        cacheDir,
      });
      remembered = current;
      return { pictures };
    } catch (error) {
      return { pictures: [], error: singleLine(error.message) };
    }
  };
}
