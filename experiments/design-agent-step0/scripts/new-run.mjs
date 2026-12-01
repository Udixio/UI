// Creates one run: a copy of the consumer template with a brand's theme config, the
// brand's head lines (font loading) in its index.html and one kit variant's files,
// its node_modules linked to the shared install.
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
export const EXPERIMENT_ROOT = resolve(here, '..');

// Keeps an otherwise empty kit directory in git; it is not part of a run.
const PLACEHOLDER = '.gitkeep';

// Brands, variants and screens become path segments, so they must be plain names.
const SEGMENT = /^[A-Za-z0-9][\w.-]*$/;

// A brand's optional file of <link> and <style> lines, shared by all its variants.
const BRAND_HEAD = 'head.html';
const HEAD_END = '</head>';

// Inserts the brand's head lines at the end of the run's <head>, indented like its
// other children.
function injectHead(indexPath, headPath) {
  const html = readFileSync(indexPath, 'utf8');
  const at = html.indexOf(HEAD_END);
  if (at === -1)
    throw new Error(`no ${HEAD_END} in ${indexPath} to receive ${headPath}`);
  // Text before </head> on its line: its indentation, unless the head is on one line.
  const before = html.slice(html.lastIndexOf('\n', at) + 1, at);
  const closingIndent = before.trim() === '' ? before : '';
  const lines = readFileSync(headPath, 'utf8')
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => `${closingIndent}  ${line}\n`)
    .join('');
  const lineStart = at - closingIndent.length;
  writeFileSync(
    indexPath,
    html.slice(0, lineStart) + lines + html.slice(lineStart),
  );
}

function assertSegment(label, value) {
  if (!SEGMENT.test(value))
    throw new Error(
      `invalid ${label} "${value}": use letters, digits, "-", "_" or "."`,
    );
}

function assertExists(path, message) {
  if (!existsSync(path)) throw new Error(message);
}

// The directory of one run, after checking that its names are plain path segments.
export function runPath({ brand, variant, screen, root = EXPERIMENT_ROOT }) {
  assertSegment('brand', brand);
  assertSegment('variant', variant);
  assertSegment('screen', screen);
  return join(root, 'runs', brand, variant, screen);
}

export function createRun({ brand, variant, screen, root = EXPERIMENT_ROOT }) {
  const runDir = runPath({ brand, variant, screen, root });
  const brandDir = join(root, 'brands', brand);
  const kitDir = join(brandDir, 'kits', variant);
  const sharedModules = join(root, 'shared', 'node_modules');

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
  const brandHead = join(brandDir, BRAND_HEAD);
  if (existsSync(brandHead)) injectHead(join(runDir, 'index.html'), brandHead);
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
