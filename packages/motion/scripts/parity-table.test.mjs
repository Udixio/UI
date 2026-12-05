import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const scriptsDir = dirname(fileURLToPath(import.meta.url));
const repositoryRoot = join(scriptsDir, '..', '..', '..');
const table = JSON.parse(
  readFileSync(join(scriptsDir, 'parity-table.json'), 'utf8'),
);

/** A test title that starts with an id of the parity table, such as "A3: an element removed...". */
const CELL_TITLE = /^A\d+:/;

/**
 * Every call of it, test or describe (and their skip or todo forms) in a source file, with its title.
 * The title is the first string argument; a template literal's title is read as written.
 */
const CALL =
  /\b(xit|xtest|xdescribe|it|test|describe)((?:\.[A-Za-z]+)*)\s*\(\s*(?:'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`)/g;

function callsIn(source) {
  return [...source.matchAll(CALL)].map(
    ([, kind, modifiers, single, double, back]) => ({
      title: (single ?? double ?? back).replace(/\\(.)/g, '$1'),
      skipped: kind.startsWith('x') || /\.(skip|todo)\b/.test(modifiers),
    }),
  );
}

/**
 * Checks the table against the parity files. Each problem is named by its cell, "A3 angular":
 * missing (no exact title), skipped (every exact title is skipped) or unexpected (a title that starts
 * with an id but is not a cell of that syntax, or is worded differently from the table).
 */
function checkParityTable(parityTable) {
  const callsBySyntax = {};
  for (const [syntax, paths] of Object.entries(parityTable.files)) {
    callsBySyntax[syntax] = [paths]
      .flat()
      .flatMap((path) =>
        callsIn(readFileSync(join(repositoryRoot, path), 'utf8')),
      );
  }
  const report = { missing: [], skipped: [], unexpected: [] };
  for (const row of parityTable.rows) {
    const expected = `${row.id}: ${row.scenario}`;
    for (const syntax of row.cells) {
      const matches = (callsBySyntax[syntax] ?? []).filter(
        (call) => call.title === expected,
      );
      if (matches.length === 0) report.missing.push(`${row.id} ${syntax}`);
      else if (matches.every((call) => call.skipped))
        report.skipped.push(`${row.id} ${syntax}`);
    }
  }
  for (const [syntax, calls] of Object.entries(callsBySyntax)) {
    for (const { title } of calls) {
      if (!CELL_TITLE.test(title)) continue;
      const id = title.slice(0, title.indexOf(':'));
      const row = parityTable.rows.find((candidate) => candidate.id === id);
      if (
        !row?.cells.includes(syntax) ||
        title !== `${row.id}: ${row.scenario}`
      ) {
        report.unexpected.push(`${id} ${syntax}: "${title}"`);
      }
    }
  }
  return report;
}

test('every cell of the parity table has its test', () => {
  assert.deepEqual(checkParityTable(table).missing, []);
});

test('no parity file holds an id the table does not have, or a scenario worded differently', () => {
  assert.deepEqual(checkParityTable(table).unexpected, []);
});

test('no cell is skipped', () => {
  assert.deepEqual(checkParityTable(table).skipped, []);
});

test('a cell that is not in the table has no test (A10 html)', () => {
  const a10 = table.rows.find((row) => row.id === 'A10');
  assert.ok(!a10.cells.includes('html'));
  assert.ok(
    !checkParityTable(table).unexpected.some((problem) =>
      problem.startsWith('A10 html'),
    ),
  );
});

test('a missing cell fails', () => {
  const withOneMoreRow = {
    ...table,
    rows: [
      ...table.rows,
      {
        id: 'A11',
        scenario: 'a scenario that no parity file holds',
        cells: ['react', 'html'],
      },
    ],
  };
  const missingOfNewRow = checkParityTable(withOneMoreRow).missing.filter(
    (cell) => cell.startsWith('A11 '),
  );
  assert.deepEqual(missingOfNewRow, ['A11 react', 'A11 html']);
});
