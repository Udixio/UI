import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { FIRST_SCREEN_VIEW_KIND, VIEWS_ALIKE_KIND } from './finding';
import { isMissingFile } from './missing-file';

/** Where a project records how its pages are served: relative to the project directory. */
export const DESIGN_CONFIG_PATH = '.udixio/design.json';

/** The placeholder of a serve command that stands for the port the server must listen on. */
export const PORT_PLACEHOLDER = '{port}';

/** The placeholder a printed accept entry carries as its reason: the project writes its own, and it is refused as it is. */
export const REASON_PLACEHOLDER = '<reason>';

/** The placeholder a printed accept entry carries as its agreed words: only the user gives them, and the reader refuses it. */
export const AGREED_PLACEHOLDER = '<what the user said, and when>';

/**
 * The kinds only the user accepts: a WARN of one of them is a judgement on what the visitor sees of the whole page, which
 * the agent must not accept itself. An accept entry of one of them must carry "agreed" (see AcceptEntry).
 */
export const USER_AGREED_KINDS: readonly string[] = [
  VIEWS_ALIKE_KIND,
  FIRST_SCREEN_VIEW_KIND,
];

/**
 * A finding the project accepts: a WARN of this kind, in a place that holds where (every place when there is none),
 * is printed as an INFO "accepted" line with the reason. A FAIL is never accepted.
 */
export interface AcceptEntry {
  readonly kind: string;
  readonly where?: string;
  readonly reason: string;
  /** What the user said, and when (a non-empty string): only the user gives it. A kind in USER_AGREED_KINDS must carry it. */
  readonly agreed?: string;
}

/**
 * What .udixio/design.json holds, every field optional.
 *   url      an origin a server already answers on: nothing is started.
 *   command  the command that starts the server, with {port} where the port goes.
 *   port     the port the server listens on: with command, the one given to it; without, a server already running there.
 *   paths    the pages that check reads, "/" by default.
 *   docsUrl  the base of the documentation mirror that docs reads.
 *   accept   the WARN findings the project accepts, each with its reason (see AcceptEntry).
 */
export interface DesignConfig {
  readonly url?: string;
  readonly command?: string;
  readonly port?: number;
  readonly paths?: readonly string[];
  readonly docsUrl?: string;
  readonly accept?: readonly AcceptEntry[];
}

const ACCEPT_FIELDS: readonly string[] = ['kind', 'where', 'reason', 'agreed'];

const STRING_FIELDS = ['url', 'command', 'docsUrl'] as const;
// The fields that are URLs: each must be an http or https one.
const URL_FIELDS: readonly (typeof STRING_FIELDS)[number][] = [
  'url',
  'docsUrl',
];

/** Whether a value is an http or https URL: the form of every URL the tools read, from the command line or a file. */
export function isHttpUrl(value: string): boolean {
  return /^https?:\/\//.test(value);
}

/** Reads a field the file must hold as a string, or nothing. */
function stringField(
  data: Readonly<Record<string, unknown>>,
  name: string,
): string | undefined {
  const value = data[name];
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || value === '')
    throw new Error(
      DESIGN_CONFIG_PATH + ': "' + name + '" must be a non-empty string',
    );
  if (
    URL_FIELDS.includes(name as (typeof URL_FIELDS)[number]) &&
    !isHttpUrl(value)
  )
    throw new Error(
      DESIGN_CONFIG_PATH + ': "' + name + '" must be an http or https URL',
    );
  return value;
}

/**
 * Checks the accept list: a list of objects that hold a kind, a reason and, optionally, a place and the user's agreement
 * ("agreed"). An entry without a reason is refused, and so is a field it does not know: a misspelt "where" would silently
 * widen the entry. A kind only the user accepts must carry its agreement (see USER_AGREED_KINDS).
 */
function acceptEntries(value: unknown): AcceptEntry[] {
  if (!Array.isArray(value))
    throw new Error(
      DESIGN_CONFIG_PATH +
        ': "accept" must be a list of { "kind", "where", "reason", "agreed" } entries',
    );
  return value.map((entry: unknown, index: number): AcceptEntry => {
    const name = DESIGN_CONFIG_PATH + ': accept[' + index + ']';
    if (typeof entry !== 'object' || entry === null || Array.isArray(entry))
      throw new Error(name + ' must be an object');
    const record = entry as Readonly<Record<string, unknown>>;
    const unknown = Object.keys(record).find(
      (field) => !ACCEPT_FIELDS.includes(field),
    );
    if (unknown !== undefined)
      throw new Error(name + ' has an unknown field "' + unknown + '"');
    if (typeof record.kind !== 'string' || record.kind === '')
      throw new Error(name + ' needs a "kind"');
    if (typeof record.reason !== 'string' || record.reason.trim() === '')
      throw new Error(
        name + ' needs a "reason": say why the finding is accepted',
      );
    if (record.reason.trim() === REASON_PLACEHOLDER)
      throw new Error(
        name + ' needs a "reason": write it in place of ' + REASON_PLACEHOLDER,
      );
    if (
      record.where !== undefined &&
      (typeof record.where !== 'string' || record.where === '')
    )
      throw new Error(name + ' "where" must be a non-empty string');
    const { agreed } = record;
    if (
      agreed !== undefined &&
      (typeof agreed !== 'string' || agreed.trim() === '')
    )
      throw new Error(name + ' "agreed" must be a non-empty string');
    if (typeof agreed === 'string' && agreed.trim() === AGREED_PLACEHOLDER)
      throw new Error(
        name +
          ' needs an "agreed": write what the user said, and when, in place of ' +
          AGREED_PLACEHOLDER,
      );
    if (typeof agreed === 'string' && agreed.trim() === record.reason.trim())
      throw new Error(
        name +
          ' "agreed" repeats the reason: write what the user said, and when',
      );
    if (agreed === undefined && USER_AGREED_KINDS.includes(record.kind))
      throw new Error(
        name +
          ' accepts "' +
          record.kind +
          '", which only the user accepts: show them the page and write what they said in "agreed"',
      );
    return {
      kind: record.kind,
      reason: record.reason,
      ...(record.where === undefined ? {} : { where: record.where }),
      ...(typeof agreed === 'string' ? { agreed } : {}),
    };
  });
}

/** Checks the parsed file and keeps the fields it knows. "serve" is read as "command". */
export function parseDesignConfig(data: unknown): DesignConfig {
  if (typeof data !== 'object' || data === null || Array.isArray(data))
    throw new Error(DESIGN_CONFIG_PATH + ' must hold a JSON object');
  const record = data as Readonly<Record<string, unknown>>;
  const config: { -readonly [K in keyof DesignConfig]: DesignConfig[K] } = {};
  for (const name of STRING_FIELDS) {
    const value = stringField(record, name);
    if (value !== undefined) config[name] = value;
  }
  const serve = stringField(record, 'serve');
  if (serve !== undefined && config.command === undefined)
    config.command = serve;
  if (record.port !== undefined) {
    if (!Number.isInteger(record.port) || (record.port as number) < 1)
      throw new Error(DESIGN_CONFIG_PATH + ': "port" must be a whole number');
    config.port = record.port as number;
  }
  if (
    config.command !== undefined &&
    config.port === undefined &&
    !config.command.includes(PORT_PLACEHOLDER)
  )
    throw new Error(
      DESIGN_CONFIG_PATH +
        ': "command" must contain ' +
        PORT_PLACEHOLDER +
        ' unless "port" is set',
    );
  if (record.paths !== undefined) {
    const paths = record.paths;
    if (
      !Array.isArray(paths) ||
      paths.length === 0 ||
      !paths.every((path) => typeof path === 'string' && path.startsWith('/'))
    )
      throw new Error(
        DESIGN_CONFIG_PATH +
          ': "paths" must be a list of paths that start with "/"',
      );
    config.paths = paths as string[];
  }
  if (record.accept !== undefined) config.accept = acceptEntries(record.accept);
  return config;
}

/** The project's .udixio/design.json; nothing when the file does not exist. A file that does not parse throws. */
export async function readDesignConfig(
  projectDir: string,
): Promise<DesignConfig> {
  let text: string;
  try {
    text = await readFile(join(projectDir, DESIGN_CONFIG_PATH), 'utf8');
  } catch (error) {
    if (isMissingFile(error)) return {};
    throw error;
  }
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(DESIGN_CONFIG_PATH + ' is not valid JSON: ' + reason);
  }
  return parseDesignConfig(data);
}

/** The accepted findings of the project: its accept list, or none. */
export async function readAccept(
  projectDir: string,
): Promise<readonly AcceptEntry[]> {
  return (await readDesignConfig(projectDir)).accept ?? [];
}
