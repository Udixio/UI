// X1 (plan 5c, Task 25): no declaration of the built package, nor of the built adapters, exports a removed name. The package's
// declarations come from `vite build` and `vite build --mode development`, so run them first. An adapter that is not built is
// skipped here: the gate builds the adapters.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { REMOVED_NAMES } from './removed-names.mjs';

const require = createRequire(import.meta.url);
const ts = require('typescript');
const packageDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const repoDir = resolve(packageDir, '../..');
const pkg = JSON.parse(readFileSync(join(packageDir, 'package.json'), 'utf8'));

/** The declaration files the export map names, under every condition of every entry. */
function declarationsOf(value, found = new Set()) {
  if (typeof value === 'string') {
    if (value.endsWith('.d.ts')) found.add(resolve(packageDir, value));
    return found;
  }
  for (const each of Object.values(value ?? {})) declarationsOf(each, found);
  return found;
}

/** The file a module specifier of a declaration names: a relative `.js` specifier is its `.d.ts`, or an `index.d.ts` folder. */
function declarationOf(from, specifier) {
  const base = resolve(dirname(from), specifier);
  if (base.endsWith('.js')) return `${base.slice(0, -3)}.d.ts`;
  return existsSync(`${base}.d.ts`) ? `${base}.d.ts` : join(base, 'index.d.ts');
}

/** The names a declaration file exports, following each `export * from` into the file it names. */
function exportedNames(file, seen = new Set()) {
  const names = new Set();
  if (seen.has(file) || !existsSync(file)) return names;
  seen.add(file);
  const source = ts.createSourceFile(
    file,
    readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    false,
    ts.ScriptKind.TS,
  );
  for (const statement of source.statements) {
    if (ts.isExportDeclaration(statement)) {
      const clause = statement.exportClause;
      if (clause && ts.isNamedExports(clause))
        for (const element of clause.elements) names.add(element.name.text);
      else if (clause && ts.isNamespaceExport(clause))
        names.add(clause.name.text);
      else if (statement.moduleSpecifier)
        for (const name of exportedNames(
          declarationOf(file, statement.moduleSpecifier.text),
          seen,
        ))
          names.add(name);
      continue;
    }
    const exported =
      ts.canHaveModifiers(statement) &&
      ts
        .getModifiers(statement)
        ?.some((each) => each.kind === ts.SyntaxKind.ExportKeyword);
    if (!exported) continue;
    if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations)
        if (ts.isIdentifier(declaration.name)) names.add(declaration.name.text);
    } else if (statement.name && ts.isIdentifier(statement.name))
      names.add(statement.name.text);
  }
  return names;
}

test('no declaration of the built package exports a removed name', () => {
  const files = [...declarationsOf(pkg.exports)];
  assert.ok(files.length > 0, 'the export map names declarations');
  for (const file of files)
    assert.ok(
      existsSync(file),
      `${file} is not built: run vite build and vite build --mode development first`,
    );
  for (const file of files) {
    const names = exportedNames(file);
    assert.deepEqual(
      REMOVED_NAMES.filter((name) => names.has(name)),
      [],
      `${file} exports a removed name`,
    );
  }
});

/**
 * Names an adapter exports on its own, under the spelling of a removed name: the Svelte adapter's `motion(what, live)` is its
 * attachment (packages/ui-svelte/src/lib/motion/motion.attachment.svelte.ts), not the removed `motion()` of the package.
 */
const OWN_NAMES = { 'ui-svelte': ['motion'] };

/** The entry declaration of the Angular adapter: ng-packagr writes its package under dist/packages, with the typings its manifest names. */
function angularEntry() {
  const dir = join(repoDir, 'dist/packages/ui-angular');
  const manifest = join(dir, 'package.json');
  if (!existsSync(manifest)) return join(dir, 'types/index.d.ts');
  return join(dir, JSON.parse(readFileSync(manifest, 'utf8')).typings);
}

const ADAPTERS = [
  ['ui-react', join(repoDir, 'packages/ui-react/dist/index.d.ts')],
  ['ui-svelte', join(repoDir, 'packages/ui-svelte/dist/index.d.ts')],
  ['ui-angular', angularEntry()],
];

for (const [adapter, file] of ADAPTERS) {
  test(`no declaration of ${adapter} exports a removed name`, (t) => {
    if (!existsSync(file)) {
      t.skip(`${adapter} is not built: the gate builds the adapters`);
      return;
    }
    const own = OWN_NAMES[adapter] ?? [];
    assert.deepEqual(
      REMOVED_NAMES.filter(
        (name) => !own.includes(name) && exportedNames(file).has(name),
      ),
      [],
    );
  });
}
