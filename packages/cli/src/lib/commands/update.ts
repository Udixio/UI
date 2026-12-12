import { writeFileSync } from 'node:fs';
import type { CommandContext, ExitCode } from '../context';
import { copyPath, formattedTemplate, readCopy, registryCache } from '../copy';
import { readBase, readLockfile, writeBase, writeLockfile } from '../lockfile';
import { hasConflictMarkers, mergeThreeWay } from '../merge';

export interface UpdateOptions {
  /** The components to update; all the copied ones when empty. */
  names: string[];
}

/**
 * Brings the installed package's template changes into each copy with a three-way merge: the template the copy was
 * made from is the base, the copy is "yours" and the installed template is "theirs". What only one side changed is
 * kept; where both changed the same lines, the copy is left with conflict markers, as `git merge` leaves them.
 */
export async function update(
  context: CommandContext,
  options: UpdateOptions,
): Promise<ExitCode> {
  const lockfile = readLockfile(context.root);
  const names =
    options.names.length > 0 ? options.names : Object.keys(lockfile.components);
  const registryFor = registryCache(context);
  let exitCode: ExitCode = 0;

  for (const name of names) {
    const entry = lockfile.components[name];
    if (!entry) {
      throw new Error(
        `${name} is not copied: \`udixio add ${name}\` copies it.`,
      );
    }
    const registry = registryFor(entry);
    const version = registry.manifest.version;
    const path = copyPath(context, entry);
    const copy = readCopy(context, name, entry);

    if (hasConflictMarkers(copy)) {
      context.log(
        `${name}: ${entry.file} still has conflicts from the last update. Resolve them first.`,
      );
      exitCode = 1;
      continue;
    }

    // The base is formatted again with the app's current settings, as the template is: a change of settings since
    // the copy must not show as a change of every line.
    const base = await context.formatter.format(
      readBase(context.root, name, entry),
      path,
    );
    const theirs = await formattedTemplate(context, registry, name, path);
    const next = { ...entry, version };

    if (theirs === base) {
      context.log(
        entry.version === version
          ? `${name}: up to date with ${entry.package} ${version}.`
          : `${name}: the template did not change from ${entry.version} to ${version}.`,
      );
    } else if (copy === base) {
      writeFileSync(path, theirs);
      context.log(
        `${name}: replaced with the template of ${entry.package} ${version} (the copy had no edits).`,
      );
    } else {
      const merged = mergeThreeWay({
        yours: copy,
        base,
        theirs,
        labels: {
          yours: `yours (${entry.file})`,
          base: `${entry.package} ${entry.version}`,
          theirs: `${entry.package} ${version}`,
        },
      });
      writeFileSync(path, merged.content);
      if (merged.conflicts > 0) {
        exitCode = 1;
        context.log(
          `${name}: merged ${entry.package} ${version} into your copy with ${merged.conflicts} conflict${merged.conflicts > 1 ? 's' : ''}. Resolve the <<<<<<< markers in ${entry.file}.`,
        );
      } else {
        context.log(
          `${name}: merged ${entry.package} ${version} into your copy, without conflict.`,
        );
      }
    }

    // The installed template becomes the base of the next update, conflicts or not: the copy now holds its changes.
    writeBase(context.root, name, next, theirs);
    lockfile.components[name] = next;
  }

  writeLockfile(context.root, lockfile);
  return exitCode;
}
