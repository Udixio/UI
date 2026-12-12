import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { add } from './commands/add';
import { diff } from './commands/diff';
import { status } from './commands/status';
import { update } from './commands/update';
import type { CommandContext, ExitCode } from './context';
import { loadFormatter } from './format';
import { ADAPTER_PACKAGES, type Framework } from './manifest';

export const HELP = `Usage: udixio <command> [options]

Copy Udixio components into your app, edit them freely, and keep them up to date.

Commands:
  add <name...>       Copy components into the app (default: src/components/udixio)
  status              Show, for each copy, whether you edited it and whether the package changed it
  diff [name...]      Show your changes and the package's changes since the copy, apart
  update [name...]    Merge the installed package's changes into your copies (three-way merge)

Options:
  --framework <name>  react, svelte or angular, when several adapters are installed
  --dir <path>        Where \`add\` writes the copies
  --force             Let \`add\` replace an existing copy
  --check             Make \`status\` exit with 1 when a copy has an update or a conflict (for CI)
  --cwd <path>        The app's root (default: the current directory)
  -h, --help          Show this help

Update the adapter package first (npm install @udixio/ui-react@latest), then run \`udixio update\`.`;

function parseFramework(value: string | undefined): Framework | undefined {
  if (value === undefined) return undefined;
  if (value in ADAPTER_PACKAGES) return value as Framework;
  throw new Error(
    `Unknown framework "${value}": use react, svelte or angular.`,
  );
}

/** Runs the CLI with its arguments and returns its exit code. */
export async function run(
  argv: string[],
  io: { log(line: string): void; error(line: string): void; cwd: string } = {
    log: (line) => console.log(line),
    error: (line) => console.error(line),
    cwd: process.cwd(),
  },
): Promise<ExitCode> {
  try {
    const { values, positionals } = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        framework: { type: 'string' },
        dir: { type: 'string' },
        force: { type: 'boolean' },
        check: { type: 'boolean' },
        cwd: { type: 'string' },
        help: { type: 'boolean', short: 'h' },
      },
    });
    const [command, ...names] = positionals;
    if (values.help || !command) {
      io.log(HELP);
      return values.help ? 0 : 1;
    }

    const root = resolve(io.cwd, values.cwd ?? '.');
    const context: CommandContext = {
      root,
      formatter: await loadFormatter(root),
      log: io.log,
    };

    switch (command) {
      case 'add':
        return await add(context, {
          names,
          framework: parseFramework(values.framework),
          dir: values.dir,
          force: values.force,
        });
      case 'status':
        return await status(context, { check: values.check });
      case 'diff':
        return await diff(context, { names });
      case 'update':
        return await update(context, { names });
      default:
        io.error(`Unknown command "${command}".\n\n${HELP}`);
        return 1;
    }
  } catch (error) {
    io.error(error instanceof Error ? error.message : String(error));
    return 1;
  }
}
