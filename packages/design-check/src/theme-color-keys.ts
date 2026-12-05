import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

/** The colour of a theme role, as the theme resolves it: { hex, hue, chroma, tone }. */
export interface ThemeColour {
  readonly hex: string;
  readonly hue: number;
  readonly chroma: number;
  readonly tone: number;
}

/** The theme's context: darkMode sets the scheme a role resolves in, and isDark reads it. */
export interface ThemeContext {
  readonly isDark: boolean;
  darkMode: boolean;
}

/** The loaded theme API the checks use: its colours by key and its context. */
export interface ThemeApi {
  readonly colors: {
    get(key: string): ThemeColour;
    getAll(): Map<string, unknown>;
  };
  readonly context: ThemeContext;
}

/** The default export of theme.config.ts: the object given to defineConfig. */
export interface ThemeConfig {
  readonly palettes?: Readonly<Record<string, unknown>>;
  readonly colors?: Readonly<Record<string, unknown>>;
}

/** The module of @udixio/theme the project has installed: its loader builds the theme from a config. */
export interface ThemeModule {
  readonly loader: (config: ThemeConfig, load: boolean) => Promise<ThemeApi>;
}

/** The theme of a project: the loaded API, the config it was built from and the module that built it. */
export interface LoadedTheme {
  readonly theme: ThemeApi;
  readonly config: ThemeConfig;
  readonly themeModule: ThemeModule;
}

/** The part of @udixio/theme's package.json that says where its entry point is. */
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

/**
 * The project's theme, loaded from its own theme.config.ts with the `loader()` of the @udixio/theme the
 * project has installed. Resolves { theme, config, themeModule }: the loaded API (its `colors`, its `context`),
 * the config the file exports and the module (its `Color` is the class the config's colours are made of).
 *
 * Both modules are loaded as ESM, from the project: theme.config.ts imports @udixio/theme through its
 * ESM entry, and the loader has to come from the same entry (a CommonJS copy would hold other
 * `Color` classes and the config would not be accepted).
 */
export async function loadTheme(projectDir: string): Promise<LoadedTheme> {
  const root = resolve(projectDir);
  const projectRequire = createRequire(join(root, 'package.json'));
  const packageFile = projectRequire.resolve('@udixio/theme/package.json');
  const themePackage: ThemePackageJson = JSON.parse(
    await readFile(packageFile, 'utf8'),
  );
  const exported = themePackage.exports?.['.'];
  const entry =
    exported?.node?.import ??
    exported?.import ??
    themePackage.module ??
    themePackage.main;
  if (entry === undefined)
    throw new Error('@udixio/theme has no entry point in its package.json');
  const themeModule: ThemeModule = await import(
    pathToFileURL(resolve(dirname(packageFile), entry)).href
  );
  const { default: themeConfig }: { default: ThemeConfig } = await import(
    pathToFileURL(join(root, 'theme.config.ts')).href
  );
  const theme = await themeModule.loader(themeConfig, false);
  return { theme, config: themeConfig, themeModule };
}

/**
 * The colour names the project's theme exposes, in kebab-case (the form of a Tailwind class:
 * `surfaceContainerLow` -> `surface-container-low`).
 */
export async function loadThemeColorKeys(
  projectDir: string,
): Promise<Set<string>> {
  const { theme } = await loadTheme(projectDir);
  return new Set([...theme.colors.getAll().keys()].map(kebabCase));
}

export function kebabCase(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/[_\s]+/g, '-')
    .toLowerCase();
}
