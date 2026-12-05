// The child process that reads a project's theme. The parent runs it with the project as its working directory and the
// project's directory as its argument, so that @udixio/theme and theme.config.ts load from the project, as the project
// has them installed. It prints the snapshot of the theme as JSON (see theme-snapshot.ts) and exits 0. A theme that is
// not installed prints {"status":"unavailable"}. A theme that cannot be read exits 3 with the reason on stderr: a config
// that ends the process ends this child only.
//
// The config is read with the loader the project has: jiti, else tsx, else Node's own type stripping. The file runs from
// its source as well as from the build, under Node's type stripping: it uses no enum, no namespace, no parameter
// property, and no relative import other than the type-only import of the snapshot types.
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type {
  PaletteReading,
  ThemeColour,
  ThemeSnapshot,
} from './theme-snapshot';

const EXIT_UNREADABLE = 3;
// stdout carries the reading and nothing else: what the config logs while it loads goes to stderr.
for (const method of ['log', 'info', 'debug'] as const)
  console[method] = console.error;
const CONFIG_FILE = 'theme.config.ts';

/** The part of the theme API the snapshot reads. */
interface LoadedTheme {
  readonly colors: {
    get(key: string): ThemeColour;
    getAll(): Map<string, unknown>;
  };
  readonly context: { isDark: boolean; darkMode: boolean };
}

interface ThemeModule {
  loader(config: unknown, load: boolean): Promise<LoadedTheme>;
}

interface ThemePackageJson {
  readonly exports?: {
    readonly '.'?: {
      readonly node?: { readonly import?: string };
      readonly import?: string;
    };
  };
  readonly module?: string;
  readonly main?: string;
}

interface TsxApi {
  register(): unknown;
}

interface JitiModule {
  createJiti(
    filename: string,
    options: Record<string, unknown>,
  ): { import(id: string, options: Record<string, unknown>): Promise<unknown> };
}

// A property of a value the user wrote: undefined for anything that has none.
const propertyOf = (value: unknown, name: string): unknown =>
  value === null || value === undefined
    ? undefined
    : Reflect.get(Object(value), name);

type ProjectRequire = ReturnType<typeof createRequire>;

// The module of a dependency the project has, or null when it has none.
function projectDependency(
  projectRequire: ProjectRequire,
  name: string,
): string | null {
  try {
    return projectRequire.resolve(name);
  } catch {
    return null;
  }
}

/** The config of the project's theme, read with the loader the project has. */
async function readConfig(
  root: string,
  projectRequire: ProjectRequire,
): Promise<unknown> {
  const configPath = join(root, CONFIG_FILE);
  const jiti = projectDependency(projectRequire, 'jiti');
  if (jiti !== null) {
    const { createJiti } = projectRequire(jiti) as JitiModule;
    const instance = createJiti(configPath, {
      interopDefault: true,
      moduleCache: false,
    });
    return instance.import(configPath, { default: true });
  }
  const tsx = projectDependency(projectRequire, 'tsx/esm/api');
  if (tsx !== null) {
    // tsx's hooks go in this process and the config is imported as any module. tsImport() would load it in a namespace of
    // its own, whose @udixio/theme is another copy than the one the loader is taken from.
    (projectRequire(tsx) as TsxApi).register();
    const loaded = (await import(pathToFileURL(configPath).href)) as {
      default?: unknown;
    };
    return loaded.default;
  }
  const loaded = (await import(pathToFileURL(configPath).href)) as {
    default?: unknown;
  };
  return loaded.default;
}

/** The entry point of @udixio/theme for node, as its package.json names it. */
function themeEntry(themePackage: ThemePackageJson): string {
  const exported = themePackage.exports?.['.'];
  const entry =
    exported?.node?.import ??
    exported?.import ??
    themePackage.module ??
    themePackage.main;
  if (entry === undefined)
    throw new Error('@udixio/theme has no entry point in its package.json');
  return entry;
}

// A role as the theme resolves it in light or in dark. The scheme is set on the context and restored after the read.
function readRole(
  theme: LoadedTheme,
  name: string,
  isDark: boolean,
): ThemeColour {
  const previous = theme.context.isDark;
  theme.context.darkMode = isDark;
  try {
    const colour = theme.colors.get(name);
    return {
      hex: colour.hex,
      hue: colour.hue,
      chroma: colour.chroma,
      tone: colour.tone,
    };
  } finally {
    theme.context.darkMode = previous;
  }
}

// What a palette of the config is given as: a callback is exact, a Color is harmonised and carries the colour it was
// given (its hex and its tone). Anything else is not read.
function readPalette(value: unknown): PaletteReading | null {
  if (typeof value === 'function') return { exact: true };
  try {
    const hex = propertyOf(value, 'hex');
    const tone = propertyOf(value, 'tone');
    if (typeof hex === 'string' && typeof tone === 'number')
      return { exact: false, hex: hex.toLowerCase(), tone };
  } catch {
    // A property that cannot be read (a getter that throws): the value is not read as a palette.
  }
  return null;
}

/** The palette a colour of the config takes, when its source is a palette. */
function paletteOf(value: unknown): string | null {
  if (propertyOf(propertyOf(value, 'source'), 'kind') !== 'palette')
    return null;
  const palette = propertyOf(
    propertyOf(propertyOf(value, 'source'), 'options'),
    'palette',
  );
  return typeof palette === 'string' ? palette : null;
}

/** What the analysis reads of the theme and of its config. */
function snapshotOf(
  theme: LoadedTheme,
  config: Readonly<Record<string, unknown>>,
): ThemeSnapshot {
  const roles = [...theme.colors.getAll().keys()].flatMap((name) => {
    try {
      return [
        {
          name,
          light: readRole(theme, name, false),
          dark: readRole(theme, name, true),
        },
      ];
    } catch {
      return [];
    }
  });
  const palettes = Object.entries(
    (propertyOf(config, 'palettes') as Record<string, unknown> | undefined) ??
      {},
  ).map(([name, value]) => ({ name, reading: readPalette(value) }));
  const tokens = Object.entries(
    (propertyOf(config, 'colors') as Record<string, unknown> | undefined) ?? {},
  ).flatMap(([name, value]) => {
    const palette = paletteOf(value);
    return palette === null ? [] : [{ name, palette }];
  });
  return { roles, palettes, tokens };
}

async function main(projectArgument: string | undefined): Promise<unknown> {
  if (projectArgument === undefined)
    throw new Error('the theme worker needs the project directory');
  const root = resolve(projectArgument);
  const projectRequire = createRequire(join(root, 'package.json'));
  const packageFile = projectDependency(
    projectRequire,
    '@udixio/theme/package.json',
  );
  if (packageFile === null) return { status: 'unavailable' };
  const themePackage = JSON.parse(
    await readFile(packageFile, 'utf8'),
  ) as ThemePackageJson;
  const themeModule = (await import(
    pathToFileURL(resolve(dirname(packageFile), themeEntry(themePackage))).href
  )) as ThemeModule;
  const configPath = join(root, CONFIG_FILE);
  if (!existsSync(configPath))
    throw new Error(CONFIG_FILE + ' is not in ' + root);
  const config = await readConfig(root, projectRequire);
  const theme = await themeModule.loader(config, false);
  const snapshot = snapshotOf(theme, (config ?? {}) as Record<string, unknown>);
  return { status: 'ok', snapshot };
}

main(process.argv[2]).then(
  (result) => {
    process.stdout.write(JSON.stringify(result), () => process.exit(0));
  },
  (error: unknown) => {
    const reason = error instanceof Error ? error.message : String(error);
    process.stderr.write(reason + '\n', () => process.exit(EXIT_UNREADABLE));
  },
);
