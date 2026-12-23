// The files git tracks under a set of directories, as paths from the repository root (spec §7.4, D16). A doc test
// reads these instead of walking a folder: an untracked build output or a stale copy is never read.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

/** The repository root; this file is in apps/doc/tests. */
export const REPO = fileURLToPath(new URL('../../../', import.meta.url));

/** The tracked files under each directory, or at each path, as paths from the repository root. */
export function trackedFiles(...dirs) {
  if (dirs.length === 0) return [];
  const out = execFileSync('git', ['ls-files', '--', ...dirs], {
    cwd: REPO,
    encoding: 'utf8',
  });
  return out.split('\n').filter(Boolean);
}
