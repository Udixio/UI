import { describe, expect, it } from 'vitest';
import {
  BOOLEAN,
  HelpRequest,
  STRING,
  UsageError,
  integer,
  parseFlags,
} from './args';

const USAGE = 'usage: x';
const FLAGS = {
  '--dark': BOOLEAN,
  '--out': STRING,
  '--scale': integer(1, 3),
  '--width': integer(200),
};

describe('parseFlags', () => {
  it('reads booleans, strings and whole numbers, and keeps what is not a flag', () => {
    const args = parseFlags(
      ['/docs', '--dark', '--out', 'a.png', '--scale', '2', '--width', '390'],
      FLAGS,
      USAGE,
      1,
    );
    expect(args.has('--dark')).toBe(true);
    expect(args.string('--out')).toBe('a.png');
    expect(args.integer('--scale')).toBe(2);
    expect(args.integer('--width')).toBe(390);
    expect(args.positionals).toEqual(['/docs']);
  });

  it('answers false and null for a flag that was not given', () => {
    const args = parseFlags([], FLAGS, USAGE);
    expect(args.has('--dark')).toBe(false);
    expect(args.string('--out')).toBeNull();
    expect(args.integer('--scale')).toBeNull();
  });

  it('refuses an unknown option, naming it and the usage', () => {
    expect(() => parseFlags(['--nope'], FLAGS, USAGE)).toThrow(
      new UsageError('unknown option --nope\n' + USAGE),
    );
  });

  it('does not take an inherited property of an object for a flag', () => {
    expect(() => parseFlags(['--constructor'], FLAGS, USAGE)).toThrow(
      /unknown option --constructor/,
    );
  });

  it('refuses a flag without its value', () => {
    expect(() => parseFlags(['--out'], FLAGS, USAGE)).toThrow(
      /--out needs a value/,
    );
  });

  it('refuses a number that is not whole or is out of range', () => {
    for (const value of ['0', '4', '1.5', 'x'])
      expect(() => parseFlags(['--scale', value], FLAGS, USAGE)).toThrow(
        /--scale needs a whole number from 1 to 3/,
      );
    expect(() => parseFlags(['--width', '100'], FLAGS, USAGE)).toThrow(
      /--width needs a whole number of at least 200/,
    );
  });

  it('refuses more arguments than the command takes', () => {
    expect(() => parseFlags(['a'], FLAGS, USAGE)).toThrow(
      /unexpected argument a/,
    );
    expect(() => parseFlags(['a', 'b'], FLAGS, USAGE, 1)).toThrow(
      /unexpected argument b/,
    );
  });
});

describe('parseFlags: --help', () => {
  it('asks for the usage with --help or -h, wherever it is: a HelpRequest, not a mistake', () => {
    for (const argv of [['--help'], ['-h'], ['--width', '300', '--help']]) {
      let caught: unknown = null;
      try {
        parseFlags(argv, FLAGS, USAGE);
      } catch (error) {
        caught = error;
      }
      expect(caught).toBeInstanceOf(HelpRequest);
      expect((caught as Error).message).toBe(USAGE);
    }
  });
});
