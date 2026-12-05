import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

/** A temporary project directory for a test: its files by relative path, and the way to remove it. */
export interface TestProject {
  readonly dir: string;
  remove(): Promise<void>;
}

/** Creates a directory with the given files. Only small files go here: /tmp holds few inodes. */
export async function makeProject(
  files: Readonly<Record<string, string>> = {},
): Promise<TestProject> {
  const dir = await mkdtemp(join(tmpdir(), 'design-check-'));
  for (const [path, content] of Object.entries(files)) {
    await mkdir(dirname(join(dir, path)), { recursive: true });
    await writeFile(join(dir, path), content);
  }
  return { dir, remove: () => rm(dir, { recursive: true, force: true }) };
}
