// Lists the projects that a stable release may tag `latest`: the public packages whose version is not a prerelease.
// A package that the release did not move to a stable version keeps its current `latest`, so `latest` never points
// at a prerelease. Run from the workspace root: prints the Nx project names, comma-separated, or with `--packages` the npm
// names. The two differ: the project of @udixio/ui-angular is ui-angular.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/**
 * @param {{ name: string, packageName?: string, version?: string, private?: boolean }[]} packages
 * @param {'name' | 'packageName'} key - The name to give: of the Nx project, or on npm.
 */
export function stableProjects(packages, key = 'name') {
  return packages
    .filter((pkg) => !pkg.private && typeof pkg.version === 'string' && /^\d+\.\d+\.\d+$/.test(pkg.version))
    .map((pkg) => pkg[key]);
}

async function main() {
  const { createProjectGraphAsync } = await import('@nx/devkit');
  const graph = await createProjectGraphAsync({ exitOnError: true });
  const released = JSON.parse(readFileSync('nx.json', 'utf8')).release?.projects ?? [];
  const roots = released.map((glob) => glob.replace(/\/\*$/, ''));
  const packages = Object.values(graph.nodes)
    .filter((node) => roots.some((root) => node.data.root.startsWith(`${root}/`)))
    .flatMap((node) => {
      try {
        const pkg = JSON.parse(readFileSync(join(node.data.root, 'package.json'), 'utf8'));
        return [{ name: node.name, packageName: pkg.name, version: pkg.version, private: pkg.private === true }];
      } catch {
        return [];
      }
    });
  const names = stableProjects(packages, process.argv.includes('--packages') ? 'packageName' : 'name');
  if (names.length === 0) throw new Error('No public package has a stable version: nothing to tag latest.');
  process.stdout.write(names.sort().join(','));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main();
