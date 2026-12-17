import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

/**
 * The project's theme, loaded from its own theme.config.ts with the `loader()` of the @udixio/theme the
 * project has installed. Resolves { theme, config, themeModule }: the loaded API (its `colors`, its `context`),
 * the config the file exports and the module (its `Color` is the class the config's colours are made of).
 *
 * Both modules are loaded as ESM, from the project: theme.config.ts imports @udixio/theme through its
 * ESM entry, and the loader has to come from the same entry (a CommonJS copy would hold other
 * `Color` classes and the config would not be accepted).
 */
export async function loadTheme(projectDir) {
  const root = resolve(projectDir);
  const projectRequire = createRequire(join(root, 'package.json'));
  const packageFile = projectRequire.resolve('@udixio/theme/package.json');
  const themePackage = JSON.parse(await readFile(packageFile, 'utf8'));
  const exported = themePackage.exports?.['.'];
  const entry =
    exported?.node?.import ??
    exported?.import ??
    themePackage.module ??
    themePackage.main;
  const themeModule = await import(
    pathToFileURL(resolve(dirname(packageFile), entry)).href
  );
  const { default: themeConfig } = await import(
    pathToFileURL(join(root, 'theme.config.ts')).href
  );
  const theme = await themeModule.loader(themeConfig, false);
  return { theme, config: themeConfig, themeModule };
}

/**
 * The colour names the project's theme exposes, in kebab-case (the form of a Tailwind class:
 * `surfaceContainerLow` -> `surface-container-low`).
 */
export async function loadThemeColorKeys(projectDir) {
  const { theme } = await loadTheme(projectDir);
  return new Set([...theme.colors.getAll().keys()].map(kebabCase));
}

export function kebabCase(value) {
  return value
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/[_\s]+/g, '-')
    .toLowerCase();
}
