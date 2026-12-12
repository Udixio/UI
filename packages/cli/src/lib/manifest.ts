/** The frameworks an adapter package publishes component templates for. */
export type Framework = 'react' | 'svelte' | 'angular';

/** The adapter package that publishes each framework's templates. */
export const ADAPTER_PACKAGES: Record<Framework, string> = {
  react: '@udixio/ui-react',
  svelte: '@udixio/ui-svelte',
  angular: '@udixio/ui-angular',
};

/** Where an adapter package keeps its templates, relative to its root. */
export const REGISTRY_DIR = 'dist/registry';

/** The manifest that lists an adapter's templates, inside `REGISTRY_DIR`. */
export const MANIFEST_FILE = 'registry.json';

/** One component an app can copy. */
export interface RegistryItem {
  /** The name the CLI takes: `button`. */
  name: string;
  /** The template, relative to the registry directory: `button/Button.tsx`. */
  file: string;
}

/** What an adapter package publishes in `dist/registry/registry.json`. */
export interface RegistryManifest {
  schemaVersion: 1;
  package: string;
  version: string;
  framework: Framework;
  items: RegistryItem[];
}

/**
 * The first lines of every template. They are the same in every version, so they never take part in a merge.
 */
export const templateHeader = (packageName: string, name: string): string =>
  [
    `// Copied from ${packageName} by \`udixio add ${name}\`. This file is yours: edit it freely.`,
    `// \`udixio update ${name}\` merges the package's later changes into your edits.`,
    '',
  ].join('\n');
