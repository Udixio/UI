import { execFile } from 'node:child_process';
import { mkdir, readFile, realpath, symlink } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);
const REPOSITORY = join(import.meta.dirname, '../..');

/** The published packages: where their dependencies are installed, and the folder they are packed from when it is another one. */
const PACKAGES = {
  '@udixio/core': { source: 'packages/core' },
  '@udixio/motion': { source: 'packages/motion' },
  '@udixio/tailwind': { source: 'packages/tailwind' },
  '@udixio/theme': { source: 'packages/theme' },
  '@udixio/ui-angular': {
    source: 'packages/ui-angular',
    build: 'dist/packages/ui-angular',
  },
  '@udixio/ui-react': { source: 'packages/ui-react' },
  '@udixio/ui-svelte': { source: 'packages/ui-svelte' },
};

/** The icons are linked: they have no dependency of their own, and their 30,000 files take half a minute to pack. */
const LINKED = {
  '@udixio/icons-rounded-400': 'packages/icons/icons-rounded-400',
};

/** Packs every package as a release does. Returns the archive of each. */
export async function packPackages(folder) {
  const packed = await Promise.all(
    Object.entries(PACKAGES).map(async ([name, { source, build = source }]) => {
      const destination = join(folder, name);
      await mkdir(destination, { recursive: true });
      const { stdout } = await run(
        'pnpm',
        ['pack', '--json', '--pack-destination', destination],
        {
          cwd: join(REPOSITORY, build),
          maxBuffer: 64 * 1024 * 1024,
        },
      );
      return [name, JSON.parse(stdout.slice(stdout.indexOf('{'))).filename];
    }),
  );
  return Object.fromEntries(packed);
}

/** The folder of a dependency, from the first of `folders` that has it. */
async function find(name, folders) {
  for (const folder of folders) {
    const found = await realpath(join(folder, 'node_modules', name)).catch(
      () => undefined,
    );
    if (found) return found;
  }
  throw new Error(`${name} is not installed in ${folders.join(', ')}`);
}

/**
 * Installs in `app` its dependencies and theirs, as npm lays them out. A package of the repository comes from its archive, another one from
 * the install of the repository. What a package uses and does not declare is missing, as it is in the app of a user.
 */
export async function installApp(app, dependencies, archives) {
  const installed = new Set();

  async function install(name, folders) {
    if (installed.has(name)) return;
    installed.add(name);
    const target = join(app, 'node_modules', name);
    const local = PACKAGES[name];
    if (local === undefined) {
      await mkdir(dirname(target), { recursive: true });
      const folder = LINKED[name]
        ? join(REPOSITORY, LINKED[name])
        : await find(name, folders);
      await symlink(folder, target, 'dir');
      return;
    }
    await mkdir(target, { recursive: true });
    await run('tar', [
      '-xzf',
      archives[name],
      '-C',
      target,
      '--strip-components=1',
    ]);
    const manifest = JSON.parse(
      await readFile(join(target, 'package.json'), 'utf8'),
    );
    const required = Object.keys({
      ...manifest.dependencies,
      ...manifest.peerDependencies,
    }).filter((each) => !manifest.peerDependenciesMeta?.[each]?.optional);
    for (const each of required)
      await install(each, [
        join(REPOSITORY, local.source),
        import.meta.dirname,
        REPOSITORY,
      ]);
  }

  for (const name of dependencies) await install(name, [import.meta.dirname]);
}
