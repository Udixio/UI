import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, sep } from 'node:path';
import type { CommandContext, ExitCode } from '../context';
import { formattedTemplate } from '../copy';
import { findInstalledRegistry, findItem } from '../installed';
import {
  type LockEntry,
  readLockfile,
  writeBase,
  writeLockfile,
} from '../lockfile';
import type { Framework } from '../manifest';

export const DEFAULT_COMPONENTS_DIR = 'src/components/udixio';

export interface AddOptions {
  names: string[];
  framework?: Framework;
  /** Where the copies go, relative to the root. */
  dir?: string;
  /** Replaces a copy that already exists, and its merge base. */
  force?: boolean;
}

/** Copies the templates of the installed adapter into the app, and records where each copy comes from. */
export async function add(
  context: CommandContext,
  options: AddOptions,
): Promise<ExitCode> {
  if (options.names.length === 0) {
    throw new Error('Name the components to copy: `udixio add button`.');
  }
  const registry = findInstalledRegistry(context.root, options.framework);
  const { manifest } = registry;
  const lockfile = readLockfile(context.root);
  const dir = options.dir ?? DEFAULT_COMPONENTS_DIR;
  let exitCode: ExitCode = 0;

  for (const name of options.names) {
    const item = findItem(registry, name);
    const target = join(context.root, dir, basename(item.file));
    const file = relative(context.root, target).split(sep).join('/');

    if (!options.force && lockfile.components[name]) {
      context.log(
        `${name} is already copied at ${lockfile.components[name].file}: run \`udixio update ${name}\` to bring in the package's changes.`,
      );
      exitCode = 1;
      continue;
    }
    if (!options.force && existsSync(target)) {
      context.log(
        `${file} already exists: choose another --dir, or replace it with --force.`,
      );
      exitCode = 1;
      continue;
    }

    const content = await formattedTemplate(context, registry, name, target);
    const entry: LockEntry = {
      framework: manifest.framework,
      package: manifest.package,
      version: manifest.version,
      file,
    };
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, content);
    writeBase(context.root, name, entry, content);
    lockfile.components[name] = entry;
    context.log(
      `Copied ${name} from ${manifest.package} ${manifest.version} to ${file}.`,
    );
  }

  writeLockfile(context.root, lockfile);
  return exitCode;
}
