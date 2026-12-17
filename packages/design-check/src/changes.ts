// The journal of the project's file changes: `.udixio/changes.log`, one JSON line per change that the project's dev
// server saw (`{"at": <ms>, "event": "change"|"add"|"unlink", "file": "<path relative to the project>"}`), written
// by the Vite plugin of this package (`@udixio/design-check/vite`). `.udixio/changes.seen` holds how many bytes of the
// journal have been read, so that each reading takes only what is new.
import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, relative, sep } from 'node:path';

export const CHANGES_LOG = '.udixio/changes.log';
export const CHANGES_SEEN = '.udixio/changes.seen';
/** The changed files whose page maps were found out of date at the last reading: read again until they match. */
export const CHANGES_PENDING = '.udixio/changes.pending';
/** Written when the watcher starts: its start time, so that a reader knows the journal is being kept. */
export const WATCHER_FILE = '.udixio/watcher.json';
/** What the journal never records: the tool's own files, the design files the agent writes, dependencies, builds. */
const IGNORED =
  /^(\.udixio|design|node_modules|dist|\.git|\.svelte-kit|\.angular|\.astro)(\/|$)/;

export type ChangeEvent = 'change' | 'add' | 'unlink';

export interface Change {
  readonly at: number;
  readonly event: ChangeEvent;
  readonly file: string;
}

/** The path of a file relative to the project, with forward slashes; null when it is outside or ignored. */
export function journalPath(project: string, file: string): string | null {
  const path = relative(project, file).split(sep).join('/');
  if (path === '' || path.startsWith('..') || IGNORED.test(path)) return null;
  return path;
}

/** Appends a change to the journal, when the file is one it records. */
export async function recordChange(
  project: string,
  event: ChangeEvent,
  file: string,
  at = Date.now(),
): Promise<void> {
  const path = journalPath(project, file);
  if (path === null) return;
  const log = join(project, CHANGES_LOG);
  await mkdir(dirname(log), { recursive: true });
  await appendFile(log, JSON.stringify({ at, event, file: path }) + '\n');
}

/** Records that the watcher runs. */
export async function recordWatcherStart(project: string, at = Date.now()) {
  const file = join(project, WATCHER_FILE);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify({ startedAt: at }) + '\n');
}

/** Whether a watcher was ever started in the project: without one, the journal says nothing about what changed. */
export async function watcherStarted(project: string): Promise<boolean> {
  return readFile(join(project, WATCHER_FILE)).then(
    () => true,
    () => false,
  );
}

/**
 * The files changed since the last reading, each once, and marks them read. A line that does not parse is skipped. A
 * journal shorter than what was read (it was emptied) is read from its start.
 */
export async function takeChanges(project: string): Promise<string[]> {
  const log = await readFile(join(project, CHANGES_LOG)).catch(() => null);
  if (log === null) return [];
  const seenText = await readFile(join(project, CHANGES_SEEN), 'utf8').catch(
    () => '0',
  );
  let seen = Number.parseInt(seenText, 10) || 0;
  if (seen > log.length) seen = 0;
  const files = new Set<string>();
  for (const line of log.subarray(seen).toString('utf8').split('\n')) {
    if (!line.trim()) continue;
    try {
      const change = JSON.parse(line) as Change;
      if (typeof change.file === 'string') files.add(change.file);
    } catch {
      // A line cut by a crash of the dev server: what it named is caught by the fingerprints.
    }
  }
  await writeFile(join(project, CHANGES_SEEN), String(log.length));
  return [...files].sort();
}

/** The files left pending at the last reading. */
export async function pendingChanges(project: string): Promise<string[]> {
  const text = await readFile(join(project, CHANGES_PENDING), 'utf8').catch(
    () => '',
  );
  return text.split('\n').filter(Boolean);
}

/** Records the files still pending: those whose page maps do not match the code yet. */
export async function setPendingChanges(
  project: string,
  files: readonly string[],
): Promise<void> {
  await mkdir(dirname(join(project, CHANGES_PENDING)), { recursive: true });
  await writeFile(
    join(project, CHANGES_PENDING),
    files.map((f) => f + '\n').join(''),
  );
}
