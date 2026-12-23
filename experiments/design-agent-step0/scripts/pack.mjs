// Builds the workspace packages the experiment installs and packs each one as a tarball,
// with the same content and manifest that npm publish would ship.
import { spawn, execFile } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import {
  copyFile,
  glob,
  mkdir,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises';
import { dirname, join, matchesGlob, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const here = dirname(fileURLToPath(import.meta.url));
const experimentRoot = resolve(here, '..');
const repoRoot = resolve(experimentRoot, '..', '..');
const tarballsDir = join(experimentRoot, 'tarballs');
const stagingDir = join(tarballsDir, '.stage');

// The Nx project and the package directory, relative to the repository root. The
// project names are the npm package names.
export const PACKAGES = [
  { project: '@udixio/theme', dir: 'packages/theme' },
  { project: '@udixio/tailwind', dir: 'packages/tailwind' },
  { project: '@udixio/motion', dir: 'packages/motion' },
  { project: '@udixio/core', dir: 'packages/core' },
  { project: '@udixio/ui-react', dir: 'packages/ui-react' },
  {
    project: '@udixio/icons-rounded-400',
    dir: 'packages/icons/icons-rounded-400',
  },
];

// The experiment's own substitution for a package without a `files` field. npm would
// ship every file its ignore rules keep, and the root .gitignore lists dist, so npm would
// drop the build output; this list keeps the conventional publish content instead.
const DEFAULT_FILES = ['dist', 'README.md', 'LICENSE', 'CHANGELOG.md'];

// Entries that may be absent: npm ships a README and a LICENSE when they exist, and the
// build copies the license into dist, so a package root often has none. A missing entry
// outside this list is an error.
const OPTIONAL_ENTRIES = new Set(['README.md', 'LICENSE', 'CHANGELOG.md']);

// publishConfig keys that npm reads as publish options rather than manifest fields.
const PUBLISH_OPTIONS = new Set(['access', 'provenance', 'registry', 'tag']);

// npm applies publishConfig when it publishes, not when it packs. Without this step the
// tarball keeps the workspace's development exports (src/*.ts), which a consumer build
// cannot resolve.
export function publishManifest(manifest) {
  const { publishConfig = {}, ...rest } = manifest;
  const overrides = Object.fromEntries(
    Object.entries(publishConfig).filter(([key]) => !PUBLISH_OPTIONS.has(key)),
  );
  return { ...rest, ...overrides };
}

// Expands a files field the way npm reads it: a plain entry names a file or a directory
// (a directory brings everything under it), a glob selects the files it matches, and a
// leading "!" removes from the selection whatever the entries before it matched.
// An entry that matches no file is an error: dropping it silently would ship a package
// without what its manifest promises.
export async function selectFiles(packageRoot, entries) {
  const includes = entries.filter((entry) => !entry.startsWith('!'));
  const excludes = entries
    .filter((entry) => entry.startsWith('!'))
    .map((entry) => entry.slice(1));
  const selected = new Set();
  for (const entry of includes) {
    const pattern = isDirectory(join(packageRoot, entry))
      ? `${entry.replace(/\/+$/, '')}/**/*`
      : entry;
    let matched = 0;
    for await (const path of glob(pattern, { cwd: packageRoot })) {
      if (!isFile(join(packageRoot, path))) continue;
      matched++;
      const excluded = excludes.some(
        (exclude) =>
          matchesGlob(path, exclude) || matchesGlob(path, `${exclude}/**`),
      );
      if (!excluded) selected.add(path);
    }
    if (matched === 0) throw new Error(`files entry matches nothing: ${entry}`);
  }
  return [...selected].sort();
}

function isDirectory(path) {
  return existsSync(path) && statSync(path).isDirectory();
}

function isFile(path) {
  return existsSync(path) && statSync(path).isFile();
}

// Writes the publish content of one package into target: the manifest as npm publishes it,
// then the files selected by its files field (or the defaults that exist).
export async function stagePackage(packageRoot, target) {
  const manifest = publishManifest(
    JSON.parse(await readFile(join(packageRoot, 'package.json'), 'utf8')),
  );
  await rm(target, { recursive: true, force: true });
  await mkdir(target, { recursive: true });
  await writeFile(
    join(target, 'package.json'),
    JSON.stringify(manifest, null, 2) + '\n',
  );
  const entries = (manifest.files ?? DEFAULT_FILES).filter(
    (entry) =>
      !OPTIONAL_ENTRIES.has(entry) || existsSync(join(packageRoot, entry)),
  );
  for (const file of await selectFiles(packageRoot, entries)) {
    await mkdir(dirname(join(target, file)), { recursive: true });
    await copyFile(join(packageRoot, file), join(target, file));
  }
  return target;
}

function runSerially(command, args, cwd) {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(command, args, { cwd, stdio: 'inherit' });
    child.on('error', reject);
    child.on('exit', (code) => {
      if (code === 0) resolvePromise();
      else
        reject(new Error(`${command} ${args.join(' ')} exited with ${code}`));
    });
  });
}

// --skip-sync: the workspace's TypeScript project references are out of sync on the
// base branch (packages/ui-*/tsconfig.lib.json miss the motion reference), and Nx
// refuses to build until they are synced. The experiment does not edit packages/, so it
// skips that check; the gap is logged in log/gaps.jsonl.
async function build(project) {
  await runSerially(
    'pnpm',
    ['nx', 'run', `${project}:build`, '--parallel=1', '--skip-sync'],
    repoRoot,
  );
}

// Packs from the staging directory, never from the package root: the root's .gitignore
// would drop dist. --ignore-scripts skips prepack, which would rebuild the icon package.
async function pack(stagePath) {
  const { stdout } = await execFileAsync(
    'npm',
    ['pack', '--json', '--ignore-scripts', '--pack-destination', tarballsDir],
    { cwd: stagePath, maxBuffer: 64 * 1024 * 1024 },
  );
  const [{ filename, name, version }] = JSON.parse(stdout);
  return { filename, name, version };
}

export async function packAll() {
  await rm(tarballsDir, { recursive: true, force: true });
  await mkdir(tarballsDir, { recursive: true });
  const packed = [];
  for (const { project, dir } of PACKAGES) {
    await build(project);
    const target = join(stagingDir, project.replace('/', '__'));
    packed.push(await pack(await stagePackage(join(repoRoot, dir), target)));
  }
  await rm(stagingDir, { recursive: true, force: true });
  return packed;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const packed = await packAll();
  for (const { filename, name, version } of packed) {
    console.log(`${name}@${version} -> tarballs/${filename}`);
  }
}
