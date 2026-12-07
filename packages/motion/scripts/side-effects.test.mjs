import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { sourceModules, topLevelEffects } from './side-effects.mjs';

const srcDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');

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
