// Creates one run: a copy of the consumer template with a brand's theme config and
// one kit variant's files, its node_modules linked to the shared install.
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  statSync,
  symlinkSync,
} from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
export const EXPERIMENT_ROOT = resolve(here, '..');

// Keeps an otherwise empty kit directory in git; it is not part of a run.
const PLACEHOLDER = '.gitkeep';

// Brands, variants and screens become path segments, so they must be plain names.
const SEGMENT = /^[A-Za-z0-9][\w.-]*$/;

function assertSegment(label, value) {
  if (!SEGMENT.test(value))
    throw new Error(
      `invalid ${label} "${value}": use letters, digits, "-", "_" or "."`,
    );
}

function assertExists(path, message) {
  if (!existsSync(path)) throw new Error(message);
}

export function createRun({ brand, variant, screen, root = EXPERIMENT_ROOT }) {
  assertSegment('brand', brand);
  assertSegment('variant', variant);
  assertSegment('screen', screen);

  const brandDir = join(root, 'brands', brand);
  const kitDir = join(brandDir, 'kits', variant);
  const sharedModules = join(root, 'shared', 'node_modules');
  const runDir = join(root, 'runs', brand, variant, screen);

  assertExists(
    join(root, 'template', 'package.json'),
    `no template at ${join(root, 'template')}`,
  );
  assertExists(
    join(brandDir, 'theme.config.ts'),
    `no theme.config.ts for brand "${brand}" in ${brandDir}`,
  );
  assertExists(
    kitDir,
    `no kit directory for variant "${variant}" of brand "${brand}": ${kitDir}`,
  );
  assertExists(
    sharedModules,
    `no shared install at ${sharedModules}: run npm install in shared/ first`,
  );
  if (existsSync(runDir)) throw new Error(`run already exists: ${runDir}`);

  mkdirSync(dirname(runDir), { recursive: true });
  cpSync(join(root, 'template'), runDir, {
    recursive: true,
    filter: (source) => basename(source) !== 'node_modules',
  });
  copyFileSync(
    join(brandDir, 'theme.config.ts'),
    join(runDir, 'theme.config.ts'),
  );
  cpSync(kitDir, runDir, {
    recursive: true,
    filter: (source) => basename(source) !== PLACEHOLDER,
  });
  symlinkSync(
    relative(runDir, sharedModules),
    join(runDir, 'node_modules'),
    'dir',
  );
  return runDir;
}

if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  const [brand, variant, screen] = process.argv.slice(2);
  if (!brand || !variant || !screen) {
    console.error('usage: node scripts/new-run.mjs <brand> <variant> <screen>');
    process.exit(2);
  }
  console.log(createRun({ brand, variant, screen }));
}
