import type { CommandContext, ExitCode } from '../context';
import { copyPath, formattedTemplate, readCopy, registryCache } from '../copy';
import { type LockEntry, readBase, readLockfile } from '../lockfile';
import { hasConflictMarkers } from '../merge';

/** Where one copied component stands against the installed package. */
export interface ComponentStatus {
  name: string;
  entry: LockEntry;
  /** The version of the adapter installed in the app. */
  installedVersion: string;
  /** The app changed its copy since the last merge. */
  edited: boolean;
  /** The installed template differs from the one last merged: `udixio update` has changes to bring in. */
  updateAvailable: boolean;
  /** The copy still holds conflict markers from an update. */
  conflicted: boolean;
}

export async function componentStatus(
  context: CommandContext,
  name: string,
  entry: LockEntry,
  registryFor: ReturnType<typeof registryCache>,
): Promise<ComponentStatus> {
  const registry = registryFor(entry);
  const path = copyPath(context, entry);
  const copy = readCopy(context, name, entry);
  const base = await context.formatter.format(
    readBase(context.root, name, entry),
    path,
  );
  const theirs = await formattedTemplate(context, registry, name, path);
  return {
    name,
    entry,
    installedVersion: registry.manifest.version,
    edited: copy !== base,
    updateAvailable: theirs !== base,
    conflicted: hasConflictMarkers(copy),
  };
}

export interface StatusOptions {
  /** Exits with 1 when a copy has an update to bring in or a conflict to resolve: for CI. */
  check?: boolean;
}

/** Reports, for each copy, whether the app edited it and whether the installed package changed its template. */
export async function status(
  context: CommandContext,
  options: StatusOptions = {},
): Promise<ExitCode> {
  const lockfile = readLockfile(context.root);
  const names = Object.keys(lockfile.components);
  if (names.length === 0) {
    context.log('No component is copied yet: `udixio add button` copies one.');
    return 0;
  }
  const registryFor = registryCache(context);
  let behind = false;

  for (const name of names) {
    const result = await componentStatus(
      context,
      name,
      lockfile.components[name],
      registryFor,
    );
    const notes = [result.edited ? 'edited' : 'unchanged'];
    if (result.conflicted) {
      notes.push('conflicts to resolve');
    }
    if (result.updateAvailable) {
      notes.push(
        `update available (${result.entry.version} → ${result.installedVersion})`,
      );
    } else if (result.entry.version !== result.installedVersion) {
      notes.push(`template unchanged in ${result.installedVersion}`);
    } else {
      notes.push('up to date');
    }
    behind ||= result.updateAvailable || result.conflicted;
    context.log(
      `${name}  ${result.entry.file}  ${result.entry.package} ${result.entry.version}  ${notes.join(', ')}`,
    );
  }

  if (behind) {
    context.log(
      'Run `udixio update` to merge the package changes into your copies.',
    );
  }
  return options.check && behind ? 1 : 0;
}
