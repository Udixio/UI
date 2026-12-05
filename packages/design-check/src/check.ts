// The progressive gate of a project: udixio-design check [--url <origin>] [--project <dir>] [--path /]
// The stages run in order and the gate stops at the first that fails, naming it, so that the cheap checks come first:
// lint (the source, no browser), copy, theme (warnings only), probe in light at the desktop, phone, small laptop and
// laptop widths (the first screens), probe desktop dark with motion (and the reduced-motion pass), look (every width).
// The project's server is started once for all the stages. With several
// paths in .udixio/design.json, the stages run on each path, the checks of the project itself (theme) on the first only.
// Exit 0 only when all pass; 1 when a stage found a FAIL, with that stage's own output above; 3 when a stage could not
// run; 2 on usage.
import { parseFlags, type FlagSet } from './args';
import type { Command } from './dispatch';
import {
  EXIT_FINDINGS,
  EXIT_INFRASTRUCTURE,
  EXIT_OK,
  type ExitCode,
} from './exit-codes';
import { consoleIo, type CommandIo } from './io';
import { runCopy } from './copy';
import { runLintCommand } from './lint/lint-command';
import { runLook } from './look';
import {
  DEFAULT_WIDTH,
  LAPTOP_WIDTH,
  MOBILE_WIDTH,
  SMALL_LAPTOP_WIDTH,
} from './page-session';
import { runProbe } from './probe';
import { withServedProject } from './serve';
import {
  loadTarget,
  readTargetArgs,
  TARGET_FLAGS,
  TARGET_USAGE,
  type TargetArgs,
} from './target';
import { runTheme } from './theme-command';

export const USAGE = 'usage: udixio-design check ' + TARGET_USAGE;

const FLAGS: FlagSet = { ...TARGET_FLAGS };
// The path a project without a "paths" list is checked on.
const DEFAULT_PATHS: readonly string[] = ['/'];

/** What a stage runs on: the project, the origin it is served from, and the page's path. */
export interface StageContext {
  readonly projectDir: string;
  readonly origin: string;
  readonly path: string;
}

/**
 * A stage of the gate: a name, the command it runs and the arguments after the options that name its target. A stage
 * of the project (its theme, its source) runs once; a stage of the page runs on each path.
 */
export interface Stage {
  readonly name: string;
  readonly command: string;
  readonly args: readonly string[];
  readonly scope: 'project' | 'page';
}

/** Runs a command with its arguments, printing through io, and resolves its exit code. */
export type StageRunner = (
  command: string,
  argv: readonly string[],
  io: CommandIo,
) => Promise<ExitCode>;

/** The stages, in order. A new check plugs in with one entry here and one in RUNNERS. */
export const STAGES: readonly Stage[] = [
  { name: 'lint', command: 'lint', args: [], scope: 'project' },
  { name: 'copy', command: 'copy', args: [], scope: 'page' },
  { name: 'theme', command: 'theme', args: [], scope: 'project' },
  {
    name: 'probe desktop light',
    command: 'probe',
    args: ['--width', String(DEFAULT_WIDTH)],
    scope: 'page',
  },
  {
    name: 'probe mobile light',
    command: 'probe',
    args: ['--width', String(MOBILE_WIDTH)],
    scope: 'page',
  },
  // The first screens of the usual heights (USUAL_HEIGHTS in page-session.ts): a primary action that ends below them
  // is a finding of probe at these widths only.
  {
    name: 'probe small laptop light',
    command: 'probe',
    args: ['--width', String(SMALL_LAPTOP_WIDTH)],
    scope: 'page',
  },
  {
    name: 'probe laptop light',
    command: 'probe',
    args: ['--width', String(LAPTOP_WIDTH)],
    scope: 'page',
  },
  {
    name: 'probe desktop dark with reduced motion',
    command: 'probe',
    args: ['--width', String(DEFAULT_WIDTH), '--dark', '--motion'],
    scope: 'page',
  },
  { name: 'look (all widths)', command: 'look', args: [], scope: 'page' },
];

/** The command of each stage, by name. */
export const RUNNERS: Readonly<
  Record<string, (argv: readonly string[], io: CommandIo) => Promise<ExitCode>>
> = {
  copy: runCopy,
  lint: runLintCommand,
  look: runLook,
  probe: runProbe,
  theme: runTheme,
};

const runCommand: StageRunner = (command, argv, io) => {
  const run = Object.hasOwn(RUNNERS, command) ? RUNNERS[command] : undefined;
  if (run === undefined)
    throw new Error('no command ' + command + ' for a stage');
  return run(argv, io);
};

/** The arguments that point a stage's command at its target. */
export function stageArguments(
  stage: Stage,
  { projectDir, origin, path }: StageContext,
): string[] {
  return [
    '--project',
    projectDir,
    ...(stage.scope === 'page' ? ['--url', origin, '--path', path] : []),
    ...stage.args,
  ];
}

/** What a gate resolved: the stages that passed, the one that stopped it (null when none did), and the exit code. */
export interface GateResult {
  readonly passed: string[];
  readonly failed: string | null;
  readonly code: ExitCode;
}

export interface GateOptions {
  readonly stages?: readonly Stage[];
  readonly run?: StageRunner;
  readonly io?: CommandIo;
}

/**
 * Runs the stages on each path. A stage that exits with anything but 0 stops the gate: 1 is a finding, 3 a tool that
 * could not run, and the gate says which.
 */
export async function runGate(
  context: Omit<StageContext, 'path'> & { readonly paths: readonly string[] },
  { stages = STAGES, run = runCommand, io = consoleIo }: GateOptions = {},
): Promise<GateResult> {
  const passed: string[] = [];
  const several = context.paths.length > 1;
  for (const [pathIndex, path] of context.paths.entries()) {
    const selected = stages.filter(
      (stage) => pathIndex === 0 || stage.scope === 'page',
    );
    for (const [index, stage] of selected.entries()) {
      const name =
        stage.name + (several && stage.scope === 'page' ? ' ' + path : '');
      const position = index + 1 + '/' + selected.length;
      io.stdout('== stage ' + position + ': ' + name + ' ==');
      const code = await run(
        stage.command,
        stageArguments(stage, { ...context, path }),
        io,
      );
      if (code !== EXIT_OK) {
        io.stdout(
          '== check failed at stage ' +
            position +
            ': ' +
            name +
            ' (exit ' +
            code +
            ') ==',
        );
        return {
          passed,
          failed: name,
          code:
            code === EXIT_INFRASTRUCTURE ? EXIT_INFRASTRUCTURE : EXIT_FINDINGS,
        };
      }
      passed.push(name);
    }
  }
  io.stdout('== check passed: ' + passed.length + ' stages ==');
  return { passed, failed: null, code: EXIT_OK };
}

/** The paths to check: --path, else the project's, else "/". */
export function pathsOf(
  target: TargetArgs,
  configured: readonly string[] | undefined,
  pathGiven: boolean,
): readonly string[] {
  if (pathGiven) return [target.path];
  return configured ?? DEFAULT_PATHS;
}

/** Runs the gate the command line asks for and resolves the exit code. */
export async function runCheck(
  argv: readonly string[],
  io: CommandIo = consoleIo,
): Promise<ExitCode> {
  const args = parseFlags(argv, FLAGS, USAGE);
  const target = await loadTarget(readTargetArgs(args));
  const paths = pathsOf(
    target,
    target.config.paths,
    args.string('--path') !== null,
  );
  const { code } = await withServedProject(
    { ...target, path: paths[0] },
    (served) =>
      runGate(
        { projectDir: target.projectDir, origin: served.origin, paths },
        { io },
      ),
  );
  return code;
}

export const checkCommand: Command = {
  summary:
    'the progressive gate: copy, theme, probe at three widths, look; stops at the first failure',
  run: (args) => runCheck(args),
};
