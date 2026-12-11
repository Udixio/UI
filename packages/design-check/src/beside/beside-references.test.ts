import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { UsageError } from '../args';
import type { OutlineEntry } from '../ref/outline';
import { makeProject, type TestProject } from '../test-support/project';
import {
  listReferences,
  missingBlockError,
  readReferenceFile,
  referenceBlocks,
  referenceNamed,
} from './beside-references';

const REFS = '.udixio/refs';

// An outline entry with the fields ref writes; only the index, the header flag and the heading are read here.
function entry(index: number, header: boolean, heading: string): OutlineEntry {
  return {
    index,
    header,
    tag: header ? 'header' : 'section',
    id: '',
    class: '',
    top: index * 100,
    height: 100,
    heading,
    textLength: heading.length,
  };
}

let project: TestProject | undefined;

afterEach(async () => {
  await project?.remove();
  project = undefined;
});

describe('listReferences', () => {
  it('lists the folders of .udixio/refs that hold a capture, sorted, and leaves out the staging folders of a run', async () => {
    project = await makeProject({
      [REFS + '/b/capture.json']: '{}',
      [REFS + '/a/capture.json']: '{}',
      [REFS + '/c/page-1440.png']: '',
      [REFS + '/.a.staging-1/capture.json']: '{}',
      [REFS + '/notes.txt']: 'not a folder',
    });
    expect(await listReferences(project.dir)).toEqual(['a', 'b']);
  });

  it('is empty when the project has no references yet', async () => {
    project = await makeProject({});
    expect(await listReferences(project.dir)).toEqual([]);
  });
});

describe('referenceNamed', () => {
  it('gives the reference a name names, with the folder ref wrote it into', async () => {
    project = await makeProject({ [REFS + '/a/capture.json']: '{}' });
    expect(await referenceNamed(project.dir, 'a')).toEqual({
      name: 'a',
      folder: join(project.dir, REFS, 'a'),
    });
  });

  it('refuses a name that is none of the references, and lists the references there are', async () => {
    project = await makeProject({
      [REFS + '/a/capture.json']: '{}',
      [REFS + '/b/capture.json']: '{}',
    });
    const attempt = referenceNamed(project.dir, 'zz');
    await expect(attempt).rejects.toBeInstanceOf(UsageError);
    await expect(attempt).rejects.toThrow(
      'no reference named "zz" in .udixio/refs: the references are a, b',
    );
  });

  it('says to run ref first when the project has no reference', async () => {
    project = await makeProject({});
    await expect(referenceNamed(project.dir, 'a')).rejects.toThrow(
      'no reference named "a" in .udixio/refs: run ref first, to capture one',
    );
  });

  it('refuses a path where a name is expected, whatever it resolves to', async () => {
    project = await makeProject({ [REFS + '/a/capture.json']: '{}' });
    await expect(referenceNamed(project.dir, '../a')).rejects.toBeInstanceOf(
      UsageError,
    );
    await expect(referenceNamed(project.dir, '.')).rejects.toBeInstanceOf(
      UsageError,
    );
  });
});

describe('referenceBlocks', () => {
  it('gives the blocks of the outline at the width that have a picture, with their headings', async () => {
    project = await makeProject({
      [REFS + '/a/capture.json']: '{}',
      [REFS + '/a/outline-1440.json']: JSON.stringify([
        entry(0, true, 'Reference'),
        entry(1, false, 'Alpha'),
        entry(2, false, 'Beta'),
      ]),
      [REFS + '/a/block-00-1440.png']: '',
      [REFS + '/a/block-02-1440.png']: '',
    });
    const reference = await referenceNamed(project.dir, 'a');
    expect(await referenceBlocks(reference, 1440)).toEqual([
      { index: 0, header: true, heading: 'Reference' },
      { index: 2, header: false, heading: 'Beta' },
    ]);
  });

  it('is empty at a width ref wrote no outline for', async () => {
    project = await makeProject({ [REFS + '/a/capture.json']: '{}' });
    const reference = await referenceNamed(project.dir, 'a');
    expect(await referenceBlocks(reference, 390)).toEqual([]);
  });
});

describe('readReferenceFile', () => {
  it('reads a file of the reference', async () => {
    project = await makeProject({
      [REFS + '/a/capture.json']: '{}',
      [REFS + '/a/page-390.png']: 'picture',
    });
    const reference = await referenceNamed(project.dir, 'a');
    expect(
      (await readReferenceFile(reference, 'page-390.png')).toString(),
    ).toBe('picture');
  });

  it('names the file a reference lacks, and says to capture it again', async () => {
    project = await makeProject({ [REFS + '/a/capture.json']: '{}' });
    const reference = await referenceNamed(project.dir, 'a');
    await expect(
      readReferenceFile(reference, 'first-screen-1440x900.png'),
    ).rejects.toThrow(
      'the reference "a" has no first-screen-1440x900.png: capture it again with ref',
    );
  });
});

describe('missingBlockError', () => {
  const reference = { name: 'a', folder: '/unused' };

  it('lists the blocks the reference has at the width, with their headings', () => {
    const error = missingBlockError(reference, 9, 1440, [
      { index: 0, header: true, heading: 'Reference' },
      { index: 2, header: false, heading: 'Beta' },
      { index: 3, header: false, heading: '' },
    ]);
    expect(error).toBeInstanceOf(UsageError);
    expect(error.message).toBe(
      'the reference "a" has no block 9 at 1440 px: its blocks at 1440 px are 00 (header: "Reference"), 02 (block: "Beta"), 03 (block)',
    );
  });

  it('says the reference has no block picture at the width when it has none', () => {
    expect(missingBlockError(reference, 1, 390, []).message).toBe(
      'the reference "a" has no block 1 at 390 px: it has no block picture at that width',
    );
  });
});
