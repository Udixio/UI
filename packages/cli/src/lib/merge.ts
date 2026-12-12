import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

export interface MergeInput {
  /** The copy as the app has it. */
  yours: string;
  /** The template the copy was made from, or last merged with. */
  base: string;
  /** The template of the installed package. */
  theirs: string;
  labels: { yours: string; base: string; theirs: string };
}

export interface MergeResult {
  content: string;
  /** The number of conflicting hunks left as `<<<<<<<` markers in `content`. */
  conflicts: number;
}

function withTempFiles<T>(
  files: Record<string, string>,
  run: (dir: string) => T,
): T {
  const dir = mkdtempSync(join(tmpdir(), 'udixio-'));
  try {
    for (const [name, content] of Object.entries(files)) {
      const path = join(dir, name);
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, content);
    }
    return run(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function runGit(args: string[], cwd: string) {
  const result = spawnSync('git', args, {
    cwd,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  if (result.error) {
    if ((result.error as NodeJS.ErrnoException).code === 'ENOENT') {
      throw new Error(
        'git is needed to merge and compare copies: install it and run the command again.',
      );
    }
    throw result.error;
  }
  return result;
}

/** A three-way merge of one file, as `git merge` does it: what both sides changed is kept, overlaps are marked. */
export function mergeThreeWay({
  yours,
  base,
  theirs,
  labels,
}: MergeInput): MergeResult {
  return withTempFiles({ yours, base, theirs }, (dir) => {
    const result = runGit(
      [
        'merge-file',
        '-p',
        '-L',
        labels.yours,
        '-L',
        labels.base,
        '-L',
        labels.theirs,
        'yours',
        'base',
        'theirs',
      ],
      dir,
    );
    // git merge-file exits with the number of conflicts, and with a negative number (255 here) on an error.
    if (result.status === null || result.status > 127) {
      throw new Error(`git merge-file failed: ${result.stderr.trim()}`);
    }
    return { content: result.stdout, conflicts: result.status };
  });
}

/** A unified diff between two versions of a file, empty when they are the same. */
export function unifiedDiff(
  before: { label: string; content: string },
  after: { label: string; content: string },
): string {
  return withTempFiles(
    { [before.label]: before.content, [after.label]: after.content },
    (dir) => {
      const result = runGit(
        [
          'diff',
          '--no-index',
          '--no-prefix',
          '--no-color',
          '--',
          before.label,
          after.label,
        ],
        dir,
      );
      // git diff --no-index exits with 1 when the files differ.
      if (result.status !== 0 && result.status !== 1) {
        throw new Error(`git diff failed: ${result.stderr.trim()}`);
      }
      return result.stdout;
    },
  );
}

const CONFLICT_START = /^<{7}(?: |$)/m;
const CONFLICT_END = /^>{7}(?: |$)/m;

/** Whether a file still holds the markers of an unresolved conflict. */
export const hasConflictMarkers = (content: string): boolean =>
  CONFLICT_START.test(content) && CONFLICT_END.test(content);
