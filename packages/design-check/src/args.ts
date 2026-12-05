/** A mistake in the command line: printed with its usage by the dispatcher, which exits 2. */
export class UsageError extends Error {}

/** Asked for the usage with --help or -h: not a mistake. The dispatcher prints the usage and exits 0. */
export class HelpRequest extends Error {}

/** What a flag takes: nothing, a string, or a whole number in a range. */
export type FlagSpec =
  | { readonly kind: 'boolean' }
  | { readonly kind: 'string' }
  | {
      readonly kind: 'integer';
      readonly min: number;
      readonly max?: number;
    };

/** The flags of a command by name, with the leading dashes. */
export type FlagSet = Readonly<Record<string, FlagSpec>>;

export const BOOLEAN: FlagSpec = { kind: 'boolean' };
export const STRING: FlagSpec = { kind: 'string' };
export const integer = (min: number, max?: number): FlagSpec => ({
  kind: 'integer',
  min,
  max,
});

/** The flags read from a command line, and the arguments that are not flags. */
export interface ParsedArgs {
  /** Whether a boolean flag was given. */
  has(flag: string): boolean;
  /** The value of a string flag, null when it was not given. */
  string(flag: string): string | null;
  /** The value of a whole-number flag, null when it was not given. */
  integer(flag: string): number | null;
  readonly positionals: readonly string[];
}

const describeInteger = (flag: string, spec: FlagSpec & { kind: 'integer' }) =>
  flag +
  ' needs a whole number' +
  (spec.max === undefined
    ? ' of at least ' + spec.min
    : ' from ' + spec.min + ' to ' + spec.max);

/**
 * Reads argv against the flags a command knows. Throws a UsageError carrying usage on a flag it does not know, a flag
 * without its value, a value out of range, or more arguments than maxPositionals; a HelpRequest carrying usage on
 * --help or -h.
 */
export function parseFlags(
  argv: readonly string[],
  flags: FlagSet,
  usage: string,
  maxPositionals = 0,
): ParsedArgs {
  const values = new Map<string, string | number | boolean>();
  const positionals: string[] = [];
  const rest = [...argv];
  const take = (flag: string): string => {
    const next = rest.shift();
    if (next === undefined)
      throw new UsageError(flag + ' needs a value\n' + usage);
    return next;
  };
  while (rest.length > 0) {
    const arg = rest.shift() as string;
    if (arg === '--help' || arg === '-h') throw new HelpRequest(usage);
    if (!arg.startsWith('--')) {
      positionals.push(arg);
      if (positionals.length > maxPositionals)
        throw new UsageError('unexpected argument ' + arg + '\n' + usage);
      continue;
    }
    const spec = Object.hasOwn(flags, arg) ? flags[arg] : undefined;
    if (spec === undefined)
      throw new UsageError('unknown option ' + arg + '\n' + usage);
    if (spec.kind === 'boolean') values.set(arg, true);
    else if (spec.kind === 'string') values.set(arg, take(arg));
    else {
      const number = Number(take(arg));
      if (
        !Number.isInteger(number) ||
        number < spec.min ||
        number > (spec.max ?? Infinity)
      )
        throw new UsageError(describeInteger(arg, spec) + '\n' + usage);
      values.set(arg, number);
    }
  }
  return {
    has: (flag) => values.get(flag) === true,
    string: (flag) => {
      const value = values.get(flag);
      return typeof value === 'string' ? value : null;
    },
    integer: (flag) => {
      const value = values.get(flag);
      return typeof value === 'number' ? value : null;
    },
    positionals,
  };
}
