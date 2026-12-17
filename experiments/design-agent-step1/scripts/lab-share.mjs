// The files of the project that the user simulator is shown with the agent's message: the regular files under the
// folders of --share, recursively, and among them the ones that are new or whose content changed since the simulator's
// previous turn. The digests are kept in memory for one conversation (createSharedFilesFeed).
import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { isAbsolute, join, relative, sep } from 'node:path';
import { UsageError } from './lab-errors.mjs';

// A --share value is a folder of the project: relative, and with no .. segment that would leave the project.
export function checkShareDir(dir) {
  if (dir === '')
    throw new UsageError(
      '--share takes a folder of the project, got an empty value',
    );
  // A leading slash or backslash is absolute too, whatever the platform.
  if (isAbsolute(dir) || /^[\\/]/.test(dir))
    throw new UsageError(
      '--share takes a folder relative to the project, got ' + dir,
    );
  if (dir.split(/[\\/]/).includes('..'))
    throw new UsageError('--share must not contain .., got ' + dir);
  return dir;
}

// The regular files under a folder, as absolute paths. A folder that is not there has none; a symbolic link is
// neither followed nor listed.
export async function filesUnder(folder) {
  const entries = await readdir(folder, { withFileTypes: true }).catch(
    (error) => {
      if (error.code === 'ENOENT') return [];
      throw error;
    },
  );
  const nested = await Promise.all(
    entries.map((entry) => {
      const path = join(folder, entry.name);
      if (entry.isDirectory()) return filesUnder(path);
      return entry.isFile() ? [path] : [];
    }),
  );
  return nested.flat();
}

// The files under the folders dirs (relative to projectDir), each once, sorted by path. Each file is { path, text,
// digest }: path relative to the project with / separators, text its content read as UTF-8, digest a SHA-256 of its bytes.
export async function readSharedFiles(projectDir, dirs) {
  const found = new Set();
  for (const dir of dirs)
    for (const file of await filesUnder(join(projectDir, checkShareDir(dir))))
      found.add(file);
  const files = [];
  for (const file of [...found].sort()) {
    const bytes = await readFile(file);
    files.push({
      path: relative(projectDir, file).split(sep).join('/'),
      text: bytes.toString('utf8'),
      digest: createHash('sha256').update(bytes).digest('hex'),
    });
  }
  return files;
}

// The files to show the simulator at each of its turns: a function that reads the folders and resolves the files that
// are new or changed since its previous call (the first call gives all of them), as { path, text }. An unchanged file
// is not repeated.
export function createSharedFilesFeed({ projectDir, dirs }) {
  let previous = new Map();
  return async function nextSharedFiles() {
    const current = await readSharedFiles(projectDir, dirs);
    const fresh = current.filter(
      (file) => previous.get(file.path) !== file.digest,
    );
    previous = new Map(current.map((file) => [file.path, file.digest]));
    return fresh.map(({ path, text }) => ({ path, text }));
  };
}
