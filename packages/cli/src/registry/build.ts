import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import {
  type Framework,
  MANIFEST_FILE,
  REGISTRY_DIR,
  type RegistryManifest,
  templateHeader,
} from '../lib/manifest';
import { readPublicExports, rewriteRelativeImports } from './rewrite';

export interface RegistryItemSource {
  /** The name the CLI takes: `button`. */
  name: string;
  /** The component's source, relative to the package root. */
  source: string;
}

export interface BuildRegistryOptions {
  /** The adapter package's root. */
  packageRoot: string;
  framework: Framework;
  items: RegistryItemSource[];
  /** The package's public entry, relative to its root. Default: `src/index.ts`. */
  entry?: string;
  /** The tsconfig that resolves the entry, relative to the root. Default: `tsconfig.lib.json`. */
  tsconfig?: string;
}

/**
 * Writes the templates an app can copy into `dist/registry`, with their manifest. Fails when a template imports a
 * name the package does not export: the copy could not compile.
 */
export function buildRegistry(options: BuildRegistryOptions): RegistryManifest {
  const root = resolve(options.packageRoot);
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
    name: string;
    version: string;
  };
  const publicExports = readPublicExports(
    join(root, options.tsconfig ?? 'tsconfig.lib.json'),
    join(root, options.entry ?? 'src/index.ts'),
  );
  const outDir = join(root, REGISTRY_DIR);
  rmSync(outDir, { recursive: true, force: true });

  const manifest: RegistryManifest = {
    schemaVersion: 1,
    package: pkg.name,
    version: pkg.version,
    framework: options.framework,
    items: [],
  };

  for (const item of options.items) {
    const sourcePath = join(root, item.source);
    const { code, importedNames } = rewriteRelativeImports(
      readFileSync(sourcePath, 'utf8'),
      sourcePath,
      pkg.name,
    );
    const missing = importedNames.filter((name) => !publicExports.has(name));
    if (missing.length > 0) {
      throw new Error(
        `The template of ${item.name} imports ${missing.join(', ')}, which ${pkg.name} does not export: export ${missing.length > 1 ? 'them' : 'it'} from the package's entry.`,
      );
    }
    const file = `${item.name}/${basename(item.source)}`;
    mkdirSync(join(outDir, item.name), { recursive: true });
    writeFileSync(
      join(outDir, file),
      templateHeader(pkg.name, item.name) + code,
    );
    manifest.items.push({ name: item.name, file });
  }

  writeFileSync(
    join(outDir, MANIFEST_FILE),
    `${JSON.stringify(manifest, null, 2)}\n`,
  );
  return manifest;
}
