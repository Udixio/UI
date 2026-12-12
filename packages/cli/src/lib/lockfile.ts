import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import type { Framework } from './manifest';

export const LOCKFILE_NAME = 'udixio.lock.json';

/** The directory that keeps, for each copied component, the template it was last merged with. */
export const BASE_DIR = '.udixio/base';

/** What the app remembers about one copied component. */
export interface LockEntry {
  framework: Framework;
  /** The adapter package the template comes from. */
  package: string;
  /** The package version of the template last merged into the copy: the merge base of the next update. */
  version: string;
  /** The copy, relative to the project root, with `/` separators. */
  file: string;
}

export interface Lockfile {
  lockfileVersion: 1;
  components: Record<string, LockEntry>;
}

export const lockfilePath = (root: string): string => join(root, LOCKFILE_NAME);

export function readLockfile(root: string): Lockfile {
  const path = lockfilePath(root);
  if (!existsSync(path)) {
    return { lockfileVersion: 1, components: {} };
  }
  const parsed = JSON.parse(readFileSync(path, 'utf8')) as Lockfile;
  if (parsed.lockfileVersion !== 1) {
    throw new Error(
      `${LOCKFILE_NAME} has lockfileVersion ${String(parsed.lockfileVersion)}, which this version of the CLI cannot read.`,
    );
  }
  return parsed;
}

export function writeLockfile(root: string, lockfile: Lockfile): void {
  const components = Object.fromEntries(
    Object.keys(lockfile.components)
      .sort()
      .map((name) => [name, lockfile.components[name]]),
  );
  writeFileSync(
    lockfilePath(root),
    `${JSON.stringify({ ...lockfile, components }, null, 2)}\n`,
  );
}

/** Where the merge base of a copied component is kept. */
export const basePath = (
  root: string,
  name: string,
  entry: LockEntry,
): string => join(root, BASE_DIR, name, basename(entry.file));

export function readBase(root: string, name: string, entry: LockEntry): string {
  const path = basePath(root, name, entry);
  if (!existsSync(path)) {
    throw new Error(
      `The merge base of ${name} is missing (${BASE_DIR}/${name}). Commit ${BASE_DIR} with the copy, or run \`udixio add ${name} --force\` to start again from the package's version.`,
    );
  }
  return readFileSync(path, 'utf8');
}

export function writeBase(
  root: string,
  name: string,
  entry: LockEntry,
  content: string,
): void {
  const path = basePath(root, name, entry);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
}
