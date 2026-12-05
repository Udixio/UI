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
import { USUAL_HEIGHTS } from './page-session';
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

describe('the stages', () => {
  it('are, in order: lint, copy, theme, probe desktop light, probe mobile light, probe small laptop light, probe laptop light, probe dark with motion, look', () => {
    expect(STAGES.map((stage) => stage.name)).toEqual([
      'lint',
      'copy',
      'theme',
      'probe desktop light',
      'probe mobile light',
      'probe small laptop light',
      'probe laptop light',
      'probe desktop dark with reduced motion',
      'look (all widths)',
    ]);
  });

  it('probe in light every width that has a usual height, so that a first-screen finding shows in check as in probe', () => {
    const probedInLight = STAGES.filter(
      (stage) => stage.command === 'probe' && !stage.args.includes('--dark'),
    ).map((stage) => Number(stage.args[stage.args.indexOf('--width') + 1]));
    expect(probedInLight).toEqual(
      expect.arrayContaining([1024, 1280, 1440, 390]),
    );
    expect(probedInLight).toEqual(
      expect.arrayContaining(Object.keys(USUAL_HEIGHTS).map(Number)),
    );
  });

  it('point their command at the project, and the page stages at the served origin and path', () => {
    const context = {
      projectDir: '/proj',
      origin: 'http://localhost:1',
      path: '/a',
    };
    const [lint, copy, theme, , , , , dark] = STAGES;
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
    expect(stageArguments(dark, context).slice(-4)).toEqual([
      '--width',
      '1440',
      '--dark',
      '--motion',
    ]);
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
  it('runs the stages in order and resolves them all passed', async () => {
    const { run, calls } = recorder();
    const io = recordIo();
    const result = await runGate(CONTEXT, { run, io });
    expect(calls.map(([command]) => command)).toEqual([
      'lint',
      'copy',
      'theme',
      'probe',
      'probe',
      'probe',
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
      '--width',
      '1440',
    ]);
    expect(calls[7].slice(-4)).toEqual([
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
    expect(io.out.at(-1)).toBe('== check passed: 9 stages ==');
  });

  it('stops at the first failing stage, names it and exits 1', async () => {
    const { run, calls } = recorder({ 4: EXIT_FINDINGS });
    const io = recordIo();
    const result = await runGate(CONTEXT, { run, io });
    expect(calls).toHaveLength(4);
    expect(result).toEqual({
      passed: ['lint', 'copy', 'theme'],
      failed: 'probe desktop light',
      code: EXIT_FINDINGS,
    });
    expect(io.out.at(-1)).toBe(
      '== check failed at stage 4/9: probe desktop light (exit 1) ==',
    );
  });

  it('stops on a stage that could not run, and exits 3 so that the page is not blamed', async () => {
    const { run } = recorder({ 1: EXIT_INFRASTRUCTURE });
    const io = recordIo();
    const result = await runGate(CONTEXT, { run, io });
    expect(result.failed).toBe('lint');
    expect(result.code).toBe(EXIT_INFRASTRUCTURE);
    expect(io.out.at(-1)).toMatch(/\(exit 3\)/);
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
    expect(io.out).toContain('== stage 2/9: copy / ==');
    expect(io.out).toContain('== stage 1/7: copy /pricing ==');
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
