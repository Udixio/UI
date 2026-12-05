import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { readManifest } from './manifest';

const created: string[] = [];

/** A project folder with this package.json text, or with none when the text is null. */
async function projectWith(packageJson: string | null): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'manifest-'));
  created.push(dir);
  if (packageJson !== null)
    await writeFile(join(dir, 'package.json'), packageJson);
  return dir;
}

afterEach(async () => {
  await Promise.all(
    created.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

describe('readManifest', () => {
  it('reads the package.json of the project', async () => {
    const dir = await projectWith('{"dependencies":{"react":"19"}}');
    expect(await readManifest(dir)).toEqual({ dependencies: { react: '19' } });
  });

  it('is null when the project has no package.json', async () => {
    expect(await readManifest(await projectWith(null))).toBeNull();
  });

  it('is null when the package.json is not JSON', async () => {
    expect(
      await readManifest(await projectWith('{ "dependencies": ')),
    ).toBeNull();
  });
});
