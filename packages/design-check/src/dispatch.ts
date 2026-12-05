import { lintCommand } from './lint/lint-command';
import {
  EXIT_INFRASTRUCTURE,
  EXIT_OK,
  EXIT_USAGE,
  type ExitCode,
} from './exit-codes';

/** A command of the CLI: a one-line summary for the usage text, and its run, which resolves the exit code. */
export interface Command {
  readonly summary: string;
  run(args: readonly string[]): Promise<ExitCode>;
}

/** The commands by name. */
export type CommandRegistry = Readonly<Record<string, Command>>;

/** The commands of the CLI. Each command is registered here by the batch that builds it. */
export const COMMANDS: CommandRegistry = { lint: lintCommand };

export interface DispatchOptions {
  readonly commands?: CommandRegistry;
  readonly stdout?: (line: string) => void;
  readonly stderr?: (line: string) => void;
}

const HELP_NAMES: ReadonlySet<string> = new Set(['-h', '--help', 'help']);

/** The usage text, line by line: the synopsis, then one line per registered command, names aligned. */
export function usageLines(commands: CommandRegistry): string[] {
  const lines = ['usage: udixio-design <command> [options]'];
  const entries = Object.entries(commands);
  if (entries.length > 0) {
    const width = Math.max(...entries.map(([name]) => name.length));
    lines.push('', 'commands:');
    for (const [name, command] of entries)
      lines.push(`  ${name.padEnd(width)}  ${command.summary}`);
  }
  return lines;
}

/**
 * Runs the command named by the first argument with the others. Help exits 0; no command or an unknown one is a usage
 * error (2). A command that throws could not run (3): the error is printed, and no page is blamed for it.
 */
export async function dispatch(
  argv: readonly string[],
  {
    commands = COMMANDS,
    stdout = (line) => console.log(line),
    stderr = (line) => console.error(line),
  }: DispatchOptions = {},
): Promise<ExitCode> {
  const [name, ...args] = argv;
  if (name !== undefined && HELP_NAMES.has(name)) {
    for (const line of usageLines(commands)) stdout(line);
    return EXIT_OK;
  }
  if (name === undefined) {
    for (const line of usageLines(commands)) stderr(line);
    return EXIT_USAGE;
  }
  const command = Object.hasOwn(commands, name) ? commands[name] : undefined;
  if (command === undefined) {
    stderr(`unknown command: ${name}`);
    for (const line of usageLines(commands)) stderr(line);
    return EXIT_USAGE;
  }
  try {
    return await command.run(args);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    stderr(`udixio-design ${name} could not run: ${reason}`);
    return EXIT_INFRASTRUCTURE;
  }
}
