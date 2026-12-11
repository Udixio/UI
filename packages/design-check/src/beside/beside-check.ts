// The check's reading of the references, a stage of the gate (check.ts): a reference that ref captured and that the page was
// never put beside, or that was captured again after the page was put beside it, is a WARN reference-not-compared, one per
// reference, placed at the reference's folder, so that an accept entry's where can name that reference alone. Any picture of
// the reference's folder beside the page counts as a comparison, the section pictures as well as the screens. The stage reads
// the files' times only: no browser, no server. Its finding follows the accept list of the project, as the other WARN findings do.
import { readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { applyAccepted } from '../accept';
import { parseFlags, STRING, type FlagSet } from '../args';
import { readAccept } from '../design-config';
import { EXIT_OK, type ExitCode } from '../exit-codes';
import { createFinding, type Finding } from '../finding';
import { printFindings } from '../finding-docs';
import { consoleIo, type CommandIo } from '../io';
import { isMissingFile } from '../missing-file';
import { BESIDE_DIR, REFS_DIR } from '../paths';
import { CAPTURE_FILE } from '../ref/ref-capture';
import { projectDirOf } from '../target';
import { listReferences } from './beside-references';

/** The kind of the WARN finding of a reference that the page was not put beside, or was put beside before it was captured again. */
export const REFERENCE_NOT_COMPARED = 'reference-not-compared';
const USAGE = 'usage: udixio-design beside-check [--project <dir>]';
const FLAGS: FlagSet = { '--project': STRING };
// The extension of the pictures a comparison writes into the folder of its reference.
const PICTURE_EXTENSION = '.png';

/** Where a reference stands against its pictures beside the page: never put beside, put beside too long ago, or current. */
export type Comparison = 'missing' | 'stale' | 'current';

/**
 * The state of a reference from the times of its capture and of its newest picture beside the page, in milliseconds. The
 * pictures are missing when they have no time, stale when the newest is older than the capture, and current otherwise.
 */
export function comparisonOf(
  capturedAt: number,
  comparedAt: number | null,
): Comparison {
  if (comparedAt === null) return 'missing';
  return comparedAt < capturedAt ? 'stale' : 'current';
}

// The modification time of a file in milliseconds, null when the file does not exist.
async function modifiedAt(path: string): Promise<number | null> {
  try {
    return (await stat(path)).mtimeMs;
  } catch (error) {
    if (isMissingFile(error)) return null;
    throw error;
  }
}

// The newest modification time, in milliseconds, of the pictures in a folder; null when the folder holds none, or does not exist.
async function newestPictureAt(folder: string): Promise<number | null> {
  let files: string[];
  try {
    files = await readdir(folder);
  } catch (error) {
    if (isMissingFile(error)) return null;
    throw error;
  }
  let newest: number | null = null;
  for (const file of files) {
    if (!file.endsWith(PICTURE_EXTENSION)) continue;
    const at = (await stat(join(folder, file))).mtimeMs;
    if (newest === null || at > newest) newest = at;
  }
  return newest;
}

// The command that compares a reference, as the finding names it.
const run = (name: string): string =>
  'run "beside ' + name + '" and read the pictures';

// The place of a reference's finding: its folder, which is the name an accept entry's where takes.
const referencePlace = (name: string): string => REFS_DIR + '/' + name;

// What the finding says of a reference that is not current, after its place: the state, and the command that compares it.
const DETAIL: Readonly<
  Record<Exclude<Comparison, 'current'>, (name: string) => string>
> = {
  missing: (name) =>
    'the reference was captured and the page was never put beside it: ' +
    run(name),
  stale: (name) =>
    'the reference was captured again after the page was put beside it: ' +
    run(name),
};

/**
 * The WARN findings of the project's references: one for each reference that is not compared with the page (see
 * comparisonOf). A reference with no capture time when it is read (removed since) is left out.
 */
export async function referenceFindings(
  projectDir: string,
): Promise<Finding[]> {
  const findings: Finding[] = [];
  for (const name of await listReferences(projectDir)) {
    const capturedAt = await modifiedAt(
      join(projectDir, REFS_DIR, name, CAPTURE_FILE),
    );
    if (capturedAt === null) continue;
    const comparedAt = await newestPictureAt(
      join(projectDir, BESIDE_DIR, name),
    );
    const state = comparisonOf(capturedAt, comparedAt);
    if (state === 'current') continue;
    findings.push(
      createFinding(
        'WARN',
        REFERENCE_NOT_COMPARED,
        referencePlace(name),
        DETAIL[state](name),
      ),
    );
  }
  return findings;
}

/** The stage of the gate that reads the references: prints its findings, judged by the accept list, and exits 0. */
export async function runBesideCheck(
  argv: readonly string[],
  io: CommandIo = consoleIo,
): Promise<ExitCode> {
  const projectDir = projectDirOf(parseFlags(argv, FLAGS, USAGE));
  const findings = applyAccepted(
    await referenceFindings(projectDir),
    await readAccept(projectDir),
  );
  await printFindings(io, findings, projectDir);
  return EXIT_OK;
}
