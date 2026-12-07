import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { staticClosure } from './dist-closure.mjs';

/** A build on disk: each key a file of the folder, each value its source. */
function build(files) {
  const dir = mkdtempSync(join(tmpdir(), 'dist-closure-'));
  for (const [file, code] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, file)), { recursive: true });
    writeFileSync(join(dir, file), code);
  }
  return dir;
}

test('a specifier is resolved against the folder of the file that writes it, not the root of the build', (t) => {
  // The shape of the build that broke the size tooling: a root chunk imports a provider in a subfolder, and the provider
  // imports a chunk at the root with `../`.
  const dir = build({
    'index.js': 'import { a } from "./play-x.js";\nexport { a };\n',
    'play-x.js':
      'import { w } from "./providers/waapi.js";\nexport const a = w;\n',
    'providers/waapi.js':
      'import { f } from "../svg-fields-x.js";\nexport { f as w };\n',
    'svg-fields-x.js': 'export const f = 1;\n',
  });
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  assert.deepEqual(staticClosure(dir, 'index.js'), [
    'index.js',
    'play-x.js',
    'providers/waapi.js',
    'svg-fields-x.js',
  ]);
});

test('a chunk two files import is listed once, and a dynamic import is not followed', (t) => {
  const dir = build({
    'index.js':
      'import "./a.js";\nimport "./providers/p.js";\nconst lazy = () => import("./lazy.js");\n',
    'a.js': 'import "./shared.js";\n',
    'providers/p.js': 'import "../shared.js";\n',
    'shared.js': '',
    'lazy.js': '',
  });
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  assert.deepEqual(staticClosure(dir, 'index.js'), [
    'index.js',
    'a.js',
    'providers/p.js',
    'shared.js',
  ]);
});

test('a CommonJS build: its top-level requires are followed, and a require in an arrow function is not', (t) => {
  // The chunks of a CommonJS build are loaded by `require`, as an ES build loads them by `import`; a dynamic load is an arrow's.
  const dir = build({
    'index.cjs':
      'const a = require("./a.cjs");\nconst lazy = () => require("./lazy.cjs");\nexports.x = a;\n',
    'a.cjs': 'const b = require("./shared.cjs");\nexports.a = b;\n',
    'shared.cjs': 'exports.s = 1;\n',
    'lazy.cjs': 'exports.l = 1;\n',
  });
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  assert.deepEqual(staticClosure(dir, 'index.cjs'), [
    'index.cjs',
    'a.cjs',
    'shared.cjs',
  ]);
});
