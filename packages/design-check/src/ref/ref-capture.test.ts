// captureReference replaces the folder of its name whole, and sweeps the staging folders that earlier runs of the name left
// behind. A run that fails leaves the folder of the earlier run as it was. The folders of other names are left alone.
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { makeProject, type TestProject } from '../test-support/project';
import { startSite, type Site } from '../test-support/site';
import { captureReference } from './ref-capture';

const TIMEOUT_MS = 240000;
const PAGE =
  '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Reference</title></head><body><main><section style="height:300px"><h2>Heading</h2></section></main></body></html>';

let project: TestProject | null = null;
let site: Site | null = null;
afterEach(async () => {
  await project?.remove();
  await site?.close();
  project = null;
  site = null;
});

describe('captureReference', () => {
  it(
    'replaces the folder of an earlier run of its name, and sweeps the staging folders of that name only',
    async () => {
      site = await startSite({ '/': PAGE });
      project = await makeProject({
        '.udixio/refs/site/old-capture.json': 'an earlier run',
        '.udixio/refs/.site.left-behind/partial.png': 'a run that stopped',
        '.udixio/refs/.site-old.kept/theirs.png': 'a run of another name',
      });
      const refs = join(project.dir, '.udixio/refs');
      await captureReference({
        url: site.origin + '/',
        name: 'site',
        projectDir: project.dir,
      });
      expect((await readdir(refs)).sort()).toEqual(['.site-old.kept', 'site']);
      const captured = await readdir(join(refs, 'site'));
      expect(captured).toContain('capture.json');
      expect(captured).not.toContain('old-capture.json');
    },
    TIMEOUT_MS,
  );

  it(
    'leaves the folder of the earlier run as it was when the run fails, and removes its own staging folder',
    async () => {
      site = await startSite({ '/': PAGE });
      project = await makeProject({
        '.udixio/refs/site/old-capture.json': 'an earlier run',
      });
      const refs = join(project.dir, '.udixio/refs');
      await expect(
        captureReference({
          url: site.origin + '/missing',
          name: 'site',
          projectDir: project.dir,
        }),
      ).rejects.toThrow(/answers with HTTP 404/);
      expect(await readdir(refs)).toEqual(['site']);
      expect(await readdir(join(refs, 'site'))).toEqual(['old-capture.json']);
    },
    TIMEOUT_MS,
  );
});
