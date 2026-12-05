import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { PackageManifest } from './project-kind';

/** The package.json of a project as it was written: null when the project has none, or one that is not JSON. */
export async function readManifest(
  projectDir: string,
): Promise<PackageManifest | null> {
  try {
    return JSON.parse(
      await readFile(join(projectDir, 'package.json'), 'utf8'),
    ) as PackageManifest;
  } catch {
    return null;
  }
}
