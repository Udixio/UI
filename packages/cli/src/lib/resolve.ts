import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';

/**
 * Finds a package installed for the app, looking in `node_modules` from the root upwards as Node does, but never in
 * global folders: what the CLI reads must be what the app itself builds with.
 */
export function findPackageDir(
  root: string,
  packageName: string,
): string | undefined {
  let dir = root;
  for (;;) {
    const candidate = join(dir, 'node_modules', packageName);
    if (existsSync(join(candidate, 'package.json'))) {
      return candidate;
    }
    const parent = dirname(dir);
    if (parent === dir) return undefined;
    dir = parent;
  }
}
