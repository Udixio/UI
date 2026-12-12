import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { CommandContext } from './context';
import {
  findInstalledRegistry,
  findItem,
  type InstalledRegistry,
  readTemplate,
} from './installed';
import type { LockEntry } from './lockfile';

/** The template of an installed package, formatted as the app formats the copy. */
export async function formattedTemplate(
  context: CommandContext,
  registry: InstalledRegistry,
  name: string,
  copyPath: string,
): Promise<string> {
  const item = findItem(registry, name);
  return context.formatter.format(readTemplate(registry, item), copyPath);
}

export const copyPath = (context: CommandContext, entry: LockEntry): string =>
  join(context.root, entry.file);

export function readCopy(
  context: CommandContext,
  name: string,
  entry: LockEntry,
): string {
  const path = copyPath(context, entry);
  if (!existsSync(path)) {
    throw new Error(
      `The copy of ${name} is missing at ${entry.file}. Restore it, or run \`udixio add ${name} --force\` to copy it again.`,
    );
  }
  return readFileSync(path, 'utf8');
}

/** Looks up the installed registry of each framework once per command. */
export function registryCache(context: CommandContext) {
  const registries = new Map<string, InstalledRegistry>();
  return (entry: LockEntry): InstalledRegistry => {
    let registry = registries.get(entry.framework);
    if (!registry) {
      registry = findInstalledRegistry(context.root, entry.framework);
      registries.set(entry.framework, registry);
    }
    return registry;
  };
}
