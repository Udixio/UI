// Collect over a temporary experiment root: two fake runs, one whose capture fails and one that is
// healthy, captured against a real dev server and browser. The helpers are tested on their own.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync } from 'node:fs';
import {
  access,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { RULE_IDS } from './check-run.mjs';
import {
  collect,
  listScreenRuns,
  mergeGapLines,
  parseArgs,
} from './collect.mjs';
import { createRun, EXPERIMENT_ROOT } from './new-run.mjs';

const TIMEOUT_MS = 600000;
const CONSOLE_MESSAGE = 'collect test: console error';
const TEMPLATE_GAP = {
  run: 'template',
  category: 'docs',
  summary: 'kept: not a screen run',
  evidence: 'test',
  workaround: null,
};
const KIT_GAP = {
  ...TEMPLATE_GAP,
  run: 'brindille/v3/kit',
  summary: 'kept too',
};

// A root with the consumer template and a brindille brand built from the template brand, as the
// capture test does: runs made here build and capture like the template run.
async function makeRoot(t) {
  const root = await mkdtemp(join(tmpdir(), 'design-agent-collect-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  cpSync(join(EXPERIMENT_ROOT, 'template'), join(root, 'template'), {
    recursive: true,
  });
  cpSync(
    join(EXPERIMENT_ROOT, 'brands', 'template'),
    join(root, 'brands', 'brindille'),
    { recursive: true },
  );
  await mkdir(join(root, 'shared'));
  await symlink(
    join(EXPERIMENT_ROOT, 'shared', 'node_modules'),
    join(root, 'shared', 'node_modules'),
    'dir',
  );
  return root;
}

// A brindille/v1 run with one gap in its notes; consoleError logs one error when the app loads.
async function makeRun(root, screen, { consoleError = false } = {}) {
  const runDir = createRun({ brand: 'brindille', variant: 'v1', screen, root });
  if (consoleError) {
    const app = await readFile(join(runDir, 'src', 'App.tsx'), 'utf8');
    await writeFile(
      join(runDir, 'src', 'App.tsx'),
      `console.error('${CONSOLE_MESSAGE}');\n${app}`,
    );
  }
  const notes = {
    reads: [],
    gaps: [
      {
        run: `brindille/v1/${screen}`,
        category: 'docs',
        summary: `gap of ${screen}`,
        evidence: 'test',
        workaround: null,
      },
    ],
    decisions: [],
  };
  await writeFile(
    join(runDir, 'notes.json'),
    `${JSON.stringify(notes, null, 2)}\n`,
  );
  return runDir;
}

const lines = (...entries) =>
  entries.map((entry) => `${JSON.stringify(entry)}\n`).join('');

test('parseArgs reads an optional --only run and rejects anything else', () => {
  assert.deepEqual(parseArgs([]), { only: null });
  assert.deepEqual(parseArgs(['--only', 'halde/v2/dispatch']), {
    only: 'halde/v2/dispatch',
  });
  assert.throws(() => parseArgs(['--only']), /usage/);
  assert.throws(() => parseArgs(['--all']), /usage/);
});

test('listScreenRuns keeps the screens of brindille and halde in v1 to v4 only', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'design-agent-collect-list-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  for (const dir of [
    'brindille/v1/today',
    'brindille/v1/add-plant',
    'brindille/v1/specimen',
    'brindille/v1/smoke',
    'brindille/v1/theme-check',
    'brindille/v1/template',
    'halde/v4/dispatch',
    'brindille/v5/today',
    'acme/v1/today',
  ])
    await mkdir(join(root, 'runs', dir), { recursive: true });

  const runs = await listScreenRuns(root);

  assert.deepEqual(
    runs.map((run) => run.key),
    ['brindille/v1/add-plant', 'brindille/v1/today', 'halde/v4/dispatch'],
  );
});

test('mergeGapLines replaces the lines of the rebuilt runs, keeps the others and is idempotent', () => {
  const existing = lines(
    TEMPLATE_GAP,
    { ...TEMPLATE_GAP, run: 'brindille/v1/today', summary: 'stale' },
    KIT_GAP,
  );
  const fresh = {
    ...TEMPLATE_GAP,
    run: 'brindille/v1/today',
    summary: 'fresh',
  };
  const options = {
    replaceKeys: new Set(['brindille/v1/today']),
    gaps: [fresh],
  };

  const once = mergeGapLines(existing, options);

  assert.equal(once, lines(TEMPLATE_GAP, KIT_GAP, fresh));
  assert.equal(mergeGapLines(once, options), once);
});

test(
  'collect measures every screen run, and a failing capture does not stop the loop',
  { timeout: TIMEOUT_MS },
  async (t) => {
    const root = await makeRoot(t);
    await makeRun(root, 'broken', { consoleError: true });
    await makeRun(root, 'healthy');
    await mkdir(join(root, 'log'));
    const gapsPath = join(root, 'log', 'gaps.jsonl');
    await writeFile(gapsPath, lines(TEMPLATE_GAP, KIT_GAP));

    const summary = await collect({ root });

    assert.deepEqual(Object.keys(summary), [
      'brindille/v1/broken',
      'brindille/v1/healthy',
    ]);
    assert.ok(
      summary['brindille/v1/broken'].capture.failures.some((failure) =>
        failure.includes(CONSOLE_MESSAGE),
      ),
    );
    assert.deepEqual(summary['brindille/v1/healthy'].capture.failures, []);
    assert.deepEqual(
      Object.keys(summary['brindille/v1/healthy'].findings),
      RULE_IDS,
    );
    await access(
      join(root, 'runs', 'brindille', 'v1', 'healthy', 'check.json'),
    );
    await access(
      join(root, 'shots', 'brindille', 'v1', 'healthy', 'desktop-light.png'),
    );
    await access(
      join(root, 'shots', 'brindille', 'v1', 'broken', 'capture.json'),
    );
    assert.deepEqual(
      JSON.parse(await readFile(join(root, 'log', 'summary.json'), 'utf8')),
      summary,
    );

    const gapsAfterFirstRun = await readFile(gapsPath, 'utf8');
    assert.equal(
      gapsAfterFirstRun,
      lines(
        TEMPLATE_GAP,
        KIT_GAP,
        {
          run: 'brindille/v1/broken',
          category: 'docs',
          summary: 'gap of broken',
          evidence: 'test',
          workaround: null,
        },
        {
          run: 'brindille/v1/healthy',
          category: 'docs',
          summary: 'gap of healthy',
          evidence: 'test',
          workaround: null,
        },
      ),
    );

    // Re-measuring one run rebuilds the gap lines instead of appending them again.
    const again = await collect({ root, only: 'brindille/v1/healthy' });
    assert.deepEqual(Object.keys(again), [
      'brindille/v1/broken',
      'brindille/v1/healthy',
    ]);
    assert.equal(await readFile(gapsPath, 'utf8'), gapsAfterFirstRun);
  },
);
