// The references of a project: the folders of .udixio/refs that ref wrote, each with its capture.json. beside reads the one it
// is asked for, and the check reads them all. A staging folder of a ref run is named with a dot, and is no reference.
import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { UsageError } from '../args';
import { isMissingFile } from '../missing-file';
import { REFS_DIR } from '../paths';
import { CAPTURE_FILE } from '../ref/ref-capture';
import type { OutlineEntry } from '../ref/outline';
import { blockFileName, outlineFileName } from '../ref/ref-width';

/** A reference of the project: its name, which is its folder's, and the folder ref wrote it into. */
export interface Reference {
  readonly name: string;
  readonly folder: string;
}

/** A block of a reference at a width that has a picture there: its index, whether it is the header, and its heading. */
export interface ReferenceBlock {
  readonly index: number;
  readonly header: boolean;
  readonly heading: string;
}

// Whether a path is a folder: false when nothing is there, and any other error is thrown.
async function isFolder(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isDirectory();
  } catch (error) {
    if (isMissingFile(error)) return false;
    throw error;
  }
}

// Whether a file exists: false when there is none, and any other error is thrown.
async function fileExists(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isFile();
  } catch (error) {
    if (isMissingFile(error)) return false;
    throw error;
  }
}

/** The names of the references of a project, sorted: the folders of .udixio/refs that hold a capture.json. */
export async function listReferences(projectDir: string): Promise<string[]> {
  const refsDir = join(projectDir, REFS_DIR);
  let entries: string[];
  try {
    entries = await readdir(refsDir);
  } catch (error) {
    if (isMissingFile(error)) return [];
    throw error;
  }
  const names: string[] = [];
  for (const entry of entries.sort()) {
    if (entry.startsWith('.')) continue;
    const folder = join(refsDir, entry);
    if (!(await isFolder(folder))) continue;
    if (await fileExists(join(folder, CAPTURE_FILE))) names.push(entry);
  }
  return names;
}

/**
 * The reference a name gives. A name that is none of the project's references is a UsageError: it names the references
 * there are, or says that ref has to capture one first.
 */
export async function referenceNamed(
  projectDir: string,
  name: string,
): Promise<Reference> {
  const names = await listReferences(projectDir);
  if (!names.includes(name))
    throw new UsageError(
      'no reference named "' +
        name +
        '" in ' +
        REFS_DIR +
        ': ' +
        (names.length === 0
          ? 'run ref first, to capture one'
          : 'the references are ' + names.join(', ')),
    );
  return { name, folder: join(projectDir, REFS_DIR, name) };
}

/**
 * The bytes of a file of a reference, or null when ref did not write it (a full page it skipped, say). Any other error is
 * thrown.
 */
export async function optionalReferenceFile(
  reference: Reference,
  file: string,
): Promise<Buffer | null> {
  try {
    return await readFile(join(reference.folder, file));
  } catch (error) {
    if (isMissingFile(error)) return null;
    throw error;
  }
}

/**
 * The bytes of a file of a reference. A file that ref did not write is an Error that names it: a reference that lacks a
 * file cannot be put beside the page, and capturing it again is the way to have one.
 */
export async function readReferenceFile(
  reference: Reference,
  file: string,
): Promise<Buffer> {
  const bytes = await optionalReferenceFile(reference, file);
  if (bytes === null)
    throw new Error(
      'the reference "' +
        reference.name +
        '" has no ' +
        file +
        ': capture it again with ref',
    );
  return bytes;
}

// The outline of a reference at a width: its blocks in order, none when ref wrote no outline there.
async function outlineAt(
  reference: Reference,
  width: number,
): Promise<OutlineEntry[]> {
  try {
    return JSON.parse(
      await readFile(join(reference.folder, outlineFileName(width)), 'utf8'),
    ) as OutlineEntry[];
  } catch (error) {
    if (isMissingFile(error)) return [];
    throw error;
  }
}

/** The blocks of a reference that have a picture at a width, in the order of its outline, with their headings. */
export async function referenceBlocks(
  reference: Reference,
  width: number,
): Promise<ReferenceBlock[]> {
  const blocks: ReferenceBlock[] = [];
  for (const entry of await outlineAt(reference, width))
    if (
      await fileExists(
        join(reference.folder, blockFileName(entry.index, width)),
      )
    )
      blocks.push({
        index: entry.index,
        header: entry.header,
        heading: entry.heading,
      });
  return blocks;
}

// One block of a list: its two-digit index, whether it is the header, and its heading when it has one.
function describeBlock({ index, header, heading }: ReferenceBlock): string {
  const kind = header ? 'header' : 'block';
  const named = heading === '' ? '' : ': "' + heading + '"';
  return String(index).padStart(2, '0') + ' (' + kind + named + ')';
}

/**
 * The UsageError of a block that the reference has no picture of at the width: it lists the blocks it has there, with
 * their headings, so that the command can be given again with one of them.
 */
export function missingBlockError(
  reference: Reference,
  index: number,
  width: number,
  blocks: readonly ReferenceBlock[],
): UsageError {
  const listing =
    blocks.length === 0
      ? 'it has no block picture at that width'
      : 'its blocks at ' +
        width +
        ' px are ' +
        blocks.map(describeBlock).join(', ');
  return new UsageError(
    'the reference "' +
      reference.name +
      '" has no block ' +
      index +
      ' at ' +
      width +
      ' px: ' +
      listing,
  );
}
