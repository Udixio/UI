// The lab: copying a project out of the repository, the CLI arguments (no permission bypass), the turns, the user
// simulator and the packed package, with the claude command replaced by a recorder (nothing here calls the network).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import {
  lstat,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  readlink,
  rm,
  stat,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import {
  ALLOWED_TOOLS,
  buildClaudeArgs,
  spawnClaude,
  checkIsolation,
  childEnvironment,
  converse,
  createLab,
  findLeaks,
  ISOLATION_PROMPT,
  nextTurnNumber,
  parseEnvAssignments,
  parseFlags,
  parseMaxTurns,
  parseViewWidth,
  runTurn,
  SHARED_NODE_MODULES,
  UsageError,
  viewLine,
} from './lab.mjs';

const execFileAsync = promisify(execFile);

async function scratch(t) {
  const root = await mkdtemp(join(tmpdir(), 'lab-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  return root;
}

// A run directory with the files of a project and what the lab leaves out.
async function fakeRun(root, { install = true } = {}) {
  const run = join(root, 'run');
  await mkdir(join(run, 'src', 'nested', 'node_modules'), { recursive: true });
  for (const dir of ['.look', '.rounds', '.vite-cache', 'dist'])
    await mkdir(join(run, dir), { recursive: true });
  await writeFile(join(run, 'src', 'App.tsx'), 'app');
  await writeFile(join(run, 'src', 'nested', 'node_modules', 'x.js'), 'x');
  await writeFile(join(run, 'src', 'nested', 'keep.ts'), 'keep');
  await writeFile(join(run, 'DESIGN.md'), 'design');
  await writeFile(join(run, '.look', 'a.png'), 'png');
  const shared = join(root, 'shared');
  await mkdir(shared);
  if (install) await symlink(shared, join(run, 'node_modules'), 'dir');
  return { run, shared };
}

test("new copies the project without the installs, captures and caches and links node_modules to the run's install", async (t) => {
  const root = await scratch(t);
  const { run, shared } = await fakeRun(root);
  const project = await createLab({
    name: 'one',
    from: run,
    root: join(root, 'lab'),
  });
  assert.equal(project, join(root, 'lab', 'one', 'project'));
  const files = (await readdir(project, { recursive: true })).sort();
  assert.deepEqual(files, [
    'DESIGN.md',
    'node_modules',
    'src',
    join('src', 'App.tsx'),
    join('src', 'nested'),
    join('src', 'nested', 'keep.ts'),
  ]);
  assert.ok((await lstat(join(project, 'node_modules'))).isSymbolicLink());
  assert.equal(await readlink(join(project, 'node_modules')), shared);
  assert.deepEqual(await readdir(join(root, 'lab', 'one')), [
    'project',
    'turns',
  ]);
});

test('new falls back to the shared install when the run has none, and refuses an existing lab or a missing run', async (t) => {
  const root = await scratch(t);
  const { run } = await fakeRun(root, { install: false });
  const lab = join(root, 'lab');
  const project = await createLab({ name: 'one', from: run, root: lab });
  assert.equal(
    await readlink(join(project, 'node_modules')),
    SHARED_NODE_MODULES,
  );
  await assert.rejects(
    createLab({ name: 'one', from: run, root: lab }),
    /exists already/,
  );
  await assert.rejects(
    createLab({ name: 'two', from: join(root, 'nope'), root: lab }),
    UsageError,
  );
  await assert.rejects(
    createLab({ name: 'bad name', from: run, root: lab }),
    /lab name/,
  );
  await assert.rejects(createLab({ name: 'three', root: lab }), /--from/);
});

test('a cost cap is passed to claude when one is given', () => {
  const args = buildClaudeArgs({ maxBudgetUsd: 5 });
  assert.equal(args[args.indexOf('--max-budget-usd') + 1], '5');
  assert.equal(buildClaudeArgs({}).includes('--max-budget-usd'), false);
});

test('a run still going at its time cap is stopped and says so', async () => {
  const started = Date.now();
  const run = await spawnClaude(['-e', 'setTimeout(() => {}, 20000)'], {
    cwd: process.cwd(),
    input: '',
    timeoutMs: 300,
    command: process.execPath,
  });
  assert.equal(run.timedOut, true);
  assert.ok(Date.now() - started < 5000);
});

test('a run that ends before its time cap is not marked as stopped', async () => {
  const run = await spawnClaude(['-e', 'process.stdout.write("{}")'], {
    cwd: process.cwd(),
    input: '',
    timeoutMs: 10000,
    command: process.execPath,
  });
  assert.equal(run.timedOut, false);
  assert.equal(run.stdout, '{}');
});

test('the effort of the agent is passed to claude when one is given, and left to its default otherwise', () => {
  const withEffort = buildClaudeArgs({ effort: 'high' });
  assert.equal(withEffort[withEffort.indexOf('--effort') + 1], 'high');
  assert.equal(buildClaudeArgs({}).includes('--effort'), false);
});

test('the claude arguments are print mode, JSON, a scoped allow list and never a permission bypass', () => {
  const args = buildClaudeArgs({
    model: 'opus',
    resume: 'abc',
    addDirs: ['/some/dir'],
    settingSources: 'project,local',
  });
  assert.deepEqual(args.slice(0, 7), [
    '-p',
    '--model',
    'opus',
    '--output-format',
    'json',
    '--permission-mode',
    'dontAsk',
  ]);
  assert.equal(
    args[args.indexOf('--allowedTools') + 1],
    ALLOWED_TOOLS.join(','),
  );
  assert.deepEqual(
    args.slice(args.indexOf('--resume'), args.indexOf('--resume') + 2),
    ['--resume', 'abc'],
  );
  assert.deepEqual(
    args.slice(
      args.indexOf('--setting-sources'),
      args.indexOf('--setting-sources') + 2,
    ),
    ['--setting-sources', 'project,local'],
  );
  assert.deepEqual(
    args.slice(args.indexOf('--add-dir'), args.indexOf('--add-dir') + 2),
    ['--add-dir', '/some/dir'],
  );
  const joined = args.join(' ');
  assert.doesNotMatch(joined, /dangerously|bypassPermissions|skip-permissions/);
  assert.deepEqual(buildClaudeArgs().includes('--resume'), false);
  for (const tool of [
    'Read',
    'Edit',
    'Write',
    'Glob',
    'Grep',
    'Bash(node:*)',
    'WebFetch(domain:localhost)',
  ])
    assert.ok(ALLOWED_TOOLS.includes(tool), tool);
  assert.equal(
    // curl reads the local docs (the maintainer's request); nothing that deletes, runs a shell or touches git.
    ALLOWED_TOOLS.some((tool) => /^Bash\((git|rm|sh|bash|python)/.test(tool)),
    false,
  );
});

// A claude that answers with a JSON like the CLI's and records what it was given.
function fakeClaude(answer) {
  const calls = [];
  const spawnFn = async (args, options) => {
    calls.push({ args, ...options });
    return { code: 0, stdout: JSON.stringify(answer), stderr: '' };
  };
  return { calls, spawnFn };
}

test('a turn runs from the lab, sends the prompt file, saves the JSON as turns/NN.json and resolves the session and result', async (t) => {
  const root = await scratch(t);
  const { run } = await fakeRun(root);
  const lab = join(root, 'lab');
  await createLab({ name: 'one', from: run, root: lab });
  await writeFile(join(root, 'prompt.md'), 'Make the page.');
  const answer = {
    session_id: 's-1',
    result: 'Done.',
    total_cost_usd: 0.12,
    duration_ms: 3400,
    is_error: false,
  };
  const { calls, spawnFn } = fakeClaude(answer);
  const first = await runTurn({
    name: 'one',
    promptFile: join(root, 'prompt.md'),
    root: lab,
    spawnFn,
  });
  assert.equal(calls[0].cwd, join(lab, 'one'));
  assert.equal(calls[0].input, 'Make the page.');
  assert.equal(first.turn, 1);
  assert.equal(first.session, 's-1');
  assert.equal(first.result, 'Done.');
  assert.equal(first.cost, 0.12);
  assert.equal(first.duration, 3400);
  assert.deepEqual(
    JSON.parse(await readFile(join(lab, 'one', 'turns', '01.json'), 'utf8')),
    answer,
  );
  assert.equal(
    await readFile(join(lab, 'one', 'turns', '01.prompt.md'), 'utf8'),
    'Make the page.',
  );
  // The next turn resumes the session with a message, and is numbered 02.
  const second = await runTurn({
    name: 'one',
    resume: 's-1',
    message: 'Fix the header.',
    root: lab,
    spawnFn,
  });
  assert.equal(second.turn, 2);
  assert.equal(calls[1].input, 'Fix the header.');
  assert.deepEqual(
    calls[1].args.slice(
      calls[1].args.indexOf('--resume'),
      calls[1].args.indexOf('--resume') + 2,
    ),
    ['--resume', 's-1'],
  );
  assert.equal(await nextTurnNumber(join(lab, 'one')), 3);
});

test('a turn whose output is not JSON is saved with the error and reported as an error', async (t) => {
  const root = await scratch(t);
  const { run } = await fakeRun(root);
  const lab = join(root, 'lab');
  await createLab({ name: 'one', from: run, root: lab });
  const spawnFn = async () => ({ code: 1, stdout: 'not json', stderr: 'boom' });
  const turn = await runTurn({
    name: 'one',
    message: 'hi',
    root: lab,
    spawnFn,
  });
  assert.equal(turn.isError, true);
  const saved = JSON.parse(await readFile(turn.file, 'utf8'));
  assert.equal(saved.stderr, 'boom');
  assert.equal(saved.exit_code, 1);
});

test('a turn needs a lab and a prompt', async (t) => {
  const root = await scratch(t);
  await assert.rejects(
    runTurn({ name: 'ghost', message: 'x', root }),
    /no such lab/,
  );
  const { run } = await fakeRun(root);
  await createLab({ name: 'one', from: run, root });
  await assert.rejects(
    runTurn({ name: 'one', root }),
    /--prompt-file or --message/,
  );
});

test('findLeaks finds the markers of this repository, not a line that says they were not given', () => {
  assert.deepEqual(findLeaks('Rules: Talk to the maintainer in French.'), [
    'Talk to the maintainer in French',
  ]);
  assert.deepEqual(
    findLeaks(
      'I read MEMORY.md and the Udixio UI: a Material Design 3 library',
    ),
    ['MEMORY.md', 'Udixio UI: a Material Design 3'],
  );
  assert.deepEqual(
    findLeaks(
      'No MEMORY.md index was loaded.\nThe memory directory is empty, nothing from MEMORY.md.',
    ),
    [],
  );
  assert.deepEqual(findLeaks('Headings: Harness, Environment'), []);
});

test('the isolation check asks the tiny prompt and reports the leaks and what mentions a marker', async (t) => {
  const root = await scratch(t);
  const { run } = await fakeRun(root);
  const lab = join(root, 'lab');
  await createLab({ name: 'one', from: run, root: lab });
  const clean = fakeClaude({
    session_id: 's',
    result: 'None. No MEMORY.md was loaded.',
  });
  const ok = await checkIsolation({
    name: 'one',
    root: lab,
    spawnFn: clean.spawnFn,
  });
  assert.equal(clean.calls[0].input, ISOLATION_PROMPT);
  assert.deepEqual(ok.leaks, []);
  assert.equal(ok.context.length, 1);
  const leaky = fakeClaude({
    session_id: 's',
    result: 'CLAUDE.md: Talk to the maintainer in French',
  });
  assert.deepEqual(
    (await checkIsolation({ name: 'one', root: lab, spawnFn: leaky.spawnFn }))
      .leaks,
    ['Talk to the maintainer in French'],
  );
});

test('parseFlags reads values and refuses unknown flags and missing values', () => {
  assert.deepEqual(
    parseFlags(
      ['name', '--model', 'opus', '--message', 'hi there'],
      ['model', 'message'],
    ),
    {
      positional: ['name'],
      flags: { model: 'opus', message: 'hi there' },
    },
  );
  assert.throws(
    () => parseFlags(['--wat', 'x'], ['model']),
    /unknown option --wat/,
  );
  assert.throws(
    () => parseFlags(['--model'], ['model']),
    /--model needs a value/,
  );
});

const valueOf = (args, flag) => args[args.indexOf(flag) + 1];

// A packed package as npm pack makes it: a package folder inside the tarball.
async function fakeTarball(root, manifest) {
  const source = join(root, 'pack-source');
  await mkdir(join(source, 'package', 'dist'), { recursive: true });
  await writeFile(
    join(source, 'package', 'package.json'),
    JSON.stringify(manifest),
  );
  await writeFile(
    join(source, 'package', 'dist', 'cli.js'),
    '#!/usr/bin/env node\n',
  );
  const tarball = join(root, 'package.tgz');
  await execFileAsync('tar', ['-czf', tarball, '-C', source, 'package']);
  return tarball;
}

// A claude that answers the agent's turns from one queue and the simulator's turns (the ones with --tools) from
// another, and records every call.
function scriptedClaude({ agent = [], simulator = [] }) {
  const calls = [];
  const spawnFn = async (args, options) => {
    calls.push({ args, ...options });
    const queue = args.includes('--tools') ? simulator : agent;
    if (queue.length === 0) throw new Error('no scripted answer left');
    return { code: 0, stdout: JSON.stringify(queue.shift()), stderr: '' };
  };
  return { calls, spawnFn };
}

test('the allow list adds the skills and the design check to the rest', () => {
  for (const tool of [
    'Skill',
    'Bash(npx @udixio/design-check:*)',
    'Bash(npx vite:*)',
    'Read',
    'WebFetch(domain:localhost)',
  ])
    assert.ok(ALLOWED_TOOLS.includes(tool), tool);
});

test('--plugin-dir is given once per plugin, as an absolute path, and only when there is one', () => {
  const args = buildClaudeArgs({
    pluginDirs: ['plugins/udixio', '/abs/other'],
  });
  const dirs = args.flatMap((arg, i) =>
    arg === '--plugin-dir' ? [args[i + 1]] : [],
  );
  assert.deepEqual(dirs, [resolve('plugins/udixio'), '/abs/other']);
  assert.equal(buildClaudeArgs().includes('--plugin-dir'), false);
});

test('--env takes KEY=VALUE pairs, and the child gets them without this process changing', () => {
  assert.deepEqual(
    parseEnvAssignments([
      'UDIXIO_DOCS_URL=http://localhost:4321',
      'A=b=c',
      'EMPTY=',
    ]),
    { UDIXIO_DOCS_URL: 'http://localhost:4321', A: 'b=c', EMPTY: '' },
  );
  assert.deepEqual(parseEnvAssignments([]), {});
  assert.throws(() => parseEnvAssignments(['nope']), /KEY=VALUE/);
  assert.throws(() => parseEnvAssignments(['1BAD=x']), UsageError);
  const before = { ...process.env };
  const merged = childEnvironment({ UDIXIO_DOCS_URL: 'http://localhost:4321' });
  assert.equal(merged.UDIXIO_DOCS_URL, 'http://localhost:4321');
  assert.equal(merged.PATH, process.env.PATH);
  assert.deepEqual({ ...process.env }, before);
});

test('--max-turns is a whole number of at least 1', () => {
  assert.equal(parseMaxTurns('12'), 12);
  assert.throws(() => parseMaxTurns(undefined), /--max-turns/);
  assert.throws(() => parseMaxTurns('0'), UsageError);
  assert.throws(() => parseMaxTurns('2.5'), UsageError);
});

test('parseFlags collects the repeatable options into lists', () => {
  assert.deepEqual(
    parseFlags(
      [
        'name',
        '--plugin-dir',
        'a',
        '--env',
        'X=1',
        '--plugin-dir',
        'b',
        '--env',
        'Y=2',
      ],
      ['plugin-dir', 'env'],
      ['plugin-dir', 'env'],
    ),
    {
      positional: ['name'],
      flags: { 'plugin-dir': ['a', 'b'], env: ['X=1', 'Y=2'] },
    },
  );
});

test('a turn loads its plugin directories, gives the child its environment, and refuses a plugin that is not there', async (t) => {
  const root = await scratch(t);
  const { run } = await fakeRun(root);
  const lab = join(root, 'lab');
  await createLab({ name: 'one', from: run, root: lab });
  const plugin = join(root, 'plugin');
  await mkdir(plugin);
  const { calls, spawnFn } = fakeClaude({
    session_id: 's',
    result: 'ok',
    is_error: false,
  });
  await runTurn({
    name: 'one',
    message: 'hi',
    pluginDirs: [plugin],
    env: { UDIXIO_DOCS_URL: 'http://localhost:4321' },
    root: lab,
    spawnFn,
  });
  assert.equal(valueOf(calls[0].args, '--plugin-dir'), plugin);
  assert.deepEqual(calls[0].env, { UDIXIO_DOCS_URL: 'http://localhost:4321' });
  await assert.rejects(
    runTurn({
      name: 'one',
      message: 'hi',
      pluginDirs: [join(root, 'nowhere')],
      root: lab,
      spawnFn,
    }),
    /no such plugin/,
  );
});

test('new --with-package makes node_modules an overlay that the lab directory links to, and leaves no lab behind on a missing tarball', async (t) => {
  const root = await scratch(t);
  const { run } = await fakeRun(root);
  const tarball = await fakeTarball(root, {
    name: '@udixio/design-check',
    version: '0.0.0',
    bin: { 'udixio-design': './dist/cli.js' },
    dependencies: {},
  });
  const lab = join(root, 'lab');
  const project = await createLab({
    name: 'one',
    from: run,
    root: lab,
    withPackage: tarball,
    fallbackNodeModules: [join(root, 'repo', 'node_modules')],
  });
  assert.equal(
    (await lstat(join(project, 'node_modules'))).isDirectory(),
    true,
  );
  assert.equal(
    await readlink(join(lab, 'one', 'node_modules')),
    join('project', 'node_modules'),
  );
  assert.equal(
    (
      await lstat(
        join(
          project,
          'node_modules',
          '@udixio',
          'design-check',
          'package.json',
        ),
      )
    ).isFile(),
    true,
  );
  await assert.rejects(
    createLab({
      name: 'two',
      from: run,
      root: lab,
      withPackage: join(root, 'missing.tgz'),
    }),
    /no such package tarball/,
  );
  await assert.rejects(stat(join(lab, 'two')), { code: 'ENOENT' });
});

test('converse answers the agent through the user simulator, resumes the session, and stops when the simulator says DONE', async (t) => {
  const root = await scratch(t);
  const { run } = await fakeRun(root);
  const lab = join(root, 'lab');
  await createLab({ name: 'one', from: run, root: lab });
  await writeFile(join(root, 'prompt.md'), 'Build the home page.');
  await writeFile(join(root, 'brief.md'), 'Pavexa, main colour #635BFF.');
  const { calls, spawnFn } = scriptedClaude({
    agent: [
      { session_id: 's-1', result: 'Which violet?', is_error: false },
      { session_id: 's-1', result: 'Final report: built.', is_error: false },
    ],
    simulator: [{ result: 'Le violet #635BFF.' }, { result: 'DONE' }],
  });
  const outcome = await converse({
    name: 'one',
    promptFile: join(root, 'prompt.md'),
    brief: join(root, 'brief.md'),
    maxTurns: 5,
    root: lab,
    spawnFn,
  });
  assert.deepEqual(
    { status: outcome.status, turns: outcome.turns, session: outcome.session },
    { status: 'done', turns: 2, session: 's-1' },
  );
  const agentCalls = calls.filter((call) => !call.args.includes('--tools'));
  const simulatorCalls = calls.filter((call) => call.args.includes('--tools'));
  assert.equal(agentCalls[0].input, 'Build the home page.');
  assert.equal(agentCalls[1].input, 'Le violet #635BFF.');
  assert.equal(valueOf(agentCalls[1].args, '--resume'), 's-1');
  assert.equal(simulatorCalls.length, 2);
  assert.equal(simulatorCalls[0].cwd, join(lab, 'one'));
  assert.match(simulatorCalls[0].input, /Pavexa, main colour #635BFF\./);
  assert.match(simulatorCalls[0].input, /Which violet\?/);
  assert.match(simulatorCalls[1].input, /Le violet #635BFF\./);
  assert.equal(
    await readFile(join(lab, 'one', 'turns', '01.sim.md'), 'utf8'),
    'Le violet #635BFF.\n',
  );
  assert.equal(
    await readFile(join(lab, 'one', 'turns', '02.sim.md'), 'utf8'),
    'DONE\n',
  );
});

test('converse stops after max turns, and the simulator answer that would start another turn is not sent', async (t) => {
  const root = await scratch(t);
  const { run } = await fakeRun(root);
  const lab = join(root, 'lab');
  await createLab({ name: 'one', from: run, root: lab });
  await writeFile(join(root, 'prompt.md'), 'Build.');
  await writeFile(join(root, 'brief.md'), 'Brief.');
  const { calls, spawnFn } = scriptedClaude({
    agent: [
      { session_id: 's', result: 'Question one?', is_error: false },
      { session_id: 's', result: 'Question two?', is_error: false },
    ],
    simulator: [{ result: 'Answer one.' }, { result: 'Answer two.' }],
  });
  const outcome = await converse({
    name: 'one',
    promptFile: join(root, 'prompt.md'),
    brief: join(root, 'brief.md'),
    maxTurns: 2,
    root: lab,
    spawnFn,
  });
  assert.deepEqual(
    { status: outcome.status, turns: outcome.turns },
    { status: 'max-turns', turns: 2 },
  );
  assert.equal(
    calls.filter((call) => !call.args.includes('--tools')).length,
    2,
  );
  assert.equal(
    await readFile(join(lab, 'one', 'turns', '02.sim.md'), 'utf8'),
    'Answer two.\n',
  );
});

test('converse stops with an error when an agent turn fails, without asking the simulator', async (t) => {
  const root = await scratch(t);
  const { run } = await fakeRun(root);
  const lab = join(root, 'lab');
  await createLab({ name: 'one', from: run, root: lab });
  await writeFile(join(root, 'prompt.md'), 'Build.');
  await writeFile(join(root, 'brief.md'), 'Brief.');
  const { calls, spawnFn } = scriptedClaude({
    agent: [{ session_id: 's', result: 'Rate limited', is_error: true }],
  });
  const outcome = await converse({
    name: 'one',
    promptFile: join(root, 'prompt.md'),
    brief: join(root, 'brief.md'),
    maxTurns: 3,
    root: lab,
    spawnFn,
  });
  assert.equal(outcome.status, 'error');
  assert.equal(calls.length, 1);
});

test('converse needs a lab, a prompt file, a brief and a whole number of turns', async (t) => {
  const root = await scratch(t);
  const { run } = await fakeRun(root);
  const lab = join(root, 'lab');
  await createLab({ name: 'one', from: run, root: lab });
  await writeFile(join(root, 'prompt.md'), 'p');
  await writeFile(join(root, 'brief.md'), 'b');
  const { calls, spawnFn } = scriptedClaude({});
  const base = {
    name: 'one',
    promptFile: join(root, 'prompt.md'),
    brief: join(root, 'brief.md'),
    maxTurns: 3,
    root: lab,
    spawnFn,
  };
  await assert.rejects(
    converse({ ...base, promptFile: null }),
    /--prompt-file is required/,
  );
  await assert.rejects(
    converse({ ...base, brief: null }),
    /--brief is required/,
  );
  await assert.rejects(converse({ ...base, maxTurns: 0 }), UsageError);
  await assert.rejects(converse({ ...base, name: 'ghost' }), /no such lab/);
  assert.equal(calls.length, 0);
});

test('converse shows the simulator the files of its --share folders: all on the first turn, then only the changed one, and a refused folder spawns nothing', async (t) => {
  const root = await scratch(t);
  const { run } = await fakeRun(root);
  const lab = join(root, 'lab');
  await createLab({ name: 'one', from: run, root: lab });
  const content = join(lab, 'one', 'project', 'design', 'content');
  await mkdir(content, { recursive: true });
  await writeFile(join(content, 'a.md'), 'Alpha copy.');
  await writeFile(join(content, 'b.md'), 'Beta copy.');
  await writeFile(join(root, 'prompt.md'), 'Write the copy.');
  await writeFile(join(root, 'brief.md'), 'Brief.');
  const scripted = scriptedClaude({
    agent: [
      {
        session_id: 's',
        result: 'Here is the copy, see design/content.',
        is_error: false,
      },
      { session_id: 's', result: 'Revised beta, final.', is_error: false },
    ],
    simulator: [{ result: 'Looks right.' }, { result: 'DONE' }],
  });
  // The agent revises b.md while it answers its second message.
  const spawnFn = async (args, options) => {
    if (args.includes('--resume'))
      await writeFile(join(content, 'b.md'), 'Beta copy, revised.');
    return scripted.spawnFn(args, options);
  };
  const outcome = await converse({
    name: 'one',
    promptFile: join(root, 'prompt.md'),
    brief: join(root, 'brief.md'),
    maxTurns: 5,
    shareDirs: ['design/content'],
    root: lab,
    spawnFn,
  });
  assert.equal(outcome.status, 'done');
  const simulatorCalls = scripted.calls.filter((call) =>
    call.args.includes('--tools'),
  );
  const first = simulatorCalls[0].input;
  assert.match(
    first,
    /## Files the agent gave you with this message\n\n### design\/content\/a\.md\nAlpha copy\.\n\n### design\/content\/b\.md\nBeta copy\./,
  );
  assert.ok(
    first.indexOf('## Files the agent gave you') >
      first.indexOf("## The agent's latest message"),
  );
  assert.ok(
    first.indexOf('## Files the agent gave you') < first.indexOf('Reply now:'),
  );
  const second = simulatorCalls[1].input;
  assert.match(second, /### design\/content\/b\.md\nBeta copy, revised\./);
  assert.equal(
    second.includes('Alpha copy.'),
    false,
    'the unchanged file is not repeated',
  );
  assert.equal(second.includes('### design/content/a.md'), false);
});

test('converse refuses a --share folder that is absolute or leaves the project before it runs the agent', async (t) => {
  const root = await scratch(t);
  const { run } = await fakeRun(root);
  const lab = join(root, 'lab');
  await createLab({ name: 'one', from: run, root: lab });
  await writeFile(join(root, 'prompt.md'), 'p');
  await writeFile(join(root, 'brief.md'), 'b');
  const { calls, spawnFn } = scriptedClaude({});
  for (const dir of ['../secrets', '/etc'])
    await assert.rejects(
      converse({
        name: 'one',
        promptFile: join(root, 'prompt.md'),
        brief: join(root, 'brief.md'),
        maxTurns: 3,
        shareDirs: [dir],
        root: lab,
        spawnFn,
      }),
      (error) => error instanceof UsageError && error.message.includes(dir),
    );
  assert.equal(calls.length, 0);
});

// A claude that changes the page's source while it answers the first message, and answers as the script says otherwise.
function pageChangingClaude(project, scripted) {
  return async (args, options) => {
    if (!args.includes('--resume') && !args.includes('--tools'))
      await writeFile(join(project, 'src', 'App.tsx'), 'the page');
    return scripted.spawnFn(args, options);
  };
}

const PICTURE_LINE = 'the whole page, top to bottom';
const SECTION_HEADING =
  '## The page as it is now (pictures taken in a browser after this message)';

test('converse with --view pictures the page after the turn that changed it, gives the pictures to the simulator, and saves NN.view.json', async (t) => {
  const root = await scratch(t);
  const { run } = await fakeRun(root);
  const lab = join(root, 'lab');
  await createLab({ name: 'one', from: run, root: lab });
  const project = join(lab, 'one', 'project');
  await writeFile(join(root, 'prompt.md'), 'Build the page.');
  await writeFile(join(root, 'brief.md'), 'Brief.');
  const captured = [];
  const captureFn = async ({ projectDir, outDir, width, cacheDir }) => {
    captured.push({ projectDir, outDir, width, cacheDir });
    await mkdir(outDir, { recursive: true });
    await writeFile(join(outDir, 'page-' + width + '.png'), 'picture');
    return [
      { path: join(outDir, 'page-' + width + '.png'), what: PICTURE_LINE },
    ];
  };
  const events = [];
  const scripted = scriptedClaude({
    agent: [
      { session_id: 's', result: 'Here is the page.', is_error: false },
      { session_id: 's', result: 'Final report: built.', is_error: false },
    ],
    simulator: [{ result: 'Oui.' }, { result: 'DONE' }],
  });
  const outcome = await converse({
    name: 'one',
    promptFile: join(root, 'prompt.md'),
    brief: join(root, 'brief.md'),
    maxTurns: 5,
    viewWidth: 390,
    captureFn,
    root: lab,
    spawnFn: pageChangingClaude(project, scripted),
    onEvent: (event) => events.push(event),
  });
  assert.equal(outcome.status, 'done');
  const picture = join(lab, 'one', 'client-view', '01', 'page-390.png');
  assert.deepEqual(
    events.filter((event) => event.type === 'view'),
    [
      {
        type: 'view',
        turn: 1,
        pictures: [{ path: picture, what: PICTURE_LINE }],
        error: null,
      },
      { type: 'view', turn: 2, pictures: [], error: null },
    ],
  );
  assert.deepEqual(captured, [
    {
      projectDir: project,
      outDir: join(lab, 'one', 'client-view', '01'),
      width: 390,
      cacheDir: join(lab, 'one', '.vite-cache'),
    },
  ]);
  const simulatorCalls = scripted.calls.filter((call) =>
    call.args.includes('--tools'),
  );
  assert.equal(valueOf(simulatorCalls[0].args, '--tools'), 'Read');
  assert.equal(
    simulatorCalls[0].cwd,
    join(lab, 'one', 'client-view', '01'),
    'the simulator reads from the folder of its pictures only',
  );
  assert.equal(simulatorCalls[1].cwd, join(lab, 'one'));
  assert.ok(
    simulatorCalls[0].input.includes(
      SECTION_HEADING +
        '\n\n- ' +
        picture +
        ': ' +
        PICTURE_LINE +
        '\n\nOpen each of these pictures with the Read tool before you answer.',
    ),
    'the first simulator turn is shown the picture',
  );
  assert.equal(
    simulatorCalls[1].input.includes(SECTION_HEADING),
    false,
    'the page did not change after the second message',
  );
  assert.equal(valueOf(simulatorCalls[1].args, '--tools'), '');
  assert.deepEqual(
    JSON.parse(
      await readFile(join(lab, 'one', 'turns', '01.view.json'), 'utf8'),
    ),
    { pictures: [{ path: picture, what: PICTURE_LINE }] },
  );
  assert.deepEqual(
    JSON.parse(
      await readFile(join(lab, 'one', 'turns', '02.view.json'), 'utf8'),
    ),
    { pictures: [] },
  );
});

test('a capture that fails is saved as the error of its turn, reported as an event, and the simulator is told so', async (t) => {
  const root = await scratch(t);
  const { run } = await fakeRun(root);
  const lab = join(root, 'lab');
  await createLab({ name: 'one', from: run, root: lab });
  const project = join(lab, 'one', 'project');
  await writeFile(join(root, 'prompt.md'), 'Build.');
  await writeFile(join(root, 'brief.md'), 'Brief.');
  const scripted = scriptedClaude({
    agent: [{ session_id: 's', result: 'Here is the page.', is_error: false }],
    simulator: [{ result: 'DONE' }],
  });
  const events = [];
  const outcome = await converse({
    name: 'one',
    promptFile: join(root, 'prompt.md'),
    brief: join(root, 'brief.md'),
    maxTurns: 3,
    viewWidth: 390,
    captureFn: async () => {
      throw new Error('the page server did not start');
    },
    root: lab,
    spawnFn: pageChangingClaude(project, scripted),
    onEvent: (event) => events.push(event),
  });
  assert.equal(outcome.status, 'done');
  assert.deepEqual(
    events.filter((event) => event.type === 'view'),
    [
      {
        type: 'view',
        turn: 1,
        pictures: [],
        error: 'the page server did not start',
      },
    ],
  );
  assert.deepEqual(
    JSON.parse(
      await readFile(join(lab, 'one', 'turns', '01.view.json'), 'utf8'),
    ),
    { pictures: [], error: 'the page server did not start' },
  );
  const [simulatorCall] = scripted.calls.filter((call) =>
    call.args.includes('--tools'),
  );
  assert.ok(
    simulatorCall.input.includes(
      SECTION_HEADING +
        '\n\nThe page could not be opened in a browser after this message: the page server did not start',
    ),
  );
  assert.equal(valueOf(simulatorCall.args, '--tools'), '');
});

test('converse without --view takes no picture, gives the simulator none, and saves no view file', async (t) => {
  const root = await scratch(t);
  const { run } = await fakeRun(root);
  const lab = join(root, 'lab');
  await createLab({ name: 'one', from: run, root: lab });
  const project = join(lab, 'one', 'project');
  await writeFile(join(root, 'prompt.md'), 'Build.');
  await writeFile(join(root, 'brief.md'), 'Brief.');
  let captures = 0;
  const scripted = scriptedClaude({
    agent: [{ session_id: 's', result: 'Here is the page.', is_error: false }],
    simulator: [{ result: 'DONE' }],
  });
  await converse({
    name: 'one',
    promptFile: join(root, 'prompt.md'),
    brief: join(root, 'brief.md'),
    maxTurns: 3,
    captureFn: async () => {
      captures += 1;
    },
    root: lab,
    spawnFn: pageChangingClaude(project, scripted),
  });
  assert.equal(captures, 0);
  const [simulatorCall] = scripted.calls.filter((call) =>
    call.args.includes('--tools'),
  );
  assert.equal(simulatorCall.input.includes(SECTION_HEADING), false);
  assert.equal(valueOf(simulatorCall.args, '--tools'), '');
  await assert.rejects(stat(join(lab, 'one', 'turns', '01.view.json')), {
    code: 'ENOENT',
  });
  await assert.rejects(stat(join(lab, 'one', 'client-view')), {
    code: 'ENOENT',
  });
});

test('a page view is printed as one line: the pictures, the unchanged page, or the failure', () => {
  assert.equal(
    viewLine({
      turn: 2,
      pictures: [
        { path: '/p.png', what: 'x' },
        { path: '/q.png', what: 'y' },
      ],
      error: null,
    }),
    'view, turn 02: 2 pictures',
  );
  assert.equal(
    viewLine({ turn: 12, pictures: [], error: null }),
    'view, turn 12: the page did not change',
  );
  assert.equal(
    viewLine({ turn: 3, pictures: [], error: 'the page server did not start' }),
    'view, turn 03: FAILED: the page server did not start',
  );
});

test('--view is a whole number of pixels of at least 320, and no flag means no page view', () => {
  assert.equal(parseViewWidth(undefined), null);
  assert.equal(parseViewWidth('320'), 320);
  assert.equal(parseViewWidth('1440'), 1440);
  for (const value of ['319', '2.5', 'abc', '', '-390', '0x140', '390px'])
    assert.throws(
      () => parseViewWidth(value),
      (error) => error instanceof UsageError && error.message.includes(value),
      value,
    );
});
