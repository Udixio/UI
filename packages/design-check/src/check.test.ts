// The gate's order and stopping, with the commands of the stages replaced by a recorder (they are tested on their own).
// Ported from the lab's check.test.mjs.
import { describe, expect, it } from 'vitest';
import {
  RUNNERS,
  STAGES,
  pathsOf,
  runGate,
  stageArguments,
  type Stage,
  type StageRunner,
} from './check';
import {
  EXIT_FINDINGS,
  EXIT_INFRASTRUCTURE,
  EXIT_OK,
  type ExitCode,
} from './exit-codes';
import { defaultProbeWidths } from './probe';
import { recordIo } from './test-support/command-io';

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
  it('are, in order: lint, copy, theme, probe every width light, probe desktop dark with reduced motion, look (all widths)', () => {
    expect(STAGES.map((stage) => stage.name)).toEqual([
      'lint',
      'copy',
      'theme',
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
    const result = await runGate(CONTEXT, { run, io });
    expect(calls.map(([command]) => command)).toEqual([
      'lint',
      'copy',
      'theme',
      'probe',
      'probe',
      'look',
    ]);
    expect(calls[3]).toEqual([
      'probe',
      '--project',
      '/proj',
      '--url',
      'http://localhost:5173',
      '--path',
      '/',
    ]);
    expect(calls[4].slice(-4)).toEqual([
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
      '== check passed: 6 stages; widths read: light 390, 1024, 1280, 1440; dark 1440; look 390, 768, 1024, 1280, 1440 ==',
    );
  });

  it('stops at the first failing stage, names it and exits 1', async () => {
    const { run, calls } = recorder({ 4: EXIT_FINDINGS });
    const io = recordIo();
    const result = await runGate(CONTEXT, { run, io });
    expect(calls).toHaveLength(4);
    expect(result).toEqual({
      passed: ['lint', 'copy', 'theme'],
      failed: 'probe every width light',
      code: EXIT_FINDINGS,
    });
    expect(io.out.at(-1)).toBe(
      '== check failed at stage 4/6: probe every width light (exit 1); widths read: light 390, 1024, 1280, 1440 ==',
    );
  });

  it('stops on a stage that could not run, and exits 3 so that the page is not blamed', async () => {
    const { run } = recorder({ 1: EXIT_INFRASTRUCTURE });
    const io = recordIo();
    const result = await runGate(CONTEXT, { run, io });
    expect(result.failed).toBe('lint');
    expect(result.code).toBe(EXIT_INFRASTRUCTURE);
    expect(io.out.at(-1)).toMatch(/\(exit 3\) ==$/);
  });

  it('names the widths of the stages that ran before a stage that could not run, and not its own', async () => {
    const stages = [
      pageStage('light', 'light', [390]),
      pageStage('dark', 'dark', [1440]),
      pageStage('look', 'look', [1280]),
    ];
    const { run } = recorder({ 2: EXIT_INFRASTRUCTURE });
    const io = recordIo();
    await runGate(CONTEXT, { run, io, stages });
    expect(io.out.at(-1)).toBe(
      '== check failed at stage 2/3: dark (exit 3); widths read: light 390 ==',
    );
  });

  it('lists the widths of each label once, sorted, over the stages and the paths', async () => {
    const stages = [
      pageStage('light one', 'light', [1024, 390]),
      pageStage('dark', 'dark', [1440]),
      pageStage('light two', 'light', [640, 390]),
    ];
    const io = recordIo();
    await runGate(CONTEXT, { run: recorder().run, io, stages });
    expect(io.out.at(-1)).toBe(
      '== check passed: 3 stages; widths read: light 390, 640, 1024; dark 1440 ==',
    );
    const several = recordIo();
    await runGate(
      { ...CONTEXT, paths: ['/', '/pricing'] },
      { run: recorder().run, io: several, stages },
    );
    expect(several.out.at(-1)).toBe(
      '== check passed: 6 stages; widths read: light 390, 640, 1024; dark 1440 ==',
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
    await runGate(CONTEXT, { run, io: recordIo(), stages: [lint, ...STAGES] });
    expect(calls[0]).toEqual(['lint', '--project', '/proj']);
    expect(calls).toHaveLength(STAGES.length + 1);
  });

  it('runs the stages of the page on each path, and those of the project once', async () => {
    const { run, calls } = recorder();
    const io = recordIo();
    await runGate({ ...CONTEXT, paths: ['/', '/pricing'] }, { run, io });
    const themes = calls.filter(([command]) => command === 'theme');
    expect(themes).toHaveLength(1);
    const paths = calls
      .filter(([command]) => command === 'look')
      .map((argv) => argv[argv.indexOf('--path') + 1]);
    expect(paths).toEqual(['/', '/pricing']);
    expect(io.out).toContain('== stage 2/6: copy / ==');
    expect(io.out).toContain('== stage 1/4: copy /pricing ==');
  });

  it('refuses a stage whose command does not exist', async () => {
    await expect(
      runGate(CONTEXT, {
        io: recordIo(),
        stages: [{ name: 'x', command: 'nope', args: [], scope: 'project' }],
      }),
    ).rejects.toThrow(/no command nope/);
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
