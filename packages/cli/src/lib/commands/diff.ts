import { basename } from 'node:path';
import type { CommandContext, ExitCode } from '../context';
import { copyPath, formattedTemplate, readCopy, registryCache } from '../copy';
import { readBase, readLockfile } from '../lockfile';
import { unifiedDiff } from '../merge';

export interface DiffOptions {
  names: string[];
}

/** Shows, apart, what the app changed in its copy and what the package changed in the template since the copy. */
export async function diff(
  context: CommandContext,
  options: DiffOptions,
): Promise<ExitCode> {
  const lockfile = readLockfile(context.root);
  const names =
    options.names.length > 0 ? options.names : Object.keys(lockfile.components);
  const registryFor = registryCache(context);

  for (const name of names) {
    const entry = lockfile.components[name];
    if (!entry) {
      throw new Error(
        `${name} is not copied: \`udixio add ${name}\` copies it.`,
      );
    }
    const registry = registryFor(entry);
    const path = copyPath(context, entry);
    const file = basename(entry.file);
    const base = await context.formatter.format(
      readBase(context.root, name, entry),
      path,
    );
    const copy = readCopy(context, name, entry);
    const theirs = await formattedTemplate(context, registry, name, path);

    const yours = unifiedDiff(
      { label: `${entry.version}/${file}`, content: base },
      { label: `yours/${file}`, content: copy },
    );
    const upstream = unifiedDiff(
      { label: `${entry.version}/${file}`, content: base },
      { label: `${registry.manifest.version}/${file}`, content: theirs },
    );

    context.log(
      `# ${name}: your changes since ${entry.package} ${entry.version}`,
    );
    context.log(yours || '(none)');
    context.log(
      `# ${name}: the package's changes from ${entry.version} to ${registry.manifest.version}`,
    );
    context.log(upstream || '(none)');
  }
  return 0;
}
