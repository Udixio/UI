// Makes the node_modules of a lab project an overlay: a real directory whose entries link to the install the run
// uses, plus a packed package placed as real files and the runtime dependencies the install lacks, linked from the
// repository's own install. Nothing is written into the install itself.
import { execFile } from 'node:child_process';
import {
  chmod,
  lstat,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  realpath,
  rename,
  rm,
  stat,
  symlink,
  unlink,
} from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { promisify } from 'node:util';
import { UsageError } from './lab-errors.mjs';

const execFileAsync = promisify(execFile);

// The folders of a package name: 'a' or '@scope/a'.
const nameParts = (name) => name.split('/');

const present = (path) =>
  lstat(path).then(
    () => true,
    () => false,
  );

// Links each entry of the install into the overlay. Scope folders and .bin become folders of the overlay's own, so
// that a package can be added to them without writing into the install.
async function linkInstall(install, target) {
  await mkdir(target);
  for (const entry of await readdir(install)) {
    const path = join(install, entry);
    const folder = entry === '.bin' || entry.startsWith('@');
    if (
      !folder ||
      !(await stat(path).then(
        (s) => s.isDirectory(),
        () => false,
      ))
    ) {
      await symlink(path, join(target, entry));
      continue;
    }
    await mkdir(join(target, entry));
    for (const sub of await readdir(path))
      await symlink(join(path, sub), join(target, entry, sub));
  }
}

// Puts the extracted package at its name in the overlay, in place of a link to the install, and links its binaries
// into the overlay's .bin with the executable bit set, as npm does on install. Resolves the binary names.
async function placePackage(target, manifest, extracted) {
  const parts = nameParts(manifest.name);
  const dest = join(target, ...parts);
  if (parts.length > 1)
    await mkdir(join(target, parts[0]), { recursive: true });
  const previous = await lstat(dest).catch(() => null);
  if (previous?.isSymbolicLink()) await unlink(dest);
  else if (previous) await rm(dest, { recursive: true, force: true });
  await rename(extracted, dest);
  const bins =
    typeof manifest.bin === 'string'
      ? { [parts[parts.length - 1]]: manifest.bin }
      : (manifest.bin ?? {});
  await mkdir(join(target, '.bin'), { recursive: true });
  for (const [bin, path] of Object.entries(bins)) {
    const file = join(dest, path);
    await chmod(file, 0o755);
    const link = join(target, '.bin', bin);
    await rm(link, { force: true });
    await symlink(relative(join(target, '.bin'), file), link);
  }
  return Object.keys(bins);
}

// Where a runtime dependency lives in the repository: pnpm hoists it under .pnpm/node_modules, and a direct
// dependency sits at the root.
async function findInRepository(dep, roots) {
  for (const root of roots) {
    const candidates = [
      join(root, '.pnpm', 'node_modules', ...nameParts(dep)),
      join(root, ...nameParts(dep)),
    ];
    for (const candidate of candidates) {
      const real = await realpath(candidate).catch(() => null);
      if (real) return real;
    }
  }
  return null;
}

// Links the runtime dependencies that the overlay does not hold yet, from the repository's install.
async function linkDependencies(target, manifest, roots) {
  const linked = [];
  for (const dep of Object.keys(manifest.dependencies ?? {})) {
    const link = join(target, ...nameParts(dep));
    if (await present(link)) continue;
    const source = await findInRepository(dep, roots);
    if (!source)
      throw new UsageError(
        'the runtime dependency ' +
          dep +
          ' of ' +
          manifest.name +
          ' is in neither the shared install nor ' +
          roots.join(', '),
      );
    if (nameParts(dep).length > 1)
      await mkdir(join(target, nameParts(dep)[0]), { recursive: true });
    await symlink(source, link);
    linked.push(dep);
  }
  return linked;
}

// Installs a packed package (the .tgz of npm pack) into project/node_modules, an overlay of the base install.
// Resolves { name, version, bin, linked }: the binary names, and the dependencies linked from the repository.
export async function installPackage({
  project,
  tarball,
  base,
  fallbackNodeModules = [],
}) {
  const archive = resolve(tarball);
  await stat(archive).catch(() => {
    throw new UsageError('no such package tarball: ' + archive);
  });
  const target = join(project, 'node_modules');
  await linkInstall(await realpath(base), target);
  const scratch = await mkdtemp(join(dirname(project), '.package-'));
  try {
    await execFileAsync('tar', ['-xzf', archive, '-C', scratch]);
    const extracted = join(scratch, 'package');
    const manifest = JSON.parse(
      await readFile(join(extracted, 'package.json'), 'utf8'),
    );
    const bin = await placePackage(target, manifest, extracted);
    const linked = await linkDependencies(
      target,
      manifest,
      fallbackNodeModules,
    );
    return { name: manifest.name, version: manifest.version, bin, linked };
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
}
