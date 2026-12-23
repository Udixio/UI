import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { dirname, join, resolve } from 'node:path';
import {
  DESIGN_CONFIG_PATH,
  PORT_PLACEHOLDER,
  type DesignConfig,
} from './design-config';
import { own } from './shutdown';

/** How long a server started here has to answer, and how often it is asked. */
export const START_TIMEOUT_MS = 60000;
export const POLL_INTERVAL_MS = 150;
// One request waits this long for an answer.
const REQUEST_TIMEOUT_MS = 2000;
// A server that ignores the stop signal is killed after this long; the group is looked at this often while it ends.
const STOP_TIMEOUT_MS = 5000;
const STOP_POLL_MS = 100;
// A port found free can be taken before the server binds it, by another run: one more try, twice.
const ATTEMPTS = 3;
// The last characters of a server's output that an error quotes.
const OUTPUT_TAIL = 2000;
const VITE_CONFIGS = ['ts', 'js', 'mjs', 'mts', 'cjs', 'cts'].map(
  (extension) => 'vite.config.' + extension,
);

/** Where the page is served from and how to stop that: stop does nothing for a server that was already running. */
export interface ServedProject {
  /** The origin pages are loaded from, without a trailing slash. */
  readonly origin: string;
  /** How the origin was obtained, for the reports: "--url", "design.json url", "vite on port 5173", ... */
  readonly source: string;
  stop(): Promise<void>;
}

/** What decides how to serve a project. */
export interface ServeRequest {
  readonly projectDir: string;
  /** --url: a server that already runs. */
  readonly url: string | null;
  /** The page that must answer before the server is taken for started. */
  readonly path: string;
  readonly config: DesignConfig;
  /** How long a started server has to answer; START_TIMEOUT_MS by default. */
  readonly startTimeoutMs?: number;
  /** Where what is started is announced, before it runs: stderr by default. */
  readonly announce?: (line: string) => void;
}

/** A server that cannot be had: nothing was given to serve with, or what was started never answered. */
export class ServeError extends Error {}

const NO_SERVER =
  'no server to use. Start your dev server and pass --url <origin>, or set "url" or "command" in ' +
  DESIGN_CONFIG_PATH +
  ', or run the command in a Vite project';

const trimSlash = (origin: string): string => origin.replace(/\/+$/, '');

/** A port the system reports free, from a server it assigns one to and that is closed at once. */
export function freePort(): Promise<number> {
  return new Promise((resolvePort, reject) => {
    const server = createServer();
    server.on('error', reject);
    server.listen(0, () => {
      const address = server.address();
      if (address === null || typeof address === 'string') {
        server.close();
        reject(new Error('the system gave no port'));
        return;
      }
      server.close((error) =>
        error ? reject(error) : resolvePort(address.port),
      );
    });
  });
}

/** Whether the page answers with a success status, redirects followed. */
async function answers(
  url: string,
): Promise<{ ok: boolean; status: number | null }> {
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    return { ok: response.ok, status: response.status };
  } catch {
    return { ok: false, status: null };
  }
}

/** Whether anything answers at an origin: an HTTP response of any status, a redirect included. */
async function respondsAt(origin: string): Promise<boolean> {
  try {
    await fetch(origin, {
      redirect: 'manual',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    return true;
  } catch {
    return false;
  }
}

const sleep = (ms: number): Promise<void> =>
  new Promise((resolveSleep) => setTimeout(resolveSleep, ms));

/** Waits until url answers with a success status, or throws once the timeout passes. A server that ended is not waited for. */
export async function waitForPage(
  url: string,
  {
    timeoutMs = START_TIMEOUT_MS,
    ended = () => false,
  }: { timeoutMs?: number; ended?: () => boolean } = {},
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  let status: number | null = null;
  while (Date.now() < deadline && !ended()) {
    const result = await answers(url);
    if (result.ok) return;
    status = result.status;
    await sleep(POLL_INTERVAL_MS);
  }
  throw new ServeError(
    url +
      (ended()
        ? ' was not served: the server ended'
        : status === null
          ? ' did not answer in ' + timeoutMs / 1000 + ' s'
          : ' answers with status ' + status),
  );
}

/** Whether a process group still has a process in it: the shell that started a server and what it started. */
function groupAlive(pid: number): boolean {
  try {
    process.kill(-pid, 0);
    return true;
  } catch (error) {
    // EPERM: the group exists but may not be signalled, which is still alive.
    return (error as NodeJS.ErrnoException).code === 'EPERM';
  }
}

/**
 * Stops a command and everything it started: its process group on Unix, asked to end with SIGTERM and killed with
 * SIGKILL once STOP_TIMEOUT_MS has passed, the group being looked at until it is empty (the shell may have ended while
 * its server runs on); its tree on Windows.
 */
async function stopProcess(child: ChildProcess): Promise<void> {
  const pid = child.pid;
  if (pid === undefined) return;
  if (process.platform === 'win32') {
    await new Promise<void>((done) => {
      const killer = spawn('taskkill', ['/pid', String(pid), '/T', '/F'], {
        stdio: 'ignore',
      });
      killer.once('error', () => done());
      killer.once('exit', () => done());
    });
    return;
  }
  const signal = (name: NodeJS.Signals): void => {
    try {
      process.kill(-pid, name);
    } catch {
      // the group is already gone
    }
  };
  signal('SIGTERM');
  const deadline = Date.now() + STOP_TIMEOUT_MS;
  while (groupAlive(pid) && Date.now() < deadline) await sleep(STOP_POLL_MS);
  if (groupAlive(pid)) signal('SIGKILL');
  const killedUntil = Date.now() + STOP_TIMEOUT_MS;
  while (groupAlive(pid) && Date.now() < killedUntil) await sleep(STOP_POLL_MS);
}

interface Started {
  readonly child: ChildProcess;
  readonly output: () => string;
}

function startProcess(
  command: string,
  args: readonly string[],
  { cwd, shell }: { cwd: string; shell: boolean },
): Started {
  const child = spawn(command, args, {
    cwd,
    shell,
    detached: process.platform !== 'win32',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let text = '';
  const collect = (chunk: Buffer): void => {
    text = (text + chunk.toString()).slice(-OUTPUT_TAIL);
  };
  child.stdout?.on('data', collect);
  child.stderr?.on('data', collect);
  return { child, output: () => text };
}

/** Ends what a server started: its group, at once, from the exit of the process. */
function killTree(child: ChildProcess): void {
  if (child.pid === undefined) return;
  if (process.platform === 'win32')
    spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], {
      stdio: 'ignore',
    });
  else
    try {
      process.kill(-child.pid, 'SIGKILL');
    } catch {
      // the group is already gone
    }
}

/**
 * Starts a server on a port and waits for the page; the port is chosen again, up to ATTEMPTS times, when it is not fixed.
 */
async function startOnPort(
  launch: (port: number) => Started,
  {
    fixedPort,
    path,
    source,
    timeoutMs,
  }: {
    fixedPort: number | null;
    path: string;
    source: (port: number) => string;
    timeoutMs: number;
  },
): Promise<ServedProject> {
  let failure: unknown;
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    const port = fixedPort ?? (await freePort());
    const { child, output } = launch(port);
    let spawnError: Error | null = null;
    child.on('error', (error) => (spawnError = error));
    const release = own({
      stop: () => stopProcess(child),
      kill: () => killTree(child),
    });
    const stop = async (): Promise<void> => {
      await stopProcess(child);
      release();
    };
    const origin = 'http://localhost:' + port;
    const ended = () => child.exitCode !== null || spawnError !== null;
    try {
      await waitForPage(origin + path, { timeoutMs, ended });
    } catch (error) {
      const endedEarly = ended();
      await stop();
      const reason = error instanceof Error ? error.message : String(error);
      const quoted = output().trim();
      failure = new ServeError(
        (spawnError
          ? 'could not start: ' + (spawnError as Error).message + '. '
          : '') +
          reason +
          (quoted ? '\n' + quoted : ''),
      );
      // A server that ended at once may have lost its port to another run: the next port is tried. One that is alive and
      // did not answer in time is not started again, the wait for it being the long one.
      if (fixedPort !== null || !endedEarly) break;
      continue;
    }
    return { origin, source: source(port), stop };
  }
  throw failure;
}

/**
 * The vite the project has, as the path of its script: the vite package of the closest node_modules above the project
 * directory (a monorepo hoists it), not one the environment would add to the lookup. Null when there is none.
 */
export function resolveViteScript(projectDir: string): string | null {
  for (let directory = resolve(projectDir); ; directory = dirname(directory)) {
    const manifestPath = join(
      directory,
      'node_modules',
      'vite',
      'package.json',
    );
    if (existsSync(manifestPath)) {
      const { bin } = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
        bin?: string | Record<string, string>;
      };
      const script = typeof bin === 'string' ? bin : bin?.vite;
      return script ? join(dirname(manifestPath), script) : null;
    }
    if (dirname(directory) === directory) return null;
  }
}

/** Whether the project is a Vite project: it depends on vite or has a vite config. */
export async function isViteProject(projectDir: string): Promise<boolean> {
  if (VITE_CONFIGS.some((name) => existsSync(join(projectDir, name))))
    return true;
  try {
    const manifest = JSON.parse(
      await readFile(join(projectDir, 'package.json'), 'utf8'),
    ) as Record<string, Record<string, string> | undefined>;
    return Boolean(
      manifest.dependencies?.vite ?? manifest.devDependencies?.vite,
    );
  } catch {
    return false;
  }
}

const noopServed = (origin: string, source: string): ServedProject => ({
  origin: trimSlash(origin),
  source,
  stop: async () => undefined,
});

/** How a project's page would be served: a server that already runs, a command or Vite to start, or nothing. */
export type ServingPlan =
  | {
      readonly kind: 'running';
      readonly origin: string;
      readonly source: string;
    }
  | {
      readonly kind: 'command';
      readonly command: string;
      readonly port: number | null;
    }
  | { readonly kind: 'vite'; readonly script: string }
  | { readonly kind: 'none'; readonly reason: string };

/**
 * Decides how to serve the project, by the first of these that applies: --url (a server that already runs); the
 * config's url; the config's command, started on a free port (or its port); the config's port (a server that already
 * runs there); the project's Vite dev server, started on a free port. Nothing is started.
 */
export async function planServing({
  projectDir,
  url,
  config,
}: Omit<ServeRequest, 'path'>): Promise<ServingPlan> {
  if (url !== null) return { kind: 'running', origin: url, source: '--url' };
  if (config.url !== undefined)
    return {
      kind: 'running',
      origin: config.url,
      source: DESIGN_CONFIG_PATH + ' url',
    };
  if (config.command !== undefined)
    return {
      kind: 'command',
      command: config.command,
      port: config.port ?? null,
    };
  if (config.port !== undefined)
    return {
      kind: 'running',
      origin: 'http://localhost:' + config.port,
      source: DESIGN_CONFIG_PATH + ' port',
    };
  if (await isViteProject(projectDir)) {
    const script = resolveViteScript(projectDir);
    return script === null
      ? {
          kind: 'none',
          reason:
            'the project uses vite but it is not installed: install the dependencies, or pass --url <origin>',
        }
      : { kind: 'vite', script };
  }
  return { kind: 'none', reason: NO_SERVER };
}

/**
 * Serves the project's page as planServing decides. A server started here is stopped by stop(). Throws a ServeError
 * when nothing can be served or what was started never answers.
 */
export async function serveProject(
  request: ServeRequest,
): Promise<ServedProject> {
  const { projectDir, path } = request;
  const timeoutMs = request.startTimeoutMs ?? START_TIMEOUT_MS;
  const announce = request.announce ?? ((line: string) => console.error(line));
  const plan = await planServing(request);
  switch (plan.kind) {
    case 'running':
      if (!(await respondsAt(plan.origin)))
        throw new ServeError(
          'nothing answers at ' +
            plan.origin +
            ' (' +
            plan.source +
            '): start the server, or check that origin',
        );
      return noopServed(plan.origin, plan.source);
    case 'command':
      return startOnPort(
        (port) => {
          const command = plan.command
            .split(PORT_PLACEHOLDER)
            .join(String(port));
          announce('starting "' + command + '", from ' + DESIGN_CONFIG_PATH);
          return startProcess(command, [], { cwd: projectDir, shell: true });
        },
        {
          fixedPort: plan.port,
          path,
          source: (port) => DESIGN_CONFIG_PATH + ' command on port ' + port,
          timeoutMs,
        },
      );
    case 'vite':
      return startOnPort(
        (port) => {
          announce("starting the project's vite on port " + port);
          return startProcess(
            process.execPath,
            [plan.script, '--port', String(port), '--strictPort'],
            { cwd: projectDir, shell: false },
          );
        },
        {
          fixedPort: null,
          path,
          source: (port) => 'vite on port ' + port,
          timeoutMs,
        },
      );
    case 'none':
      throw new ServeError(plan.reason);
  }
}

/** Serves the project, calls callback with what is served, and stops the server it started, whatever the callback does. */
export async function withServedProject<T>(
  request: ServeRequest,
  callback: (served: ServedProject) => Promise<T>,
): Promise<T> {
  const served = await serveProject(request);
  try {
    return await callback(served);
  } finally {
    await served.stop();
  }
}
