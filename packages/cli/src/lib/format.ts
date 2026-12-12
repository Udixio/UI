import { createRequire } from 'node:module';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { findPackageDir } from './resolve';

/** Formats a file's content the way the app formats its own code. */
export interface Formatter {
  readonly name: string;
  format(content: string, filePath: string): Promise<string>;
}

interface PrettierModule {
  format(
    source: string,
    options: Record<string, unknown>,
  ): string | Promise<string>;
  resolveConfig(filePath: string): Promise<Record<string, unknown> | null>;
}

const identity: Formatter = {
  name: 'none',
  format: async (content) => content,
};

/**
 * Loads the app's Prettier, when it has one. A template, its merge base and the copy must all be formatted alike, or a
 * merge sees every line the formatter moved as a change and stops on conflicts that are only whitespace.
 */
export async function loadFormatter(root: string): Promise<Formatter> {
  const prettierDir = findPackageDir(root, 'prettier');
  if (!prettierDir) {
    return identity;
  }
  // `./` resolves the package's own entry (its `main`), whatever the app's module settings.
  const resolved = createRequire(join(prettierDir, 'package.json')).resolve(
    './',
  );
  const imported = (await import(
    pathToFileURL(resolved).href
  )) as PrettierModule & {
    default?: PrettierModule;
  };
  const prettier =
    typeof imported.format === 'function' ? imported : imported.default;
  if (!prettier || typeof prettier.format !== 'function') {
    return identity;
  }
  return {
    name: 'prettier',
    async format(content, filePath) {
      const config = (await prettier.resolveConfig(filePath)) ?? {};
      return prettier.format(content, { ...config, filepath: filePath });
    },
  };
}
