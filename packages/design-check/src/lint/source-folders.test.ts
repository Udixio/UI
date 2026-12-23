import { afterEach, describe, expect, it } from 'vitest';
import { makeProject, type TestProject } from '../test-support/project';
import { sourceFolderCandidates } from './source-folders';

let project: TestProject | null = null;
afterEach(async () => {
  await project?.remove();
  project = null;
});

describe('sourceFolderCandidates', () => {
  it('is src when the project has no tsconfig.json', async () => {
    project = await makeProject({ 'package.json': '{}' });
    expect(await sourceFolderCandidates(project.dir)).toEqual(['src']);
  });

  it('takes the folders before the first glob of each include, and leaves out the patterns that name none', async () => {
    project = await makeProject({
      'tsconfig.json': JSON.stringify({
        include: [
          './app/**/*',
          'lib/index.ts',
          'src/components/*.tsx',
          '*.ts',
          '../outside',
          '/abs/dir',
        ],
      }),
    });
    expect(await sourceFolderCandidates(project.dir)).toEqual([
      'app',
      'lib/index.ts',
      'src/components',
    ]);
  });

  it('reads a tsconfig.json with comments and trailing commas', async () => {
    project = await makeProject({
      'tsconfig.json': '{\n  // the sources\n  "include": ["web/**/*",],\n}\n',
    });
    expect(await sourceFolderCandidates(project.dir)).toEqual(['web']);
  });

  it('is src when the include names no folder', async () => {
    project = await makeProject({
      'tsconfig.json': JSON.stringify({ include: ['*.ts'] }),
    });
    expect(await sourceFolderCandidates(project.dir)).toEqual(['src']);
  });
});
