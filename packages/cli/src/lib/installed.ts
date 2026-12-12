import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  ADAPTER_PACKAGES,
  type Framework,
  MANIFEST_FILE,
  REGISTRY_DIR,
  type RegistryItem,
  type RegistryManifest,
} from './manifest';
import { findPackageDir } from './resolve';

/** The templates of an adapter package as installed in the app. */
export interface InstalledRegistry {
  manifest: RegistryManifest;
  /** The absolute path of the registry directory. */
  dir: string;
}

function readRegistry(packageDir: string): InstalledRegistry | undefined {
  const dir = join(packageDir, REGISTRY_DIR);
  const manifestPath = join(dir, MANIFEST_FILE);
  if (!existsSync(manifestPath)) {
    return undefined;
  }
  const manifest = JSON.parse(
    readFileSync(manifestPath, 'utf8'),
  ) as RegistryManifest;
  return { manifest, dir };
}

/**
 * Finds the templates of the adapter installed in the app. Without a framework, the one adapter installed is taken.
 */
export function findInstalledRegistry(
  root: string,
  framework?: Framework,
): InstalledRegistry {
  const frameworks = framework
    ? [framework]
    : (Object.keys(ADAPTER_PACKAGES) as Framework[]);
  const found: InstalledRegistry[] = [];
  const withoutRegistry: string[] = [];

  for (const candidate of frameworks) {
    const packageName = ADAPTER_PACKAGES[candidate];
    const packageDir = findPackageDir(root, packageName);
    if (!packageDir) continue;
    const registry = readRegistry(packageDir);
    if (registry) {
      found.push(registry);
    } else {
      withoutRegistry.push(packageName);
    }
  }

  if (found.length === 1) {
    return found[0];
  }
  if (found.length > 1) {
    throw new Error(
      `Several Udixio adapters are installed (${found.map((r) => r.manifest.package).join(', ')}): choose one with --framework.`,
    );
  }
  if (withoutRegistry.length > 0) {
    throw new Error(
      `${withoutRegistry.join(', ')} publishes no component templates in this version: update it to a version that does.`,
    );
  }
  const expected = frameworks.map((f) => ADAPTER_PACKAGES[f]).join(' or ');
  throw new Error(
    `No Udixio adapter is installed in ${root}: install ${expected} first.`,
  );
}

export function findItem(
  registry: InstalledRegistry,
  name: string,
): RegistryItem {
  const item = registry.manifest.items.find(
    (candidate) => candidate.name === name,
  );
  if (!item) {
    const available = registry.manifest.items
      .map((candidate) => candidate.name)
      .join(', ');
    throw new Error(
      `${registry.manifest.package} ${registry.manifest.version} has no template named "${name}". Available: ${available || 'none'}.`,
    );
  }
  return item;
}

export const readTemplate = (
  registry: InstalledRegistry,
  item: RegistryItem,
): string => readFileSync(join(registry.dir, item.file), 'utf8');
