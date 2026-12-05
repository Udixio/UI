// The theme of a project, read in a child process (theme-snapshot-worker.ts) with the @udixio/theme the project has
// installed and its own theme.config.ts. What comes back is plain data: the colours of the theme's roles in light and in
// dark, the palettes and the colours the config gives, in the order of the config. The checks read it; they never hold
// the theme itself, which has to run in the project's own realm.
import { execFile } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

/** The colour of a theme role, as the theme resolves it: { hex, hue, chroma, tone }. */
export interface ThemeColour {
  readonly hex: string;
  readonly hue: number;
  readonly chroma: number;
  readonly tone: number;
}

/** A colour role of the theme, in light and in dark. */
export interface RoleReading {
  readonly name: string;
  readonly light: ThemeColour;
  readonly dark: ThemeColour;
}

/**
 * What a palette of the config is given as: exact when it is a callback (hue and chroma), harmonised when it is a Color
 * (the colour it was given, its hex and its tone).
 */
export type PaletteReading =
  | { readonly exact: true }
  | { readonly exact: false; readonly hex: string; readonly tone: number };

/** A palette of the config, with what it is given as (null when that cannot be read). */
export interface PaletteEntry {
  readonly name: string;
  readonly reading: PaletteReading | null;
}

/** A colour of the config that takes a palette at a fixed tone. */
export interface TokenEntry {
  readonly name: string;
  readonly palette: string;
}

/** The theme of a project, as the checks read it. */
export interface ThemeSnapshot {
  readonly roles: readonly RoleReading[];
  readonly palettes: readonly PaletteEntry[];
  readonly tokens: readonly TokenEntry[];
}

/** The result of reading a project's theme: the snapshot, or that @udixio/theme cannot be resolved from the project. */
export type ThemeLoad =
  | { readonly status: 'ok'; readonly snapshot: ThemeSnapshot }
  | { readonly status: 'unavailable' };

const execFileAsync = promisify(execFile);
// The worker's output is one JSON document: a theme of a few hundred colours is a few tens of kilobytes.
const MAX_OUTPUT_BYTES = 16 * 1024 * 1024;
// Node's type stripping (which reads a config that has no loader) prints an experimental warning on its way.
const NODE_FLAGS = ['--disable-warning=ExperimentalWarning'];

// The child's environment: the parent's, without NODE_PATH. NODE_PATH adds directories to every lookup of the child, so a
// loader (jiti, tsx) or @udixio/theme could be found outside the project, and the test runner sets it to its own
// dependencies. The child reads the project as the project has it installed, and nothing else.
function childEnvironment(): NodeJS.ProcessEnv {
  const env = { ...process.env };
  delete env.NODE_PATH;
  return env;
}

// The worker is the built file next to this module, or its source when the package runs from its sources.
function workerPath(): string {
  const extension = import.meta.url.endsWith('.ts') ? '.ts' : '.js';
  return fileURLToPath(
    new URL('theme-snapshot-worker' + extension, import.meta.url),
  );
}

// Why the child failed: what it printed, else how it ended (a config that calls process.exit ends the child only).
function reasonOf(error: unknown): string {
  const failure = error as {
    stderr?: string;
    code?: unknown;
    signal?: unknown;
  };
  const printed = failure.stderr?.trim() ?? '';
  if (printed !== '') return printed;
  if (typeof failure.code === 'number')
    return 'the child process ended with exit code ' + failure.code;
  if (typeof failure.signal === 'string')
    return 'the child process was stopped by ' + failure.signal;
  return error instanceof Error ? error.message : String(error);
}

/**
 * Reads the theme of a project in a child process. Throws when the theme is installed but cannot be read (its config
 * does not load, or it does not export a theme): the reason is in the message.
 */
export async function loadThemeSnapshot(
  projectDir: string,
): Promise<ThemeLoad> {
  const root = resolve(projectDir);
  let stdout: string;
  try {
    ({ stdout } = await execFileAsync(
      process.execPath,
      [...NODE_FLAGS, workerPath(), root],
      { cwd: root, env: childEnvironment(), maxBuffer: MAX_OUTPUT_BYTES },
    ));
  } catch (error) {
    throw new Error(
      'the theme of ' + root + ' could not be read: ' + reasonOf(error),
    );
  }
  return JSON.parse(stdout) as ThemeLoad;
}

/** The kebab-case form of a colour name: `surfaceContainerLow` is `surface-container-low`, the form of a Tailwind class. */
export function kebabCase(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/[_\s]+/g, '-')
    .toLowerCase();
}

/**
 * The colour names the project's theme exposes, in kebab-case. Throws when @udixio/theme is not installed in the
 * project: the theme rules cannot run without it.
 */
export async function loadThemeColorKeys(
  projectDir: string,
): Promise<ReadonlySet<string>> {
  const loaded = await loadThemeSnapshot(projectDir);
  if (loaded.status === 'unavailable')
    throw new Error('@udixio/theme is not installed in ' + resolve(projectDir));
  return new Set(loaded.snapshot.roles.map((role) => kebabCase(role.name)));
}
