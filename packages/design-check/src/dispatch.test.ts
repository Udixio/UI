import { describe, expect, it } from 'vitest';
import { EXIT_INFRASTRUCTURE, EXIT_OK, EXIT_USAGE } from './exit-codes';
import { UsageError } from './args';
import {
  COMMANDS,
  dispatch,
  type Command,
  type CommandRegistry,
} from './dispatch';

function recorder() {
  const out: string[] = [];
  const err: string[] = [];
  return {
    out,
    err,
    options: {
      stdout: (line: string) => out.push(line),
      stderr: (line: string) => err.push(line),
    },
  };
}

function command(summary: string, run: Command['run']): Command {
  return { summary, run };
}

describe('dispatch', () => {
  it('prints the usage on stderr and exits 2 with no command', async () => {
    const io = recorder();
    const code = await dispatch([], { ...io.options, commands: {} });
    expect(code).toBe(EXIT_USAGE);
    expect(io.err).toEqual(['usage: udixio-design <command> [options]']);
    expect(io.out).toEqual([]);
  });

  it.each(['-h', '--help', 'help'])(
    'prints the usage on stdout and exits 0 for %s',
    async (flag) => {
      const io = recorder();
      const code = await dispatch([flag], { ...io.options, commands: {} });
      expect(code).toBe(EXIT_OK);
      expect(io.out).toEqual(['usage: udixio-design <command> [options]']);
      expect(io.err).toEqual([]);
    },
  );

  it('exits 2 and names an unknown command', async () => {
    const io = recorder();
    const code = await dispatch(['nope'], { ...io.options, commands: {} });
    expect(code).toBe(EXIT_USAGE);
    expect(io.err[0]).toBe('unknown command: nope');
    expect(io.out).toEqual([]);
  });

  it('does not take an inherited property of the registry for a command', async () => {
    const io = recorder();
    const code = await dispatch(['toString'], { ...io.options, commands: {} });
    expect(code).toBe(EXIT_USAGE);
    expect(io.err[0]).toBe('unknown command: toString');
  });

  it('runs the named command with the arguments after its name and returns its exit code', async () => {
    const io = recorder();
    const seen: string[][] = [];
    const commands: CommandRegistry = {
      check: command('the gate', async (args) => {
        seen.push([...args]);
        return 1;
      }),
    };
    const code = await dispatch(['check', '--path', '/', '--dark'], {
      ...io.options,
      commands,
    });
    expect(seen).toEqual([['--path', '/', '--dark']]);
    expect(code).toBe(1);
  });

  it('exits 3 and prints the error when a command throws', async () => {
    const io = recorder();
    const commands: CommandRegistry = {
      probe: command('the probe', async () => {
        throw new Error('no dev server answered');
      }),
    };
    const code = await dispatch(['probe'], { ...io.options, commands });
    expect(code).toBe(EXIT_INFRASTRUCTURE);
    expect(io.err).toEqual([
      'udixio-design probe could not run: no dev server answered',
    ]);
  });

  it('lists the registered commands with their summaries in the usage', async () => {
    const io = recorder();
    const commands: CommandRegistry = {
      check: command('the progressive gate', async () => EXIT_OK),
      lint: command('the source rules', async () => EXIT_OK),
    };
    await dispatch(['--help'], { ...io.options, commands });
    expect(io.out).toEqual([
      'usage: udixio-design <command> [options]',
      '',
      'commands:',
      '  check  the progressive gate',
      '  lint   the source rules',
    ]);
  });

  it('exits 2 and prints the message when a command throws a UsageError', async () => {
    const io = recorder();
    const commands: CommandRegistry = {
      shot: command('a shot', async () => {
        throw new UsageError('unknown option --wat\nusage: shot');
      }),
    };
    const code = await dispatch(['shot', '--wat'], { ...io.options, commands });
    expect(code).toBe(EXIT_USAGE);
    expect(io.err).toEqual(['unknown option --wat\nusage: shot']);
  });
});

describe('COMMANDS', () => {
  it('registers every command of the package, each with a summary', () => {
    expect(Object.keys(COMMANDS).sort()).toEqual([
      'beside',
      'check',
      'content',
      'copy',
      'docs',
      'doctor',
      'install-browser',
      'lint',
      'look',
      'probe',
      'ref',
      'shot',
      'site-map',
      'theme',
    ]);
    for (const { summary } of Object.values(COMMANDS))
      expect(summary).not.toBe('');
  });
});

describe('--help of each command', () => {
  it('prints the usage of the command on stdout and exits 0', async () => {
    for (const name of Object.keys(COMMANDS)) {
      const out: string[] = [];
      const err: string[] = [];
      const code = await dispatch([name, '--help'], {
        stdout: (line) => out.push(line),
        stderr: (line) => err.push(line),
      });
      expect(code, name).toBe(EXIT_OK);
      expect(out.join('\n'), name).toMatch(
        new RegExp('^usage: udixio-design ' + name + '\\b', 'm'),
      );
      expect(err, name).toEqual([]);
    }
  });
});
