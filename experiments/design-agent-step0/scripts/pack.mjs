// Builds the workspace packages the experiment installs and packs each one as a tarball,
// with the same content and manifest that npm publish would ship.
import { spawn, execFile } from 'node:child_process';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const here = dirname(fileURLToPath(import.meta.url));
const experimentRoot = resolve(here, '..');
const repoRoot = resolve(experimentRoot, '..', '..');
const tarballsDir = join(experimentRoot, 'tarballs');
const stagingDir = join(tarballsDir, '.stage');

// The Nx project and the package directory, relative to the repository root.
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

// What npm ships when a package has no `files` field.
const DEFAULT_FILES = ['dist', 'README.md', 'LICENSE', 'CHANGELOG.md'];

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

// Copies the publish content into a staging directory: the manifest as npm publishes it,
// then the `files` entries (or npm's defaults). The package root is never packed directly,
// because its .gitignore would drop dist.
async function stage(dir) {
  const packageRoot = join(repoRoot, dir);
  const manifest = publishManifest(
    JSON.parse(await readFile(join(packageRoot, 'package.json'), 'utf8')),
  );
  const target = join(stagingDir, manifest.name.replace('/', '__'));
  await rm(target, { recursive: true, force: true });
  await mkdir(target, { recursive: true });
  await writeFile(
    join(target, 'package.json'),
    JSON.stringify(manifest, null, 2) + '\n',
  );
  for (const entry of manifest.files ?? DEFAULT_FILES) {
    const source = join(packageRoot, entry);
    if (existsSync(source))
      await cp(source, join(target, entry), { recursive: true });
  }
  if (!existsSync(join(target, 'dist')))
    throw new Error(`${manifest.name} has no dist after its build`);
  return target;
}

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
    packed.push(await pack(await stage(dir)));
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
