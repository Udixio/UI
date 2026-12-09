import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { sourceModules, topLevelEffects } from './side-effects.mjs';

const packageDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = join(packageDir, 'src');
const pkg = JSON.parse(readFileSync(join(packageDir, 'package.json'), 'utf8'));

// One-line modules whose top-level statement has no effect of its own: a bundler may drop them unread.
const accepted = [
  "import { a } from './a.js';",
  "export { a } from './a.js';",
  'export function f() {}',
  'class C {}',
  'const a = 1 / 30;',
  'const a = -1;',
  "const a = 'x' as const;",
  'const a = /x/i;',
  'const a = [1, b, () => c()];',
  'const a = { b, c: 1, d() { return e(); } };',
  'const a = new WeakMap<object, string>();',
  'let a: string | undefined;',
  'var a = 1;',
  "const a = /* @__PURE__ */ Symbol.for('x');",
  'const a = /* @__PURE__ */ new Set([1]);',
  'export const a = /* @__PURE__ */ build();',
  "'use strict';",
];

// One-line modules with a top-level effect: each reads back as one refused statement, on line 1.
const refused = [
  'f();',
  'const a = f();',
  "const a = Symbol.for('x');",
  'const a = new Set([1]);',
  'const a = new Map(b);',
  'const a = [...b];',
  'const a = { ...b };',
  'const a = b.c;',
  'const a = { [b.c]: 1 };',
  'const a = b + 50;',
  'const a = `${b}`;',
  'const { a } = b;',
  'const a = /* @__PURE__ */ (() => 1)();',
  'if (a) b();',
  'enum E { A }',
  'export default f();',
  'var a = f();',
  'class C { static a = f(); }',
  'class C extends f() {}',
  'const a = /* @__PURE__ */ f(g());',
  'const a = /* @__PURE__ */ (() => 1).call();',
];

test('the reader of a top level accepts data and refuses effects', () => {
  for (const code of accepted) {
    assert.deepEqual(topLevelEffects(code, 'module.ts'), [], code);
  }
  for (const code of refused) {
    assert.deepEqual(
      topLevelEffects(code, 'module.ts'),
      [{ line: 1, text: code }],
      code,
    );
  }
});

test('a built module is read the same way as its source', () => {
  // The shape of a file of `dist/`: an ES module, its imports written in full, its marks kept.
  const built = [
    "import { r } from './runtime-key.js';",
    'const a = /* @__PURE__ */ new Set([1]);',
    'const b = new Map(c);',
    'export { a, b };',
  ].join('\n');
  assert.deepEqual(topLevelEffects(built, 'attach.js'), [
    { line: 3, text: 'const b = new Map(c);' },
  ]);
});

test('the modules read are the sources the package ships', () => {
  const modules = sourceModules(srcDir);
  assert.ok(modules.includes('index.ts'));
  assert.ok(modules.includes('binders/change.ts'));
  for (const name of modules) {
    assert.doesNotMatch(name, /\.spec\.ts$|\.d\.ts$|^test-utils\//, name);
  }
});

/**
 * The expression of a pattern of `sideEffects`: `*` stands for characters of one segment of a path, `**` for characters across segments.
 * @param {string} pattern - The pattern, as package.json writes it (`./dist/*.css`).
 * @returns {RegExp} The expression that matches the paths the pattern names.
 */
function globToRegExp(pattern) {
  const source = pattern
    .split(/(\*\*?)/)
    .map((part) => {
      if (part === '**') return '.*';
      if (part === '*') return '[^/]*';
      return part.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
    })
    .join('');
  return new RegExp(`^${source}$`);
}

/**
 * @param {string} text - A statement, possibly over several lines.
 * @returns {string} The statement on one line.
 */
const oneLine = (text) => text.replace(/\s+/g, ' ');

/**
 * The modules of src that the `sideEffects` list does not name, by their path relative to src: a bundler may drop them unread.
 * @returns {string[]} The modules, as `name.ts`.
 */
function modulesOutsideTheList() {
  const patterns = Array.isArray(pkg.sideEffects) ? pkg.sideEffects : [];
  return sourceModules(srcDir).filter(
    (name) =>
      !patterns.some((pattern) => globToRegExp(pattern).test(`./src/${name}`)),
  );
}

test('G1: outside the sideEffects list, no module of src does anything at its top level', () => {
  const refused = modulesOutsideTheList().flatMap((name) =>
    topLevelEffects(readFileSync(join(srcDir, name), 'utf8'), name).map(
      ({ line, text }) => `src/${name}:${line}: ${oneLine(text)}`,
    ),
  );
  assert.deepEqual(refused, []);
});

test('G1: the build keeps the marks: outside the list, no built module does anything at its top level', () => {
  const refused = [];
  let read = 0;
  for (const name of modulesOutsideTheList()) {
    const module = name.slice(0, -'.ts'.length);
    for (const folder of ['dist', 'dist/development']) {
      const file = join(packageDir, folder, `${module}.js`);
      // A module of types alone writes no file.
      if (!existsSync(file)) continue;
      read += 1;
      for (const { line, text } of topLevelEffects(
        readFileSync(file, 'utf8'),
        `${module}.js`,
      ))
        refused.push(`${folder}/${module}.js:${line}: ${oneLine(text)}`);
    }
  }
  // Without this guard the test passes when no built file is found.
  assert.ok(read > 0, 'no built module of dist is read: run the build');
  assert.deepEqual(refused, []);
});

test('G2: the sideEffects list holds nothing it need not, and names files that exist', () => {
  const patterns = pkg.sideEffects;
  assert.ok(Array.isArray(patterns), 'sideEffects is not an array');
  for (const pattern of patterns)
    assert.match(pattern, /^\.\/[\w./*-]+$/, pattern);
  const modules = patterns
    .filter((pattern) => pattern.startsWith('./src/'))
    .map((pattern) => pattern.slice('./src/'.length, -'.ts'.length));
  assert.equal(
    modules.length,
    11,
    `${modules.length} modules of src are listed`,
  );
  for (const name of modules) {
    assert.notDeepEqual(
      topLevelEffects(
        readFileSync(join(srcDir, `${name}.ts`), 'utf8'),
        `${name}.ts`,
      ),
      [],
      `src/${name}.ts does nothing at its top level: it need not be listed`,
    );
    for (const pattern of [
      `./dist/${name}.js`,
      `./dist/${name}.cjs`,
      `./dist/development/${name}.*`,
    ])
      assert.ok(patterns.includes(pattern), `${pattern} is not listed`);
    for (const file of [
      `dist/${name}.js`,
      `dist/${name}.cjs`,
      `dist/development/${name}.js`,
      `dist/development/${name}.cjs`,
    ])
      assert.ok(
        existsSync(join(packageDir, file)),
        `${file} is missing: run the build`,
      );
  }
  const stylesheets = patterns.filter((pattern) => pattern.endsWith('.css'));
  assert.equal(stylesheets.length, 2, 'the stylesheet patterns are not two');
  for (const pattern of stylesheets) {
    const folder = dirname(pattern);
    const matched = readdirSync(join(packageDir, folder)).some((name) =>
      globToRegExp(pattern).test(`${folder}/${name}`),
    );
    assert.ok(matched, `${pattern} matches no file`);
  }
});
