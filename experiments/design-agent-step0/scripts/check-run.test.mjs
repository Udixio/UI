import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { checkRun, RULE_IDS } from './check-run.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const FIXTURES = join(here, 'fixtures', 'check');
const CLI = join(here, 'check-run.mjs');
const run = promisify(execFile);

// Each rule's fixtures: a dirty file that the rule flags on one line, and a clean file that no rule flags.
const CASES = {
  'literal-color': { ext: 'css', line: 2 },
  'arbitrary-color': { ext: 'tsx', line: 2 },
  'arbitrary-radius': { ext: 'tsx', line: 2 },
  'arbitrary-shadow': { ext: 'tsx', line: 2 },
  'inline-style-visual': { ext: 'tsx', line: 5 },
  'raw-transition': { ext: 'tsx', line: 3 },
  'numeric-motion-timing': { ext: 'tsx', line: 4 },
  'foreign-ui-lib': { ext: 'tsx', line: 1 },
  'text-button-as-secondary': { ext: 'tsx', line: 7 },
};

// A run directory whose src/ holds the given files, removed when the test ends.
async function runWith(t, files) {
  const root = await mkdtemp(join(tmpdir(), 'design-agent-check-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  for (const [name, text] of Object.entries(files)) {
    const path = join(root, 'src', name);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, text);
  }
  return root;
}

function fixture(name) {
  return readFile(join(FIXTURES, name), 'utf8');
}

test('the fixtures cover every rule', () => {
  assert.deepEqual(Object.keys(CASES).sort(), [...RULE_IDS].sort());
});

for (const [rule, { ext, line }] of Object.entries(CASES)) {
  test(`${rule} flags its dirty fixture once and no rule flags the clean one`, async (t) => {
    const dirty = await runWith(t, {
      [`App.${ext}`]: await fixture(`${rule}.dirty.${ext}`),
    });
    const found = (await checkRun(dirty)).filter((f) => f.rule === rule);
    assert.deepEqual(
      found.map((f) => ({ file: f.file, line: f.line })),
      [{ file: `src/App.${ext}`, line }],
    );

    const clean = await runWith(t, {
      [`App.${ext}`]: await fixture(`${rule}.clean.${ext}`),
    });
    assert.deepEqual(await checkRun(clean), []);
  });
}

test('the generated theme CSS is not checked', async (t) => {
  const root = await runWith(t, {
    'udixio.generated.css': '@theme {\n  --color-primary: #3a5;\n}\n',
  });
  assert.deepEqual(await checkRun(root), []);
});

test('a CSS transition property is a raw transition', async (t) => {
  const root = await runWith(t, {
    'index.css': '.card {\n  transition: color 200ms;\n}\n',
  });
  assert.deepEqual(
    (await checkRun(root)).map((f) => [f.rule, f.line]),
    [['raw-transition', 2]],
  );
});

test('a style prop without a visual key is not flagged', async (t) => {
  const root = await runWith(t, {
    'App.tsx': 'export const Gap = <div style={{ width: 120, gap: 8 }} />;\n',
  });
  assert.deepEqual(await checkRun(root), []);
});

test('a text button is not flagged when no filled button shares its parent', async (t) => {
  const root = await runWith(t, {
    'App.tsx': [
      'export function Page() {',
      '  return (',
      '    <>',
      '      <div>',
      '        <Button label="Confirm" variant="filled" />',
      '      </div>',
      '      <div>',
      '        <Button label="Cancel" variant="text" />',
      '      </div>',
      '    </>',
      '  );',
      '}',
      '',
    ].join('\n'),
  });
  assert.deepEqual(await checkRun(root), []);
});

test('the CLI writes check.json and prints a count per rule', async (t) => {
  const root = await runWith(t, {
    'App.tsx': await fixture('arbitrary-radius.dirty.tsx'),
  });
  const { stdout } = await run(process.execPath, [CLI, root]);

  const written = JSON.parse(await readFile(join(root, 'check.json'), 'utf8'));
  assert.deepEqual(
    written.map((f) => f.rule),
    ['arbitrary-radius'],
  );
  assert.match(stdout, /^arbitrary-radius: 1$/m);
  assert.match(stdout, /^literal-color: 0$/m);
});
