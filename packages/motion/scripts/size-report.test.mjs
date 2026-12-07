import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ADAPTER_FILES, isStale, measure, reportPath } from './size-report.mjs';
import { BUNDLERS, MEASURED } from './tree-shake-bundle.mjs';

const committedText = readFileSync(reportPath, 'utf8');
const committed = JSON.parse(committedText);
const lines = (await import(new URL('../.size-limit.mjs', import.meta.url)))
  .default;

test('size-report.json measures every line of .size-limit.mjs, and the motion part of each adapter', () => {
  assert.deepEqual(
    Object.keys(committed.entries),
    lines.map(({ name }) => name),
  );
  assert.deepEqual(Object.keys(committed.adapters), Object.keys(ADAPTER_FILES));
  for (const bytes of [
    ...Object.values(committed.entries),
    ...Object.values(committed.adapters),
  ]) {
    assert.ok(
      Number.isInteger(bytes) && bytes > 0,
      `${bytes} is not a size in bytes`,
    );
  }
});

test('the report holds the seven scenarios of each bundler and the plain page', () => {
  assert.deepEqual(Object.keys(committed.treeShaking), BUNDLERS);
  for (const [bundler, scenarios] of Object.entries(committed.treeShaking)) {
    assert.deepEqual(Object.keys(scenarios), MEASURED, bundler);
    for (const bytes of Object.values(scenarios))
      assert.ok(
        Number.isInteger(bytes) && bytes > 0,
        `${bytes} is not a size in bytes`,
      );
  }
  assert.deepEqual(Object.keys(committed.plainPage), [
    'requests',
    'bytes',
    'gzipBytes',
  ]);
  for (const count of Object.values(committed.plainPage))
    assert.ok(
      Number.isInteger(count) && count > 0,
      `${count} is not a positive count`,
    );
});

test('a committed report without the tree-shaking keys is stale, not an error', () => {
  const older = { ...committed };
  delete older.treeShaking;
  delete older.plainPage;
  assert.equal(isStale(JSON.stringify(older), committed), true);
});

test('a report whose plain page asks for another number of files is stale', () => {
  const other = JSON.parse(committedText);
  other.plainPage.requests += 1;
  assert.equal(isStale(committedText, other), true);
});

test(
  'size-report.json is not stale: measuring the package again gives the committed sizes',
  { timeout: 120_000 },
  async () => {
    const report = await measure();
    assert.equal(
      isStale(committedText, report),
      false,
      'size-report.json is stale: run `node scripts/size-report.mjs` in packages/motion and commit it',
    );
  },
);

test('a few bytes of gzip noise are not stale, a real change is', () => {
  const name = Object.keys(committed.entries)[0];
  const shifted = (delta) => ({
    ...committed,
    entries: { ...committed.entries, [name]: committed.entries[name] + delta },
  });
  assert.equal(isStale(committedText, shifted(12)), false);
  assert.equal(
    isStale(committedText, shifted(Math.ceil(committed.entries[name] * 0.05))),
    true,
  );
  assert.equal(
    isStale(committedText, {
      ...committed,
      entries: { ...committed.entries, extra: 100 },
    }),
    true,
  );
});

test('a line that sums several files copies each one as it is: bundled one by one, the code they share would count twice', () => {
  for (const { name, path, modifyEsbuildConfig } of lines)
    if (Array.isArray(path) && path.length > 1)
      assert.ok(
        modifyEsbuildConfig,
        `${name} sums ${path.length} files and would bundle each one alone`,
      );
});
