// The progressive gate of a project: udixio-design check [--url <origin>] [--project <dir>] [--path /]
// The stages run in order and the gate stops at the first that fails, naming it, so that the cheap checks come first:
// lint (the source, no browser), copy, theme (warnings only), probe in light at every width a probe reads by default
// (the usual widths of the first screens and the breakpoints of the source), probe desktop dark with motion (and its
// reduced-motion pass), look (every width of its captures). The last line names the widths the stages read.
// The project's server is started once for all the stages. With several paths in .udixio/design.json, the stages run
// on each path, the checks of the project itself (theme) on the first only.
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
import { lookWidths, runLook } from './look';
import { DEFAULT_WIDTH } from './page-session';
import { defaultProbeWidths, runProbe } from './probe';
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
 * The widths a stage reads, for the last line of the gate: a label (light, dark, look) that names the stage's reading
 * and the widths of the project it reads.
 */
export interface StageWidths {
  readonly label: string;
  readonly of: (projectDir: string) => Promise<readonly number[]>;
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
  /** The widths the stage reads, when it reads a page at widths. */
  readonly widths?: StageWidths;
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
  // Light, at every width the probe reads by default: the same list probe reads when it is given no --width.
  {
    name: 'probe every width light',
    command: 'probe',
    args: [],
    scope: 'page',
    widths: { label: 'light', of: defaultProbeWidths },
  },
  {
    name: 'probe desktop dark with reduced motion',
    command: 'probe',
    args: ['--width', String(DEFAULT_WIDTH), '--dark', '--motion'],
    scope: 'page',
    widths: { label: 'dark', of: async () => [DEFAULT_WIDTH] },
  },
  {
    name: 'look (all widths)',
    command: 'look',
    args: [],
    scope: 'page',
    widths: { label: 'look', of: async () => lookWidths() },
  },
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

// Adds the widths a stage read to the widths of its label: a stage that could not run read none.
async function recordWidths(
  read: Map<string, Set<number>>,
  stage: Stage,
  projectDir: string,
): Promise<void> {
  if (stage.widths === undefined) return;
  const widths = read.get(stage.widths.label) ?? new Set<number>();
  for (const width of await stage.widths.of(projectDir)) widths.add(width);
  read.set(stage.widths.label, widths);
}

// The end of the gate's last line: the widths read, by label, in the order the labels first appear.
function widthsTail(read: ReadonlyMap<string, ReadonlySet<number>>): string {
  const parts = [...read].map(
    ([label, widths]) =>
      label + ' ' + [...widths].sort((a, b) => a - b).join(', '),
  );
  return parts.length === 0 ? '' : '; widths read: ' + parts.join('; ');
}

/**
 * Runs the stages on each path. A stage that exits with anything but 0 stops the gate: 1 is a finding, 3 a tool that
 * could not run, and the gate says which. The last line names the widths the stages that ran read.
 */
export async function runGate(
  context: Omit<StageContext, 'path'> & { readonly paths: readonly string[] },
  { stages = STAGES, run = runCommand, io = consoleIo }: GateOptions = {},
): Promise<GateResult> {
  const passed: string[] = [];
  const read = new Map<string, Set<number>>();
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
      if (code !== EXIT_INFRASTRUCTURE)
        await recordWidths(read, stage, context.projectDir);
      if (code !== EXIT_OK) {
        io.stdout(
          '== check failed at stage ' +
            position +
            ': ' +
            name +
            ' (exit ' +
            code +
            ')' +
            widthsTail(read) +
            ' ==',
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
  io.stdout(
    '== check passed: ' + passed.length + ' stages' + widthsTail(read) + ' ==',
  );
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
    'the progressive gate: copy, theme, probe at every width, probe dark with motion, look; stops at the first failure',
  run: (args) => runCheck(args),
};
