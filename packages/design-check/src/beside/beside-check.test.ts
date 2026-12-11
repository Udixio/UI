import { utimes } from 'node:fs/promises';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { UsageError } from '../args';
import { EXIT_OK } from '../exit-codes';
import { recordIo } from '../test-support/command-io';
import { makeProject, type TestProject } from '../test-support/project';
import {
  comparisonOf,
  REFERENCE_NOT_COMPARED,
  referenceFindings,
  runBesideCheck,
} from './beside-check';

const REFS = '.udixio/refs';
const BESIDE = '.udixio/beside';

let project: TestProject | undefined;

afterEach(async () => {
  await project?.remove();
  project = undefined;
});

// Sets the modification time of a file of the project, in seconds since the epoch.
async function setTime(dir: string, file: string, seconds: number) {
  await utimes(join(dir, file), seconds, seconds);
}

describe('comparisonOf', () => {
  it('is missing when the page was never put beside the reference', () => {
    expect(comparisonOf(100, null)).toBe('missing');
  });

  it('is stale when the reference was captured after the picture beside the page', () => {
    expect(comparisonOf(100, 99)).toBe('stale');
  });

  it('is current when the picture beside the page is as new as the capture or newer', () => {
    expect(comparisonOf(100, 100)).toBe('current');
    expect(comparisonOf(100, 150)).toBe('current');
  });
});

describe('referenceFindings', () => {
  it('is one WARN for each reference the page was not put beside, or was put beside before its capture', async () => {
    project = await makeProject({
      [REFS + '/captured/capture.json']: '{}',
      [REFS + '/stale/capture.json']: '{}',
      [REFS + '/current/capture.json']: '{}',
      [BESIDE + '/stale/first-screen-1440.png']: 'picture',
      [BESIDE + '/current/first-screen-1440.png']: 'picture',
    });
    await setTime(project.dir, REFS + '/captured/capture.json', 1000);
    await setTime(project.dir, REFS + '/stale/capture.json', 2000);
    await setTime(project.dir, BESIDE + '/stale/first-screen-1440.png', 1000);
    await setTime(project.dir, REFS + '/current/capture.json', 1000);
    await setTime(project.dir, BESIDE + '/current/first-screen-1440.png', 2000);

    expect(await referenceFindings(project.dir)).toEqual([
      {
        level: 'WARN',
        kind: REFERENCE_NOT_COMPARED,
        message:
          '.udixio/refs/captured: the reference was captured and the page was never put beside it: run "beside captured" and read the pictures',
      },
      {
        level: 'WARN',
        kind: REFERENCE_NOT_COMPARED,
        message:
          '.udixio/refs/stale: the reference was captured again after the page was put beside it: run "beside stale" and read the pictures',
      },
    ]);
  });

  it('counts a section picture beside the page as a comparison, as a first screen is', async () => {
    project = await makeProject({
      [REFS + '/a/capture.json']: '{}',
      [BESIDE + '/a/section-2-block-01-1440.png']: 'picture',
    });
    await setTime(project.dir, REFS + '/a/capture.json', 1000);
    await setTime(project.dir, BESIDE + '/a/section-2-block-01-1440.png', 2000);

    expect(await referenceFindings(project.dir)).toEqual([]);
  });

  it('is stale when every picture beside the page is older than the capture, whichever they are', async () => {
    project = await makeProject({
      [REFS + '/a/capture.json']: '{}',
      [BESIDE + '/a/first-screen-1440.png']: 'picture',
      [BESIDE + '/a/section-2-block-01-1440.png']: 'picture',
    });
    await setTime(project.dir, REFS + '/a/capture.json', 3000);
    await setTime(project.dir, BESIDE + '/a/first-screen-1440.png', 1000);
    await setTime(project.dir, BESIDE + '/a/section-2-block-01-1440.png', 2000);

    expect(await referenceFindings(project.dir)).toEqual([
      {
        level: 'WARN',
        kind: REFERENCE_NOT_COMPARED,
        message:
          '.udixio/refs/a: the reference was captured again after the page was put beside it: run "beside a" and read the pictures',
      },
    ]);
  });

  it('does not count a file that is no picture as a comparison', async () => {
    project = await makeProject({
      [REFS + '/a/capture.json']: '{}',
      [BESIDE + '/a/notes.txt']: 'notes',
    });
    await setTime(project.dir, REFS + '/a/capture.json', 1000);
    await setTime(project.dir, BESIDE + '/a/notes.txt', 2000);

    expect(await referenceFindings(project.dir)).toEqual([
      {
        level: 'WARN',
        kind: REFERENCE_NOT_COMPARED,
        message:
          '.udixio/refs/a: the reference was captured and the page was never put beside it: run "beside a" and read the pictures',
      },
    ]);
  });

  it('is empty for a project with no reference', async () => {
    project = await makeProject({});
    expect(await referenceFindings(project.dir)).toEqual([]);
  });
});

describe('runBesideCheck', () => {
  it('prints the findings of the references, and exits 0: the gate reads them as warnings', async () => {
    project = await makeProject({ [REFS + '/a/capture.json']: '{}' });
    const io = recordIo();
    expect(await runBesideCheck(['--project', project.dir], io)).toBe(EXIT_OK);
    expect(io.found.map(({ level, kind }) => [level, kind])).toEqual([
      ['WARN', REFERENCE_NOT_COMPARED],
    ]);
  });

  it('takes a finding the accept list of the project accepts as an accepted INFO, with its reason', async () => {
    project = await makeProject({
      [REFS + '/alpha/capture.json']: '{}',
      '.udixio/design.json': JSON.stringify({
        accept: [
          {
            kind: REFERENCE_NOT_COMPARED,
            where: 'alpha',
            reason: 'the references are kept for the copy only',
          },
        ],
      }),
    });
    const io = recordIo();
    expect(await runBesideCheck(['--project', project.dir], io)).toBe(EXIT_OK);
    expect(io.found).toHaveLength(1);
    expect(io.found[0]).toMatchObject({ level: 'INFO', kind: 'accepted' });
    expect(io.found[0].message).toBe(
      'reference-not-compared .udixio/refs/alpha: the references are kept for the copy only',
    );
  });

  it('accepts the reference its where names, and judges the others: two references, one accepted', async () => {
    project = await makeProject({
      [REFS + '/alpha/capture.json']: '{}',
      [REFS + '/beta/capture.json']: '{}',
      '.udixio/design.json': JSON.stringify({
        accept: [
          {
            kind: REFERENCE_NOT_COMPARED,
            where: 'alpha',
            reason: 'the alpha reference is kept for the copy only',
          },
        ],
      }),
    });
    const io = recordIo();
    expect(await runBesideCheck(['--project', project.dir], io)).toBe(EXIT_OK);
    expect(
      io.found.map(({ level, kind, message }) => ({ level, kind, message })),
    ).toEqual([
      {
        level: 'INFO',
        kind: 'accepted',
        message:
          'reference-not-compared .udixio/refs/alpha: the alpha reference is kept for the copy only',
      },
      {
        level: 'WARN',
        kind: REFERENCE_NOT_COMPARED,
        message:
          '.udixio/refs/beta: the reference was captured and the page was never put beside it: run "beside beta" and read the pictures',
      },
    ]);
  });

  it('refuses an argument it does not know', async () => {
    await expect(runBesideCheck(['--wat'], recordIo())).rejects.toBeInstanceOf(
      UsageError,
    );
  });
});
