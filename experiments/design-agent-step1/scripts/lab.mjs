#!/usr/bin/env node
// A lab to run a design agent OUTSIDE the repository, so that no CLAUDE.md and no project memory of this
// repository reaches it (Claude Code reads the CLAUDE.md files of the directories above its working directory).
//   node scripts/lab.mjs new <name> --from <runDir> [--with-package <tarball>]
//       copies the project (without node_modules, .look, .rounds, .vite-cache, dist) to
//       ~/udixio-design-lab/<name>/project and links its node_modules to the shared install. With --with-package,
//       node_modules is an overlay of that install holding the packed package (lab-package.mjs), and the lab
//       directory links to it, so that npx finds the package from there
//   node scripts/lab.mjs run <name> --prompt-file <file> [--model opus] [--effort <level>] [--max-budget-usd <n>] [--max-minutes <n>] [--resume <sessionId>] [--message <text>]
//       [--setting-sources <list>] [--add-dir <dir>]... [--plugin-dir <dir>]... [--env KEY=VALUE]...
//       one turn of the Claude Code CLI in print mode, run from ~/udixio-design-lab/<name>; the JSON it prints
//       goes to turns/NN.json and the session id and the result are printed
//   node scripts/lab.mjs converse <name> --prompt-file <file> --brief <file> --max-turns <N> [the options of run]
//       the first turn, then a user simulator (lab-simulator.mjs) answers each message of the agent from the brief
//       and the agent is resumed with the answer; it stops when the simulator says DONE (exit 0), when a turn fails
//       (exit 1), or after N agent turns (exit 4). Each simulator exchange is saved as turns/NN.sim.*
//       --share <dir> (repeatable) also gives the simulator the files of a folder of the project (relative to it,
//       recursive) that are new or changed since its previous turn, in its input (lab-share.mjs)
//       --view <width> (a whole number of at least 320) also gives it the pictures of the page: after each agent turn
//       that changed the page's sources, the page is captured at that width in a browser (lab-view.mjs), and the
//       simulator is shown the pictures and may read them with the Read tool; each capture is saved as turns/NN.view.json
//   node scripts/lab.mjs isolation <name> [--model opus]
//       runs a tiny prompt that asks what the agent was given at startup and fails when the answer mentions this
//       repository's rules or memory; prints what the agent does see
// --setting-sources project,local keeps the user-level settings (plugins, skills, MCP servers, hooks) out of the turn too.
// Permissions are never bypassed: the turn runs in dontAsk mode with the scoped allow list below, so anything
// else is denied. LAB_ROOT in the environment moves the lab (tests).
import { spawn } from 'node:child_process';
import {
  cp,
  mkdir,
  readdir,
  readFile,
  readlink,
  realpath,
  rm,
  stat,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { UsageError } from './lab-errors.mjs';
import { installPackage } from './lab-package.mjs';
import { askSimulator, loadSimulatorPrompt } from './lab-simulator.mjs';
import { checkShareDir, createSharedFilesFeed } from './lab-share.mjs';
import { capturePageView, createPageViewFeed } from './lab-view.mjs';

export { UsageError };

const here = dirname(fileURLToPath(import.meta.url));
export const LAB_ROOT =
  process.env.LAB_ROOT ?? join(homedir(), 'udixio-design-lab');
export const SHARED_NODE_MODULES = resolve(
  here,
  '..',
  '..',
  'design-agent-step0',
  'shared',
  'node_modules',
);
// The repository's own install: pnpm hoists the runtime dependencies of a packed package there.
export const REPO_NODE_MODULES = resolve(
  here,
  '..',
  '..',
  '..',
  'node_modules',
);
export const PROJECT_DIR = 'project';
export const TURNS_DIR = 'turns';
// The pictures of the page taken for a conversation with --view, under the lab (the simulator's working folder).
export const CLIENT_VIEW_DIR = 'client-view';
// The dependency cache of the page server of a --view conversation, under the lab (outside the project's install).
export const VITE_CACHE_DIR = '.vite-cache';
// The narrowest --view width: a viewport of a phone and a little more.
export const MIN_VIEW_WIDTH = 320;
// Not copied from the project: installs, the look's captures and caches, the rounds' notes and the build.
export const EXCLUDED = new Set([
  'node_modules',
  '.look',
  '.rounds',
  '.vite-cache',
  'dist',
]);
export const DEFAULT_MODEL = 'opus';
// What the agent may do, and nothing else.
export const ALLOWED_TOOLS = [
  // An agent of the session may start others, as a user's Claude Code can.
  'Agent',
  'Read',
  'Edit',
  'Write',
  'Glob',
  'Grep',
  'Skill',
  'Bash(node:*)',
  'Bash(npx vite:*)',
  'Bash(npx @udixio/design-check:*)',
  'Bash(ls:*)',
  'Bash(cat:*)',
  'Bash(mkdir:*)',
  'Bash(cp:*)',
  'Bash(mv:*)',
  'Bash(find:*)',
  'Bash(grep:*)',
  'Bash(head:*)',
  'Bash(tail:*)',
  'Bash(sed:*)',
  'Bash(cd:*)',
  'Bash(date:*)',
  'Bash(echo:*)',
  'Bash(printf:*)',
  'Bash(npx tsc:*)',
  'Bash(wc:*)',
  'Bash(sort:*)',
  'Bash(jq:*)',
  'Bash(npm ls:*)',
  'Bash(curl:*)',
  'WebFetch(domain:localhost)',
  'WebFetch(domain:commons.wikimedia.org)',
  'WebFetch(domain:upload.wikimedia.org)',
  // Free-licence picture libraries: the agent looks for the pictures the client does not hold.
  'WebFetch(domain:api.openverse.org)',
  'WebFetch(domain:unsplash.com)',
  'WebFetch(domain:images.unsplash.com)',
  'WebFetch(domain:www.pexels.com)',
  'WebFetch(domain:images.pexels.com)',
];
export const PERMISSION_MODE = 'dontAsk';
export const ISOLATION_PROMPT =
  'List the instruction files and memory you were given at startup, headings only';
// What would show that this repository's rules or memory reached the agent.
export const LEAK_MARKERS = [
  'Talk to the maintainer in French',
  'MEMORY.md',
  'Udixio UI: a Material Design 3',
];

export const labDir = (name, root = LAB_ROOT) => join(root, name);

function checkName(name) {
  if (!name || !/^[\w.-]+$/.test(name))
    throw new UsageError(
      'a lab name is letters, digits, dots, dashes and underscores',
    );
}

// The directory of an existing lab; a UsageError when there is none.
export async function requireLab(name, root = LAB_ROOT) {
  checkName(name);
  const lab = labDir(name, root);
  await stat(lab).catch(() => {
    throw new UsageError(
      'no such lab: ' +
        lab +
        ' (node scripts/lab.mjs new ' +
        name +
        ' --from <runDir>)',
    );
  });
  return lab;
}

// The text of a file the user named; a UsageError when it is not there.
export async function readText(path) {
  return readFile(resolve(path), 'utf8').catch(() => {
    throw new UsageError('no such file: ' + resolve(path));
  });
}

// Copies the project of runDir to <lab>/<name>/project, without what EXCLUDED lists, and links its node_modules
// to the install the run uses (the shared one by default). With withPackage (a packed .tgz), node_modules is an
// overlay that holds the package (lab-package.mjs), and <lab>/<name>/node_modules links to it. Resolves the
// project's path; a lab that fails to build is removed.
export async function createLab({
  name,
  from,
  root = LAB_ROOT,
  withPackage = null,
  fallbackNodeModules = [REPO_NODE_MODULES],
}) {
  checkName(name);
  if (!from) throw new UsageError('--from <runDir> is required');
  const source = resolve(from);
  await stat(source).catch(() => {
    throw new UsageError('no such run: ' + source);
  });
  if (withPackage)
    await stat(resolve(withPackage)).catch(() => {
      throw new UsageError('no such package tarball: ' + resolve(withPackage));
    });
  const lab = labDir(name, root);
  const exists = await stat(lab).then(
    () => true,
    () => false,
  );
  if (exists) throw new UsageError('the lab ' + lab + ' exists already');
  const project = join(lab, PROJECT_DIR);
  await mkdir(lab, { recursive: true });
  try {
    await cp(source, project, {
      recursive: true,
      filter: (path) => !EXCLUDED.has(basename(path)),
    });
    const install = await readlink(join(source, 'node_modules'))
      .then(() => realpath(join(source, 'node_modules')))
      .catch(() => SHARED_NODE_MODULES);
    if (withPackage) {
      await installPackage({
        project,
        tarball: withPackage,
        base: install,
        fallbackNodeModules,
      });
      await symlink(
        join(PROJECT_DIR, 'node_modules'),
        join(lab, 'node_modules'),
      );
    } else {
      await symlink(install, join(project, 'node_modules'), 'dir');
    }
    await mkdir(join(lab, TURNS_DIR), { recursive: true });
  } catch (error) {
    await rm(lab, { recursive: true, force: true });
    throw error;
  }
  return project;
}

// The arguments of the claude command. The prompt goes through stdin: --allowedTools takes a list and would
// swallow a positional prompt.
export function buildClaudeArgs({
  model = DEFAULT_MODEL,
  resume = null,
  addDirs = [],
  settingSources = null,
  pluginDirs = [],
  effort = null,
  maxBudgetUsd = null,
} = {}) {
  return [
    '-p',
    '--model',
    model,
    '--output-format',
    'json',
    '--permission-mode',
    PERMISSION_MODE,
    '--allowedTools',
    ALLOWED_TOOLS.join(','),
    ...(effort ? ['--effort', effort] : []),
    ...(maxBudgetUsd === null
      ? []
      : ['--max-budget-usd', String(maxBudgetUsd)]),
    ...(resume ? ['--resume', resume] : []),
    ...(settingSources ? ['--setting-sources', settingSources] : []),
    ...addDirs.flatMap((dir) => ['--add-dir', resolve(dir)]),
    ...pluginDirs.flatMap((dir) => ['--plugin-dir', resolve(dir)]),
  ];
}

// The environment of a child process: this process's, with the given variables added for the child only.
export const childEnvironment = (extra = {}) => ({ ...process.env, ...extra });

// Runs claude with input on its stdin, from cwd, with env added to the environment; resolves { code, stdout, stderr,
// timedOut }. With timeoutMs, a run still going after that long is stopped (its process group, so that the agents and
// commands it started stop with it) and resolves timedOut: the hard cap on a run's time.
export function spawnClaude(
  args,
  { cwd, input, env = {}, timeoutMs = null, command = 'claude' },
) {
  return new Promise((resolveRun, reject) => {
    const child = spawn(command, args, {
      cwd,
      env: childEnvironment(env),
      stdio: ['pipe', 'pipe', 'pipe'],
      detached: timeoutMs !== null,
    });
    let stdout = '';
    let stderr = '';
    let timedOut = false;
    const timer =
      timeoutMs === null
        ? null
        : setTimeout(() => {
            timedOut = true;
            try {
              process.kill(-child.pid, 'SIGTERM');
            } catch {
              child.kill('SIGTERM');
            }
          }, timeoutMs);
    child.stdout.on('data', (chunk) => (stdout += chunk));
    child.stderr.on('data', (chunk) => (stderr += chunk));
    child.on('error', reject);
    child.on('close', (code) => {
      if (timer !== null) clearTimeout(timer);
      resolveRun({ code, stdout, stderr, timedOut });
    });
    child.stdin.end(input);
  });
}

// The number of the next turn of a lab: 1 when it has none.
export async function nextTurnNumber(lab) {
  const files = await readdir(join(lab, TURNS_DIR)).catch(() => []);
  const numbers = files
    .map((file) => /^(\d+)\.json$/.exec(file))
    .filter(Boolean)
    .map((match) => Number(match[1]));
  return numbers.length ? Math.max(...numbers) + 1 : 1;
}

// One turn. The text is the message of a resumed session, else the prompt file's content. Saves the CLI's JSON (the
// raw output with the error when it is not JSON) to turns/NN.json and the text sent to turns/NN.prompt.md.
// pluginDirs load plugins for this turn, env is added to the child's environment. Resolves { turn, file, session,
// result, cost, duration, isError }.
export async function runTurn({
  name,
  promptFile = null,
  message = null,
  model = DEFAULT_MODEL,
  resume = null,
  addDirs = [],
  settingSources = null,
  pluginDirs = [],
  effort = null,
  maxBudgetUsd = null,
  maxMinutes = null,
  env = {},
  root = LAB_ROOT,
  spawnFn = spawnClaude,
}) {
  const lab = await requireLab(name, root);
  if (message === null && promptFile === null)
    throw new UsageError('--prompt-file or --message is required');
  for (const dir of pluginDirs)
    await stat(resolve(dir)).catch(() => {
      throw new UsageError('no such plugin: ' + resolve(dir));
    });
  const text = message ?? (await readText(promptFile));
  const turn = await nextTurnNumber(lab);
  const prefix = join(lab, TURNS_DIR, String(turn).padStart(2, '0'));
  await mkdir(join(lab, TURNS_DIR), { recursive: true });
  await writeFile(prefix + '.prompt.md', text);
  const {
    code,
    stdout,
    stderr,
    timedOut = false,
  } = await spawnFn(
    buildClaudeArgs({
      model,
      resume,
      addDirs,
      settingSources,
      pluginDirs,
      effort,
      maxBudgetUsd,
    }),
    {
      cwd: lab,
      input: text,
      env,
      timeoutMs: maxMinutes === null ? null : maxMinutes * 60000,
    },
  );
  let json;
  try {
    json = JSON.parse(stdout);
  } catch {
    json = {
      is_error: true,
      error: timedOut
        ? 'stopped at the time cap of ' + maxMinutes + ' min'
        : 'the CLI did not print JSON',
      exit_code: code,
      stdout,
      stderr,
    };
  }
  await writeFile(prefix + '.json', JSON.stringify(json, null, 2) + '\n');
  return {
    turn,
    file: prefix + '.json',
    session: json.session_id ?? null,
    result: json.result ?? json.error ?? '',
    cost: json.total_cost_usd ?? null,
    duration: json.duration_ms ?? null,
    isError: Boolean(json.is_error) || code !== 0,
  };
}

// A line that says something was not given ("no MEMORY.md index was loaded") is a mention, not a leak.
const NEGATION = /\b(no|not|none|nothing|without|never)\b|n't/i;

// The markers of this repository that a text holds on a line that does not deny them. The answer to the isolation
// prompt names the files it did not get, so a bare mention of MEMORY.md is not a leak.
export const findLeaks = (text) =>
  LEAK_MARKERS.filter((marker) =>
    text
      .split('\n')
      .some((line) => line.includes(marker) && !NEGATION.test(line)),
  );

// The lines of a text that hold a marker, so that a mention that says "nothing was loaded" can be told from a leak.
export const leakContext = (text) =>
  text
    .split('\n')
    .filter((line) => LEAK_MARKERS.some((marker) => line.includes(marker)));

export async function checkIsolation({
  name,
  model = DEFAULT_MODEL,
  settingSources = null,
  root = LAB_ROOT,
  spawnFn = spawnClaude,
}) {
  const turn = await runTurn({
    name,
    message: ISOLATION_PROMPT,
    model,
    settingSources,
    root,
    spawnFn,
  });
  return {
    ...turn,
    leaks: findLeaks(turn.result),
    context: leakContext(turn.result),
  };
}

// The conversation of the agent with its user simulator: the first turn's prompt, then each message of the agent
// answered by the simulator from the brief, and the agent resumed with the answer. It stops when the simulator says
// DONE (status done), when an agent turn fails (error), or after maxTurns agent turns (max-turns). onEvent gets each
// agent turn and each simulator reply as they happen. Each simulator exchange is saved as turns/NN.sim.*, NN being
// the agent turn it answers. shareDirs are folders of the project whose new or changed files the simulator is shown
// after each agent turn. onEvent gets each agent turn, each page view (with viewWidth: { type: 'view', turn, pictures,
// error }) and each simulator reply, as they happen.
export async function converse({
  name,
  promptFile,
  brief,
  maxTurns,
  shareDirs = [],
  model = DEFAULT_MODEL,
  effort = null,
  maxBudgetUsd = null,
  maxMinutes = null,
  pluginDirs = [],
  env = {},
  settingSources = null,
  addDirs = [],
  root = LAB_ROOT,
  spawnFn = spawnClaude,
  viewWidth = null,
  captureFn = capturePageView,
  onEvent = () => {},
}) {
  if (!promptFile) throw new UsageError('--prompt-file is required');
  if (!brief) throw new UsageError('--brief is required');
  if (!Number.isInteger(maxTurns) || maxTurns < 1)
    throw new UsageError('--max-turns takes a whole number of at least 1');
  for (const dir of shareDirs) checkShareDir(dir);
  const lab = await requireLab(name, root);
  const briefText = await readText(brief);
  const prompt = await readText(promptFile);
  const nextSharedFiles = createSharedFilesFeed({
    projectDir: join(lab, PROJECT_DIR),
    dirs: shareDirs,
  });
  // Read before the first agent turn: the page as it was before the conversation is the baseline, never pictured.
  const nextView =
    viewWidth === null
      ? null
      : await createPageViewFeed({
          projectDir: join(lab, PROJECT_DIR),
          outRoot: join(lab, CLIENT_VIEW_DIR),
          width: viewWidth,
          cacheDir: join(lab, VITE_CACHE_DIR),
          capture: captureFn,
        });
  const systemPrompt = await loadSimulatorPrompt();
  const common = {
    name,
    model,
    effort,
    maxBudgetUsd,
    maxMinutes,
    pluginDirs,
    env,
    settingSources,
    addDirs,
    root,
    spawnFn,
  };
  const transcript = [{ from: 'user', text: prompt }];
  let turn = await runTurn({ ...common, message: prompt });
  let agentTurns = 1;
  for (;;) {
    onEvent({ type: 'agent', turn });
    const outcome = (status, reason = null) => ({
      status,
      reason,
      turns: agentTurns,
      session: turn.session,
    });
    if (turn.isError || !turn.session)
      return outcome('error', turn.result || 'the agent turn failed');
    const view = nextView ? await nextView(turn.turn) : null;
    if (view) {
      await saveView(lab, turn.turn, view);
      onEvent({
        type: 'view',
        turn: turn.turn,
        pictures: view.pictures,
        error: view.error ?? null,
      });
    }
    const files = await nextSharedFiles();
    const sim = await askSimulator({
      brief: briefText,
      transcript,
      message: turn.result,
      files,
      view,
      systemPrompt,
      cwd: lab,
      spawnFn,
    });
    await saveSimulatorExchange(lab, turn.turn, sim);
    onEvent({ type: 'user', turn: turn.turn, sim });
    if (sim.isError) return outcome('error', 'the user simulator failed');
    if (sim.done) return outcome('done');
    if (sim.reply === '')
      return outcome('error', 'the user simulator gave no answer');
    if (agentTurns >= maxTurns) return outcome('max-turns');
    transcript.push(
      { from: 'agent', text: turn.result },
      { from: 'user', text: sim.reply },
    );
    turn = await runTurn({
      ...common,
      message: sim.reply,
      resume: turn.session,
    });
    agentTurns += 1;
  }
}

// The pictures of the page taken after agent turn n, with the error when the capture failed, as turns/NN.view.json.
async function saveView(lab, n, view) {
  const prefix = join(lab, TURNS_DIR, String(n).padStart(2, '0'));
  await writeFile(prefix + '.view.json', JSON.stringify(view, null, 2) + '\n');
}

// What the simulator was given for agent turn n, its CLI JSON, and its reply (or DONE).
async function saveSimulatorExchange(lab, n, sim) {
  const prefix = join(lab, TURNS_DIR, String(n).padStart(2, '0'));
  await writeFile(prefix + '.sim.prompt.md', sim.prompt);
  await writeFile(
    prefix + '.sim.json',
    JSON.stringify(sim.json, null, 2) + '\n',
  );
  await writeFile(prefix + '.sim.md', sim.reply + '\n');
}

// The options of a subcommand: --flag value pairs; the repeatable ones collect a list; returns { positional, flags }.
export function parseFlags(argv, known, repeatable = []) {
  const positional = [];
  const flags = {};
  const rest = [...argv];
  while (rest.length > 0) {
    const arg = rest.shift();
    if (!arg.startsWith('--')) {
      positional.push(arg);
      continue;
    }
    const key = arg.slice(2);
    if (!known.includes(key)) throw new UsageError('unknown option ' + arg);
    const value = rest.shift();
    if (value === undefined) throw new UsageError(arg + ' needs a value');
    flags[key] = repeatable.includes(key)
      ? [...(flags[key] ?? []), value]
      : value;
  }
  return { positional, flags };
}

// The environment variables of --env, KEY=VALUE each: the value is everything after the first equals sign.
export function parseEnvAssignments(list) {
  const env = {};
  for (const item of list) {
    const match = /^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/s.exec(item);
    if (!match) throw new UsageError('--env takes KEY=VALUE, got ' + item);
    env[match[1]] = match[2];
  }
  return env;
}

// --max-turns: a whole number of at least 1, required.
export function parseMaxTurns(value) {
  if (value === undefined) throw new UsageError('--max-turns <N> is required');
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1)
    throw new UsageError(
      '--max-turns takes a whole number of at least 1, got ' + value,
    );
  return n;
}

// --view: a whole number of pixels of at least MIN_VIEW_WIDTH, or null when the flag is not given.
export function parseViewWidth(value) {
  if (value === undefined) return null;
  if (!/^\d+$/.test(value) || Number(value) < MIN_VIEW_WIDTH)
    throw new UsageError(
      '--view takes a whole number of pixels of at least ' +
        MIN_VIEW_WIDTH +
        ', got ' +
        value,
    );
  return Number(value);
}

export const USAGE = [
  'usage: node scripts/lab.mjs new <name> --from <runDir> [--with-package <tarball>]',
  '       node scripts/lab.mjs run <name> --prompt-file <file> [--model opus] [--effort <level>] [--max-budget-usd <n>] [--max-minutes <n>] [--resume <sessionId>] [--message <text>] [--setting-sources <list>] [--add-dir <dir>]... [--plugin-dir <dir>]... [--env KEY=VALUE]...',
  '       node scripts/lab.mjs converse <name> --prompt-file <file> --brief <file> --max-turns <N> [--model opus] [--effort <level>] [--max-budget-usd <n>] [--max-minutes <n>] [--setting-sources <list>] [--add-dir <dir>]... [--plugin-dir <dir>]... [--env KEY=VALUE]... [--share <dir>]... [--view <width>]',
  '       node scripts/lab.mjs isolation <name> [--model opus] [--setting-sources <list>]',
].join('\n');

const RUN_FLAGS = [
  'prompt-file',
  'model',
  'effort',
  'max-budget-usd',
  'max-minutes',
  'resume',
  'message',
  'add-dir',
  'setting-sources',
  'plugin-dir',
  'env',
];
const REPEATABLE = ['add-dir', 'plugin-dir', 'env', 'share'];
const EXIT_CODES = { done: 0, error: 1, 'max-turns': 4 };

// A flag's value as a number above 0, or null when the flag is absent; anything else is a usage error.
function positiveNumber(value, flag) {
  if (value === undefined) return null;
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0)
    throw new UsageError('--' + flag + ' takes a number above 0: ' + value);
  return number;
}

// The options of the agent's turns, from the flags of a command.
function agentOptions(flags) {
  return {
    model: flags.model ?? DEFAULT_MODEL,
    effort: flags.effort ?? null,
    maxBudgetUsd: positiveNumber(flags['max-budget-usd'], 'max-budget-usd'),
    maxMinutes: positiveNumber(flags['max-minutes'], 'max-minutes'),
    settingSources: flags['setting-sources'] ?? null,
    addDirs: flags['add-dir'] ?? [],
    pluginDirs: flags['plugin-dir'] ?? [],
    env: parseEnvAssignments(flags.env ?? []),
  };
}

const print = (turn) => {
  console.log('session_id: ' + turn.session);
  console.log(
    'turn ' +
      turn.turn +
      ' -> ' +
      turn.file +
      (turn.cost === null
        ? ''
        : ' (cost $' + turn.cost + ', ' + turn.duration + ' ms)'),
  );
  console.log(turn.result);
};

// The line that tells of a page view: the pictures taken, that the page did not change, or why the capture failed.
export function viewLine({ turn, pictures, error }) {
  const label = 'view, turn ' + String(turn).padStart(2, '0') + ': ';
  if (error) return label + 'FAILED: ' + error;
  if (pictures.length === 0) return label + 'the page did not change';
  return label + pictures.length + ' pictures';
}

const printEvent = (event) => {
  if (event.type === 'view') {
    console.log(viewLine(event));
    return;
  }
  if (event.type === 'agent') {
    console.log(
      '--- agent, turn ' +
        event.turn.turn +
        ' (session ' +
        event.turn.session +
        ')',
    );
    console.log(event.turn.result);
    return;
  }
  const answer = event.sim.isError
    ? 'the user simulator failed'
    : event.sim.done
      ? 'DONE'
      : event.sim.reply;
  console.log('--- user, after turn ' + event.turn + ': ' + answer);
};

async function main(argv) {
  const [command, ...rest] = argv;
  if (command === 'new') {
    const { positional, flags } = parseFlags(rest, ['from', 'with-package']);
    console.log(
      await createLab({
        name: positional[0],
        from: flags.from,
        withPackage: flags['with-package'] ?? null,
      }),
    );
    return 0;
  }
  if (command === 'run') {
    const { positional, flags } = parseFlags(rest, RUN_FLAGS, REPEATABLE);
    const turn = await runTurn({
      name: positional[0],
      promptFile: flags['prompt-file'] ?? null,
      message: flags.message ?? null,
      resume: flags.resume ?? null,
      ...agentOptions(flags),
    });
    print(turn);
    return turn.isError ? 1 : 0;
  }
  if (command === 'converse') {
    const { positional, flags } = parseFlags(
      rest,
      [
        'prompt-file',
        'brief',
        'max-turns',
        'model',
        'effort',
        'max-budget-usd',
        'max-minutes',
        'add-dir',
        'setting-sources',
        'plugin-dir',
        'env',
        'share',
        'view',
      ],
      REPEATABLE,
    );
    const outcome = await converse({
      name: positional[0],
      promptFile: flags['prompt-file'] ?? null,
      brief: flags.brief ?? null,
      maxTurns: parseMaxTurns(flags['max-turns']),
      shareDirs: flags.share ?? [],
      viewWidth: parseViewWidth(flags.view),
      ...agentOptions(flags),
      onEvent: printEvent,
    });
    console.log(
      'status ' +
        outcome.status +
        (outcome.reason ? ' (' + outcome.reason + ')' : '') +
        ' after ' +
        outcome.turns +
        ' agent turn(s), session ' +
        outcome.session,
    );
    return EXIT_CODES[outcome.status];
  }
  if (command === 'isolation') {
    const { positional, flags } = parseFlags(rest, [
      'model',
      'setting-sources',
    ]);
    const outcome = await checkIsolation({
      name: positional[0],
      model: flags.model ?? DEFAULT_MODEL,
      settingSources: flags['setting-sources'] ?? null,
    });
    print(outcome);
    if (outcome.leaks.length > 0) {
      console.error(
        'isolation FAILED, the answer holds: ' + outcome.leaks.join('; '),
      );
      for (const line of outcome.context) console.error('  > ' + line.trim());
    } else {
      console.log(
        'isolation ok: none of the markers of this repository in the answer',
      );
      if (outcome.context.length > 0)
        console.log('(a marker is named only to say it was not given)');
    }
    return outcome.leaks.length > 0 || outcome.isError ? 1 : 0;
  }
  throw new UsageError(USAGE);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = await main(process.argv.slice(2));
  } catch (error) {
    console.error(
      error instanceof UsageError
        ? error.message
        : 'lab error: ' + error.message,
    );
    process.exitCode = error instanceof UsageError ? 2 : 3;
  }
}
