import { isAbsolute, join, normalize } from 'node:path';
import ts from 'typescript';
import { pathExists, toPosix } from './lint-paths';

/** The folder a lint reads when the project's tsconfig.json names none. */
export const FALLBACK_SOURCE_FOLDER = 'src';

// The characters that make a segment of a path a pattern rather than a name.
const GLOB = /[*?[\]{}]/;

/**
 * The folders a lint reads when none is named, as paths relative to the project: for each path that the include of
 * tsconfig.json names, the segments before its first glob (src/**\/* is src). src when there is no tsconfig.json, or
 * when its include names none. A pattern that starts at the root (*.ts) names no folder, and is left out.
 */
export async function sourceFolderCandidates(root: string): Promise<string[]> {
  const tsconfig = join(root, 'tsconfig.json');
  const named = (await pathExists(tsconfig)) ? includedFolders(tsconfig) : [];
  return named.length > 0 ? named : [FALLBACK_SOURCE_FOLDER];
}

function includedFolders(tsconfig: string): string[] {
  const { config } = ts.readConfigFile(tsconfig, ts.sys.readFile) as {
    config?: { include?: unknown };
  };
  const include = config?.include;
  if (!Array.isArray(include)) return [];
  const folders = new Set<string>();
  for (const pattern of include) {
    if (typeof pattern !== 'string' || isAbsolute(pattern)) continue;
    const leading: string[] = [];
    for (const segment of toPosix(normalize(pattern)).split('/')) {
      if (segment === '' || segment === '.') continue;
      if (GLOB.test(segment)) break;
      leading.push(segment);
    }
    if (leading.length > 0 && leading[0] !== '..')
      folders.add(leading.join('/'));
  }
  return [...folders];
}
