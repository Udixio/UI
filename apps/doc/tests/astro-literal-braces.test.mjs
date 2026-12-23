// Astro reads a literal brace in a template's text as the start of an expression:
// `<code>motion({ presence: 'toast' })</code>` fails the build, and a brace that
// compiles can still render the wrong text. The fix is to write the brace as an
// entity (&#123; and &#125;), as motion/recipes/_accordion.astro does.
// This guard runs the compiler that astro ships over every page and fails on any
// error it reports, so a literal brace or an unclosed tag fails here, not in a build.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

// The compiler is astro's own dependency, not one of apps/doc's, so resolve it from astro.
const requireFromHere = createRequire(import.meta.url);
const compilerPath = createRequire(
  requireFromHere.resolve('astro/package.json'),
).resolve('@astrojs/compiler-rs');
const { parse } = await import(pathToFileURL(compilerPath).href);

const srcRoot = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');

function astroFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return astroFiles(path);
    return name.endsWith('.astro') ? [path] : [];
  });
}

// The compiler's error messages for a source, each with its line.
function compileErrors(source) {
  return parse(source)
    .diagnostics.filter((diagnostic) => diagnostic.severity === 'error')
    .map(
      (diagnostic) =>
        `${diagnostic.labels[0]?.line ?? '?'}: ${diagnostic.text}`,
    );
}

test('the guard reports a literal brace in template text and accepts the entity', () => {
  assert.notEqual(
    compileErrors("<p><code>motion({ presence: 'toast' })</code></p>").length,
    0,
  );
  assert.deepEqual(
    compileErrors(
      "<p><code>motion(&#123; presence: 'toast' &#125;)</code></p>",
    ),
    [],
  );
  assert.deepEqual(
    compileErrors('<p>{count} {items.map(({ key }) => <li>{key}</li>)}</p>'),
    [],
  );
});

test('every page compiles: no literal brace or unclosed tag in template text', () => {
  const failures = [];
  for (const file of astroFiles(srcRoot)) {
    for (const error of compileErrors(readFileSync(file, 'utf8'))) {
      failures.push(`${relative(srcRoot, file)}:${error}`);
    }
  }
  assert.deepEqual(
    failures,
    [],
    'Write a literal brace as &#123; and &#125; in template text.',
  );
});
