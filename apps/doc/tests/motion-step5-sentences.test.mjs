// The sentences of the preview that the new model drops once its four readings are complete (spec §8, D3), and the
// hand-over of a released shared element. Checked on the sources, the READMEs and the MCP's bundled copy: no browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { trackedFiles } from './tracked-files.mjs';

const DOC = fileURLToPath(new URL('../', import.meta.url));
const REPO = fileURLToPath(new URL('../../../', import.meta.url));
const TEXT = new Set([
  '.astro',
  '.ts',
  '.tsx',
  '.mdx',
  '.md',
  '.mjs',
  '.js',
  '.svelte',
  '.json',
  '.html',
]);

/** Every text file under a directory, recursively. */
const walk = (dir) =>
  existsSync(dir)
    ? readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) return walk(path);
        return TEXT.has(extname(name)) ? [path] : [];
      })
    : [];

/** The sentences a finished new model must not hold any more. */
const STALE = [
  /Arrives with step 5\/8/,
  /React and HTML for now/,
  /HTML and React for now/,
];

/** The fixtures of steps 3 and 4 keep their own wording: they are not read. */
const isEarlierFixture = (path) => /\/fixtures\/step[34][^/]*$/.test(path);

/** roadmap.astro is not edited here: the gate sets its status (step 5b, Task 16/16). */
const NOT_READ_HERE = ['pages/motion/roadmap.astro'];

const packageReadmes = () =>
  readdirSync(join(REPO, 'packages'))
    .map((name) => join(REPO, 'packages', name, 'README.md'))
    .filter((path) => existsSync(path));

// Tracked files only: a build output (dist/bundled) may be stale, and src/bundled is git-ignored.
const mcpBundled = () =>
  trackedFiles('packages/mcp/src/bundled', 'packages/mcp/src/lib/bundled').map(
    (path) => join(REPO, path),
  );

test('no page, component, README or bundled MCP copy holds a sentence of the preview', () => {
  const files = [
    ...walk(join(DOC, 'src')),
    ...packageReadmes(),
    ...mcpBundled(),
  ].filter(
    (path) =>
      !isEarlierFixture(path) &&
      !NOT_READ_HERE.some((suffix) => path.endsWith(suffix)),
  );
  const found = [];
  for (const path of files) {
    readFileSync(path, 'utf8')
      .split('\n')
      .forEach((line, index) => {
        for (const pattern of STALE) {
          if (pattern.test(line))
            found.push(`${relative(REPO, path)}:${index + 1}: ${line.trim()}`);
        }
      });
  }
  assert.deepEqual(found, [], `stale sentences:\n${found.join('\n')}`);
});

test('each motion example of the new model has its four files', () => {
  const examples = readdirSync(join(DOC, 'src/examples/react'))
    .filter(
      (name) => /^motion-.*\.tsx$/.test(name) && !/^motion-fixture-/.test(name),
    )
    .map((name) => name.replace(/\.tsx$/, ''));
  assert.ok(examples.length > 0);
  const missing = [];
  for (const name of examples) {
    const files = {
      html: `examples/html/${name}.html`,
      angular: `examples/angular/${name}.ts`,
      svelte: `examples/svelte/${name}.svelte`,
    };
    for (const [framework, path] of Object.entries(files)) {
      if (!existsSync(join(DOC, 'src', path)))
        missing.push(`${name}: ${framework} (${path})`);
    }
  }
  assert.deepEqual(missing, [], `missing readings:\n${missing.join('\n')}`);
});

test('the shared-element hand-over names a released element, whose binding is destroyed, beside a hidden or removed one', () => {
  const source = readFileSync(
    join(DOC, 'src/pages/motion/_shared-elements.astro'),
    'utf8',
  ).replace(/\s+/g, ' ');
  const handovers =
    source.match(
      /after the (?:other|first) one was hidden, removed or released \(its binding destroyed\)/g,
    ) ?? [];
  assert.equal(
    handovers.length,
    2,
    'the page states the 600 ms hand-over twice, with a released element',
  );
});

test('the per-breakpoint example of the README sets a trigger variable with its own utility', () => {
  const readme = readFileSync(join(REPO, 'packages/motion/README.md'), 'utf8');
  assert.match(readme, /class="md:motion-enter-\[fade\]"/);
});
