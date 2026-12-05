import { stat } from 'node:fs/promises';
import { isAbsolute, relative, resolve, sep } from 'node:path';

/** A folder or file the lint was asked to read that does not exist in the project, or lies outside it. */
export class LintPathError extends Error {}

/** Whether a path exists. */
export async function pathExists(path: string): Promise<boolean> {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

/** A path with its separators written as '/', the form the lint names its files in. */
export function toPosix(path: string): string {
  return path.split(sep).join('/');
}

/**
 * The folders and files a lint reads, as the command line names them, as paths relative to the project ('.' for the
 * project itself). Each must exist and lie inside the project.
 */
export async function checkedPaths(
  root: string,
  paths: readonly string[],
): Promise<string[]> {
  const checked: string[] = [];
  for (const path of paths) {
    const absolute = resolve(root, path);
    const inside = relative(root, absolute);
    if (inside === '..' || inside.startsWith('..' + sep) || isAbsolute(inside))
      throw new LintPathError('outside the project: ' + path);
    if (!(await pathExists(absolute)))
      throw new LintPathError('no such file or folder: ' + path);
    checked.push(toPosix(inside) || '.');
  }
  return checked;
}
