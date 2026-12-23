// Checks that every @udixio/* package in the shared install came from a local tarball.
// npm happily resolves an exact-version internal dependency from the registry, so this is
// the check that makes a tarball install fail loudly. Run it after npm install in shared/.
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PACKAGES } from './pack.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const experimentRoot = resolve(here, '..');

const NODE_MODULES = 'node_modules/';
const UDIXIO_KEY = /(^|\/)node_modules\/@udixio\/[^/]+$/;
const FILE_PREFIX = 'file:';

// Returns one message per problem; an empty list means the install is the tarballs.
// expectedNames are the packages the install must contain at its top level.
export async function findInstallProblems(sharedDir, expectedNames) {
  const tarballsDir = join(dirname(sharedDir), 'tarballs');
  const lock = JSON.parse(
    await readFile(join(sharedDir, 'package-lock.json'), 'utf8'),
  );
  const packages = lock.packages ?? {};
  const problems = [];

  for (const name of expectedNames) {
    if (!packages[NODE_MODULES + name])
      problems.push(`${name} is not in the install`);
  }

  const udixioKeys = Object.keys(packages).filter((key) =>
    UDIXIO_KEY.test(key),
  );
  for (const key of udixioKeys) {
    const entry = packages[key];
    const resolved = entry.resolved ?? '';
    if (!resolved.startsWith(FILE_PREFIX)) {
      problems.push(
        `${key} resolves to ${resolved || 'nothing'}, not from a local tarball`,
      );
      continue;
    }
    const tarball = resolve(sharedDir, resolved.slice(FILE_PREFIX.length));
    if (!tarball.startsWith(tarballsDir + sep)) {
      problems.push(`${key} resolves to ${tarball}, outside tarballs/`);
    } else if (!existsSync(tarball)) {
      problems.push(`${key} points to a missing tarball: ${tarball}`);
    }

    const manifest = join(sharedDir, key, 'package.json');
    if (!existsSync(manifest)) {
      problems.push(`${key} is not installed in node_modules`);
    } else {
      const { version } = JSON.parse(await readFile(manifest, 'utf8'));
      if (version !== entry.version)
        problems.push(
          `${key} is installed as ${version}, the lock says ${entry.version}`,
        );
    }
  }

  const installedScope = join(sharedDir, NODE_MODULES, '@udixio');
  if (existsSync(installedScope)) {
    for (const name of await readdir(installedScope)) {
      const key = `${NODE_MODULES}@udixio/${name}`;
      if (!packages[key])
        problems.push(`@udixio/${name} is in node_modules but not in the lock`);
    }
  }
  return problems;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const sharedDir = join(experimentRoot, 'shared');
  const expectedNames = PACKAGES.map(({ project }) => project);
  const problems = await findInstallProblems(sharedDir, expectedNames);
  if (problems.length > 0) {
    console.error(
      `The shared install is not the local tarballs:\n${problems.map((p) => `  - ${p}`).join('\n')}`,
    );
    process.exit(1);
  }
  console.log(
    `verified: ${expectedNames.length} expected @udixio/* packages, all from local tarballs`,
  );
}
