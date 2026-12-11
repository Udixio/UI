// The gate's order and stopping, with the commands of the stages replaced by a recorder (they are tested on their own).
// Ported from the lab's check.test.mjs.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  CHECK_STDOUT_BUDGET,
  RUNNERS,
  STAGES,
  pathsOf,
  runGate,
  stageArguments,
  type GateOptions,
  type Stage,
  type StageRunner,
} from './check';
import { acceptHintLine } from './accept';
import {
  EXIT_FINDINGS,
  EXIT_INFRASTRUCTURE,
  EXIT_OK,
  type ExitCode,
} from './exit-codes';
import { createFinding } from './finding';
import { defaultProbeWidths } from './probe';
import { recordIo } from './test-support/command-io';
import { startTestServer } from './test-support/page-server';
import { makeProject, type TestProject } from './test-support/project';

const TIMEOUT_MS = 180000;

// The recorder tests replace the disk: the log of the gate goes nowhere there.
const noLog = async (): Promise<void> => undefined;
const gate = (
  context: Parameters<typeof runGate>[0],
  options: GateOptions = {},
) => runGate(context, { writeLog: noLog, ...options });

const CONTEXT = {
  projectDir: '/proj',
  origin: 'http://localhost:5173',
  paths: ['/'],
};

// A runner that records the commands it is asked for; codes gives the exit code of the nth call (1-based), 0 otherwise.
function recorder(codes: Readonly<Record<number, ExitCode>> = {}) {
  const calls: string[][] = [];
  const run: StageRunner = async (command, argv) => {
    calls.push([command, ...argv]);
    return codes[calls.length] ?? EXIT_OK;
  };
  return { calls, run };
}

// A stage of a page that reads the widths given, as the stages of the gate do.
const pageStage = (
  name: string,
  label: string,
  widths: readonly number[],
): Stage => ({
  name,
  command: 'probe',
  args: [],
  scope: 'page',
  widths: { label, of: async () => widths },
});

function stageNamed(name: string): Stage {
  const stage = STAGES.find((entry) => entry.name === name);
  if (stage === undefined) throw new Error('no stage ' + name);
  return stage;
}

describe('the stages', () => {
  it('are, in order: lint, copy, theme, reference comparison, probe every width light, probe desktop dark with reduced motion, look (all widths)', () => {
    expect(STAGES.map((stage) => stage.name)).toEqual([
      'lint',
      'copy',
      'theme',
      'reference comparison',
      'probe every width light',
      'probe desktop dark with reduced motion',
      'look (all widths)',
    ]);
  });

  it('probe in light once, with no --width, so that it reads the widths probe reads by default', () => {
    const light = stageNamed('probe every width light');
    expect(light).toMatchObject({ command: 'probe', args: [] });
    expect(light.widths?.of).toBe(defaultProbeWidths);
    expect(light.widths?.label).toBe('light');
  });

  it('probe in dark once, at 1440 with motion, and look reads the widths of its captures', async () => {
    const dark = stageNamed('probe desktop dark with reduced motion');
    expect(stageArguments(dark, { ...CONTEXT, path: '/' }).slice(-4)).toEqual([
      '--width',
      '1440',
      '--dark',
      '--motion',
    ]);
    expect(await dark.widths?.of('/nowhere')).toEqual([1440]);
    const look = stageNamed('look (all widths)');
    expect(await look.widths?.of('/nowhere')).toEqual([
      390, 768, 1024, 1280, 1440,
    ]);
  });

  it('point their command at the project, and the page stages at the served origin and path', () => {
    const context = {
      projectDir: '/proj',
      origin: 'http://localhost:1',
      path: '/a',
    };
    const [lint, copy, theme] = STAGES;
    expect(stageArguments(lint, context)).toEqual(['--project', '/proj']);
    expect(stageArguments(copy, context)).toEqual([
      '--project',
      '/proj',
      '--url',
      'http://localhost:1',
      '--path',
      '/a',
    ]);
    expect(stageArguments(theme, context)).toEqual(['--project', '/proj']);
  });

  it('lint runs first, on the project alone: it reads the source, not a page', () => {
    expect(STAGES[0]).toMatchObject({ command: 'lint', scope: 'project' });
  });

  it('each has a command in RUNNERS', () => {
    expect(
      STAGES.filter((stage) => !Object.hasOwn(RUNNERS, stage.command)),
    ).toEqual([]);
  });
});

describe('runGate', () => {
  it('runs the stages in order and resolves them all passed, with the widths they read', async () => {
    const { run, calls } = recorder();
    const io = recordIo();
    const result = await gate(CONTEXT, { run, io });
    expect(calls.map(([command]) => command)).toEqual([
      'lint',
      'copy',
      'theme',
      'beside-check',
      'probe',
      'probe',
      'look',
    ]);
    expect(calls[4]).toEqual([
      'probe',
      '--project',
      '/proj',
      '--url',
      'http://localhost:5173',
      '--path',
      '/',
    ]);
    expect(calls[5].slice(-4)).toEqual([
      '--width',
      '1440',
      '--dark',
      '--motion',
    ]);
    expect(result).toEqual({
      passed: STAGES.map((stage) => stage.name),
      failed: null,
      code: EXIT_OK,
    });
    expect(io.out.at(-1)).toBe(
      '== check passed: 7 stages; widths read: light 390, 1024, 1280, 1440; dark 1440; look 390, 768, 1024, 1280, 1440 ==; full output: .udixio/check.log',
    );
  });

  it('stops at the first failing stage, names it and exits 1', async () => {
    const { run, calls } = recorder({ 5: EXIT_FINDINGS });
    const io = recordIo();
    const result = await gate(CONTEXT, { run, io });
    expect(calls).toHaveLength(5);
    expect(result).toEqual({
      passed: ['lint', 'copy', 'theme', 'reference comparison'],
      failed: 'probe every width light',
      code: EXIT_FINDINGS,
    });
    expect(io.out.at(-1)).toBe(
      '== check failed at stage 5/7: probe every width light (exit 1); widths read: light 390, 1024, 1280, 1440 ==; full output: .udixio/check.log',
    );
  });

  it('stops on a stage that could not run, and exits 3 so that the page is not blamed', async () => {
    const { run } = recorder({ 1: EXIT_INFRASTRUCTURE });
    const io = recordIo();
    const result = await gate(CONTEXT, { run, io });
    expect(result.failed).toBe('lint');
    expect(result.code).toBe(EXIT_INFRASTRUCTURE);
    expect(io.out.at(-1)).toMatch(
      /\(exit 3\) ==; full output: \.udixio\/check\.log$/,
    );
  });

  it('names the widths of the stages that ran before a stage that could not run, and not its own', async () => {
    const stages = [
      pageStage('light', 'light', [390]),
      pageStage('dark', 'dark', [1440]),
      pageStage('look', 'look', [1280]),
    ];
    const { run } = recorder({ 2: EXIT_INFRASTRUCTURE });
    const io = recordIo();
    await gate(CONTEXT, { run, io, stages });
    expect(io.out.at(-1)).toBe(
      '== check failed at stage 2/3: dark (exit 3); widths read: light 390 ==; full output: .udixio/check.log',
    );
  });

  it('lists the widths of each label once, sorted, over the stages and the paths', async () => {
    const stages = [
      pageStage('light one', 'light', [1024, 390]),
      pageStage('dark', 'dark', [1440]),
      pageStage('light two', 'light', [640, 390]),
    ];
    const io = recordIo();
    await gate(CONTEXT, { run: recorder().run, io, stages });
    expect(io.out.at(-1)).toBe(
      '== check passed: 3 stages; widths read: light 390, 640, 1024; dark 1440 ==; full output: .udixio/check.log',
    );
    const several = recordIo();
    await gate(
      { ...CONTEXT, paths: ['/', '/pricing'] },
      { run: recorder().run, io: several, stages },
    );
    expect(several.out.at(-1)).toBe(
      '== check passed: 6 stages; widths read: light 390, 640, 1024; dark 1440 ==; full output: .udixio/check.log',
    );
  });

  it('takes the stages as data: a stage a new check adds plugs in with its command', async () => {
    const lint: Stage = {
      name: 'lint',
      command: 'lint',
      args: [],
      scope: 'project',
    };
    const { run, calls } = recorder();
    await gate(CONTEXT, { run, io: recordIo(), stages: [lint, ...STAGES] });
    expect(calls[0]).toEqual(['lint', '--project', '/proj']);
    expect(calls).toHaveLength(STAGES.length + 1);
  });

  it('runs the stages of the page on each path, and those of the project once', async () => {
    const { run, calls } = recorder();
    const io = recordIo();
    await gate({ ...CONTEXT, paths: ['/', '/pricing'] }, { run, io });
    const themes = calls.filter(([command]) => command === 'theme');
    expect(themes).toHaveLength(1);
    const paths = calls
      .filter(([command]) => command === 'look')
      .map((argv) => argv[argv.indexOf('--path') + 1]);
    expect(paths).toEqual(['/', '/pricing']);
    expect(io.out).toContain('== stage 2/7: copy / ==');
    expect(io.out).toContain('== stage 1/4: copy /pricing ==');
  });

  it('records a stage whose command does not exist as one that could not run: exit 3, its reason on the output', async () => {
    const io = recordIo();
    const result = await gate(CONTEXT, {
      io,
      stages: [{ name: 'x', command: 'nope', args: [], scope: 'project' }],
    });
    expect(result).toEqual({
      passed: [],
      failed: 'x',
      code: EXIT_INFRASTRUCTURE,
    });
    expect(io.out).toContain('no command nope for a stage');
  });

  it('prints the summary and keeps the exit code of the stages when the log cannot be written', async () => {
    const io = recordIo();
    const unwritten = async (): Promise<void> => {
      throw new Error('EACCES: permission denied, open .udixio/check.log');
    };
    const run: StageRunner = async (_command, _argv, stageIo) => {
      stageIo.findings?.([
        createFinding('FAIL', 'a-check', '[hero] "text"', 'a detail'),
      ]);
      return EXIT_FINDINGS;
    };
    const result = await gate(CONTEXT, {
      run,
      io,
      stages: [STAGES[0]],
      writeLog: unwritten,
    });
    expect(result).toEqual({ passed: [], failed: 'lint', code: EXIT_FINDINGS });
    expect(io.out).toContain('FAIL a-check [hero] "text": a detail');
    expect(io.out.at(-1)).toBe(
      '== check failed at stage 1/1: lint (exit 1) ==; the log could not be written: EACCES: permission denied, open .udixio/check.log',
    );
  });

  it('records a stage that throws as one that could not run, and still prints the findings before it and writes the log', async () => {
    const io = recordIo();
    const logs: string[][] = [];
    const keep = async (
      _projectDir: string,
      lines: readonly string[],
    ): Promise<void> => {
      logs.push([...lines]);
    };
    const stages: Stage[] = [
      { name: 'first', command: 'first', args: [], scope: 'project' },
      { name: 'second', command: 'second', args: [], scope: 'project' },
    ];
    const run: StageRunner = async (command, _argv, stageIo) => {
      if (command === 'second') throw new Error('no browser found');
      stageIo.findings?.([
        createFinding('WARN', 'a-warn', '[hero] "text"', 'a detail'),
      ]);
      return EXIT_OK;
    };
    const result = await gate(CONTEXT, { run, io, stages, writeLog: keep });
    expect(result).toEqual({
      passed: ['first'],
      failed: 'second',
      code: EXIT_INFRASTRUCTURE,
    });
    expect(io.out).toContain('WARN a-warn [hero] "text": a detail');
    expect(io.out).toContain('no browser found');
    expect(io.out.at(-1)).toBe(
      '== check failed at stage 2/2: second (exit 3) ==; full output: .udixio/check.log',
    );
    expect(logs.at(-1)).toContain('no browser found');
    expect(logs.at(-1)).toContain('== stage 2/2: second ==');
  });

  it('prints each banner as its stage starts, and writes the log as the run goes', async () => {
    const folder = await makeProject();
    try {
      const io = recordIo();
      const seen: { out: string[]; log: string | null } = {
        out: [],
        log: null,
      };
      const stages: Stage[] = [
        { name: 'first', command: 'first', args: [], scope: 'project' },
        { name: 'second', command: 'second', args: [], scope: 'project' },
      ];
      const run: StageRunner = async (command, _argv, stageIo) => {
        if (command === 'first') {
          stageIo.stdout('first output');
          return EXIT_OK;
        }
        seen.out = [...io.out];
        seen.log = await readFile(
          join(folder.dir, '.udixio/check.log'),
          'utf8',
        ).catch(() => null);
        return EXIT_OK;
      };
      await runGate(
        { projectDir: folder.dir, origin: 'http://localhost:1', paths: ['/'] },
        { stages, run, io },
      );
      expect(seen.out).toContain('== stage 1/2: first ==');
      expect(seen.log).toContain('first output');
    } finally {
      await folder.remove();
    }
  });

  it('says so under its banner when a stage exits 1 with no FAIL finding handed over, and points to the log', async () => {
    const io = recordIo();
    const silent: StageRunner = async () => EXIT_FINDINGS;
    const result = await gate(CONTEXT, {
      run: silent,
      io,
      stages: [STAGES[0]],
    });
    expect(result.code).toBe(EXIT_FINDINGS);
    const banner = io.out.indexOf('== stage 1/1: lint ==');
    expect(io.out[banner + 1]).toBe(
      'stage exited 1 with no FAIL finding handed over: see .udixio/check.log',
    );
    const handed: StageRunner = async (_command, _argv, stageIo) => {
      stageIo.findings?.([
        createFinding('FAIL', 'a-check', '[hero] "text"', 'a detail'),
      ]);
      return EXIT_FINDINGS;
    };
    const named = recordIo();
    await gate(CONTEXT, { run: handed, io: named, stages: [STAGES[0]] });
    expect(
      named.out.some((line) => line.startsWith('stage exited 1 with no FAIL')),
    ).toBe(false);
  });
});

describe('pathsOf', () => {
  const target = { projectDir: '/p', url: null, path: '/a' };
  it('is --path when it was given, else the paths of design.json, else /', () => {
    expect(pathsOf(target, ['/x', '/y'], true)).toEqual(['/a']);
    expect(pathsOf(target, ['/x', '/y'], false)).toEqual(['/x', '/y']);
    expect(pathsOf(target, undefined, false)).toEqual(['/']);
  });
});

describe('the summary of a gate', () => {
  let project: TestProject | null = null;
  afterEach(async () => {
    await project?.remove();
    project = null;
  });

  it('prints the failures, what the accept list took and what lint silenced, keeps the whole output in .udixio/check.log and names the log on its last line', async () => {
    project = await makeProject({
      'src/App.tsx': [
        'export const A = () => <p className="text-lg !p-2">A</p>;',
        'export const B = () => (',
        '  // eslint-disable-next-line udixio/no-important-tailwind-classes -- the brand padding',
        '  <p className="!m-2">B</p>',
        ');',
        'export const C = () => <p className="!m-3">C</p>;',
        '',
      ].join('\n'),
      '.udixio/design.json': JSON.stringify({
        accept: [
          {
            kind: 'no-important-tailwind-classes',
            where: 'src/App.tsx:6',
            reason: 'kept on purpose',
          },
        ],
      }),
    });
    const io = recordIo();
    const result = await runGate(
      { projectDir: project.dir, origin: 'http://localhost:1', paths: ['/'] },
      { stages: [STAGES[0]], io },
    );
    expect(result.code).toBe(EXIT_FINDINGS);
    const printed = io.out;
    expect(printed[0]).toBe('== stage 1/1: lint ==');
    expect(
      printed.some((line) =>
        line.startsWith('FAIL no-text-style-classes src/App.tsx:1: '),
      ),
    ).toBe(true);
    expect(
      printed.some((line) =>
        line.startsWith('WARN no-important-tailwind-classes src/App.tsx:1: '),
      ),
    ).toBe(true);
    expect(printed).toContain(acceptHintLine('no-important-tailwind-classes'));
    expect(printed).toContain(
      'accepted no-important-tailwind-classes at src/App.tsx:6: 1 finding: kept on purpose',
    );
    expect(printed).toContain('lint-silenced: 1 finding in 1 file');
    expect(printed.some((line) => line.startsWith('INFO'))).toBe(false);
    expect(printed.at(-1)).toMatch(
      /^== check failed at stage 1\/1: lint \(exit 1\).*==; full output: \.udixio\/check\.log$/,
    );
    const log = await readFile(join(project.dir, '.udixio/check.log'), 'utf8');
    expect(log).toMatch(/^== stage 1\/1: lint ==$/m);
    expect(log).toMatch(/^INFO lint-silenced src\/App\.tsx:4: /m);
    expect(log).toMatch(/^INFO theme-unavailable @udixio\/theme: /m);
  });

  it('fits its output in CHECK_STDOUT_BUDGET, with the failures first and one line that counts the ones left out', async () => {
    const source = Array.from(
      { length: 200 },
      (_, index) => '<p className="text-lg">' + index + '</p>;',
    );
    project = await makeProject({ 'src/Long.tsx': source.join('\n') + '\n' });
    const io = recordIo();
    const result = await runGate(
      { projectDir: project.dir, origin: 'http://localhost:1', paths: ['/'] },
      { stages: [STAGES[0]], io },
    );
    expect(result.code).toBe(EXIT_FINDINGS);
    expect(io.out.join('\n').length).toBeLessThanOrEqual(CHECK_STDOUT_BUDGET);
    expect(
      io.out.some((line) =>
        line.startsWith('FAIL no-text-style-classes src/Long.tsx:1: '),
      ),
    ).toBe(true);
    expect(io.out.at(-2)).toMatch(
      /^\.\.\. \d+ FAIL and 0 WARN findings left out of this summary: all are in \.udixio\/check\.log$/,
    );
    const log = await readFile(join(project.dir, '.udixio/check.log'), 'utf8');
    expect(
      log
        .split('\n')
        .filter((line) => line.startsWith('FAIL no-text-style-classes')).length,
    ).toBe(200);
  });
});

// Two sections that say the same thing: the copy check reads the repeated claim as a FAIL.
const REPEATED_PAGE =
  '<!doctype html><html><body style="margin:0"><main>' +
  '<section id="hero"><h1>Encaissez partout, suivez tout au même endroit</h1><p>Tout votre argent au même endroit, dans un seul tableau de bord.</p><a href="#x">Ouvrir un compte</a></section>' +
  '<section id="plans"><h2>Nos services</h2><p>Tout votre argent au même endroit, dans un seul tableau de bord.</p><a href="#x">Ouvrir un compte</a></section>' +
  '</main></body></html>';

describe('a failing copy stage, through the gate', () => {
  it(
    'shows its FAIL lines in the summary, and names the stage on the result line',
    async () => {
      const server = await startTestServer({ '/': REPEATED_PAGE });
      const folder = await makeProject();
      try {
        const io = recordIo();
        const result = await runGate(
          { projectDir: folder.dir, origin: server.origin, paths: ['/'] },
          { stages: [stageNamed('copy')], io },
        );
        expect(result).toEqual({
          passed: [],
          failed: 'copy',
          code: EXIT_FINDINGS,
        });
        expect(
          io.out.some((line) =>
            line.startsWith(
              'FAIL repeated-claim [hero] "Tout votre argent au même endroit',
            ),
          ),
        ).toBe(true);
        expect(io.out.at(-1)).toMatch(
          /^== check failed at stage 1\/1: copy \(exit 1\) ==; full output: \.udixio\/check\.log$/,
        );
      } finally {
        await server.close();
        await folder.remove();
      }
    },
    TIMEOUT_MS,
  );
});

// Five product views of text, each a card of four labels: the page pass of the probe reads them as alike.
const CARDS_PAGE =
  '<!doctype html><html><head><style>body { margin: 0; font: 16px sans-serif }</style></head><body>' +
  '<section><div class="card" style="width:260px;padding:8px;border:1px solid #888;border-radius:16px"><div>Net revenue today</div><div>Gross sales</div><div>Unique visitors</div><div>Refunds</div></div></section>'.repeat(
    5,
  ) +
  '</body></html>';

describe('a page-wide WARN of the probe, through the gate', () => {
  it(
    'is shown in the summary of the probe stage, and does not fail the gate',
    async () => {
      const server = await startTestServer({ '/': CARDS_PAGE });
      const folder = await makeProject();
      try {
        const io = recordIo();
        const result = await gate(
          { projectDir: folder.dir, origin: server.origin, paths: ['/'] },
          {
            stages: [
              {
                name: 'probe desktop light',
                command: 'probe',
                args: ['--width', '1440'],
                scope: 'page',
              },
            ],
            io,
          },
        );
        expect(result).toEqual({
          passed: ['probe desktop light'],
          failed: null,
          code: EXIT_OK,
        });
        expect(io.out).toContain(
          'WARN views-alike page: 5 of the 5 views are panels of text (the first: div.card, section 1), none holds a picture, a drawing or a chart',
        );
        expect(io.out.at(-1)).toMatch(
          /^== check passed: 1 stages ==; full output: \.udixio\/check\.log$/,
        );
      } finally {
        await server.close();
        await folder.remove();
      }
    },
    TIMEOUT_MS,
  );
});
