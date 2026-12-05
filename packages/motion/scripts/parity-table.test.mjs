import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const scriptsDir = dirname(fileURLToPath(import.meta.url));
const repositoryRoot = join(scriptsDir, '..', '..', '..');
const table = JSON.parse(
  readFileSync(join(scriptsDir, 'parity-table.json'), 'utf8'),
);

/** The source of a parity file, read from the repository: the default source of the check. */
function readFromRepository(path) {
  return readFileSync(join(repositoryRoot, path), 'utf8');
}

/** A test title that starts with an id of the table, such as "A3: an element removed...". */
const CELL_TITLE = /^A\d+:/;

/** The modifiers that take a call out of the run. The x-forms (xit, xtest, xdescribe) do too. */
const SKIPPING_MODIFIERS = ['skip', 'todo', 'skipIf', 'runIf'];

/**
 * A call of it, test or describe: its name, its modifiers, and its first string argument (the title), single,
 * double or back quoted. A call starts at a word that is not a member (regex.test(...) is not a test), and a
 * modifier may take a condition first, as in it.skipIf(cond)('title').
 */
const CALL =
  /(?<![\w.$])(xit|xtest|xdescribe|it|test|describe)((?:\.[A-Za-z]+)*)(?:\([^()]*\))?\s*\(\s*(?:'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|\x60((?:[^\x60\\]|\\.)*)\x60)?/g;

/** Every call of it, test or describe in a source, with its kind, its modifiers, its title and whether it skips. */
function callsIn(source) {
  return [...source.matchAll(CALL)].map(function (match) {
    const [, kind, modifiers, single, double, back] = match;
    const raw = single ?? double ?? back;
    return {
      kind,
      modifiers,
      title: raw === undefined ? null : raw.replace(/\\(.)/g, '$1'),
      skipped:
        kind.startsWith('x') ||
        modifiers
          .split('.')
          .some((modifier) => SKIPPING_MODIFIERS.includes(modifier)),
    };
  });
}

/** How a call is named in a report: its kind and modifiers, then its title. */
function labelOf(call) {
  return call.kind + call.modifiers + ' "' + (call.title ?? '(no title)') + '"';
}

/** Reads a parity file through sourceOf, and says which syntax and path could not be read. */
function readParitySource(sourceOf, syntax, path) {
  try {
    return sourceOf(path);
  } catch (error) {
    throw new Error(
      'the ' +
        syntax +
        ' parity file cannot be read: ' +
        path +
        ' (' +
        (error.code ?? error.message) +
        ')',
    );
  }
}

/**
 * Checks a parity table against its files, each read through sourceOf (the repository by default).
 * Each problem is named by its cell, "A3 angular", except a skip, which names its file:
 *   missing: no test with the exact title of the cell that is not skipped;
 *   unexpected: a title that starts with an id but is not a cell of that syntax, or is worded differently;
 *   skipped: a skip, todo, skipIf, runIf or x-form call anywhere in a parity file, nested or not.
 */
function checkParityTable(parityTable, sourceOf = readFromRepository) {
  const sources = Object.entries(parityTable.files).flatMap(function ([
    syntax,
    paths,
  ]) {
    return [paths].flat().map(function (path) {
      return {
        syntax,
        path,
        calls: callsIn(readParitySource(sourceOf, syntax, path)),
      };
    });
  });
  const report = { missing: [], skipped: [], unexpected: [] };
  for (const { syntax, path, calls } of sources) {
    for (const call of calls) {
      if (call.skipped)
        report.skipped.push(syntax + ' ' + path + ': ' + labelOf(call));
      if (call.title !== null && CELL_TITLE.test(call.title)) {
        const id = call.title.slice(0, call.title.indexOf(':'));
        const row = parityTable.rows.find((candidate) => candidate.id === id);
        if (
          !row ||
          !row.cells.includes(syntax) ||
          call.title !== row.id + ': ' + row.scenario
        ) {
          report.unexpected.push(id + ' ' + syntax + ': "' + call.title + '"');
        }
      }
    }
  }
  for (const row of parityTable.rows) {
    const expected = row.id + ': ' + row.scenario;
    for (const syntax of row.cells) {
      const tested = sources.some(
        (source) =>
          source.syntax === syntax &&
          source.calls.some((call) => call.title === expected && !call.skipped),
      );
      if (!tested) report.missing.push(row.id + ' ' + syntax);
    }
  }
  return report;
}

/** A copy of the table in which the row of id is replaced by change(row). */
function withRow(parityTable, id, change) {
  return {
    ...parityTable,
    rows: parityTable.rows.map((row) => (row.id === id ? change(row) : row)),
  };
}

test('every cell of the parity table has its test', () => {
  assert.deepEqual(checkParityTable(table).missing, []);
});

test('no parity file holds an id the table does not have, or a scenario worded differently', () => {
  assert.deepEqual(checkParityTable(table).unexpected, []);
});

test('no parity file skips a test, nested or not', () => {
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

test('a table where A9 loses its html cell reports the html test of A9 as unexpected', () => {
  const lost = withRow(table, 'A9', (row) => ({
    ...row,
    cells: row.cells.filter((cell) => cell !== 'html'),
  }));
  assert.deepEqual(checkParityTable(lost).unexpected, [
    'A9 html: "A9: the controls: play({ trigger }) and binding(trigger)"',
  ]);
});

test('a table where the scenario of A9 is reworded reports its four cells as missing', () => {
  const reworded = withRow(table, 'A9', (row) => ({
    ...row,
    scenario: 'the controls, reworded',
  }));
  assert.deepEqual(checkParityTable(reworded).missing, [
    'A9 react',
    'A9 angular',
    'A9 svelte',
    'A9 html',
  ]);
});

describe('the check on a snippet of one parity file', () => {
  const snippetTable = {
    files: { react: 'snippet.spec.tsx' },
    rows: [{ id: 'A1', scenario: 'a scenario', cells: ['react'] }],
  };
  const checkSnippet = (source) => checkParityTable(snippetTable, () => source);

  test('a cell with its test, not skipped, is clean', () => {
    const report = checkSnippet("it('A1: a scenario', () => {});");
    assert.deepEqual(report, { missing: [], skipped: [], unexpected: [] });
  });

  test('a skip on the cell itself is reported, and the cell has no test', () => {
    const report = checkSnippet("it.skip('A1: a scenario', () => {});");
    assert.deepEqual(report.skipped, [
      'react snippet.spec.tsx: it.skip "A1: a scenario"',
    ]);
    assert.deepEqual(report.missing, ['A1 react']);
  });

  test('a skip nested in the describe of the cell is reported, and the cell keeps its test', () => {
    const report = checkSnippet(
      "describe('A1: a scenario', () => {\n  it.skip('a nested case', () => {});\n  it('another case', () => {});\n});",
    );
    assert.deepEqual(report.skipped, [
      'react snippet.spec.tsx: it.skip "a nested case"',
    ]);
    assert.deepEqual(report.missing, []);
  });

  test('describe.skip around the cell is reported, and the cell has no test', () => {
    const report = checkSnippet(
      "describe.skip('A1: a scenario', () => {\n  it('inside', () => {});\n});",
    );
    assert.deepEqual(report.skipped, [
      'react snippet.spec.tsx: describe.skip "A1: a scenario"',
    ]);
    assert.deepEqual(report.missing, ['A1 react']);
  });

  test('skipIf, runIf, todo and the x-forms are reported wherever they are', () => {
    const report = checkSnippet(
      [
        "it.skipIf(process.env.CI)('A1: a scenario', () => {});",
        "it.runIf(false)('another', () => {});",
        "test.todo('third');",
        "xit('fourth', () => {});",
        "xdescribe('fifth', () => {});",
      ].join('\n'),
    );
    assert.deepEqual(report.skipped, [
      'react snippet.spec.tsx: it.skipIf "A1: a scenario"',
      'react snippet.spec.tsx: it.runIf "another"',
      'react snippet.spec.tsx: test.todo "third"',
      'react snippet.spec.tsx: xit "fourth"',
      'react snippet.spec.tsx: xdescribe "fifth"',
    ]);
    assert.deepEqual(report.missing, ['A1 react']);
  });

  test('a member named test is not a test call', () => {
    const report = checkSnippet("const matched = /x/.test('A1: a scenario');");
    assert.deepEqual(report, {
      missing: ['A1 react'],
      skipped: [],
      unexpected: [],
    });
  });

  test('a parity file that cannot be read fails, naming its syntax and path', () => {
    assert.throws(
      () =>
        checkParityTable({ files: { svelte: 'no/such/file.ts' }, rows: [] }),
      /the svelte parity file cannot be read: no\/such\/file\.ts \(ENOENT\)/,
    );
  });
});
