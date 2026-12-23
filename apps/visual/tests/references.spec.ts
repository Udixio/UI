import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { frameworks, type Framework } from './frameworks';
import { knownDifferences } from './known-differences';
import { referenceOf } from './references';
import { scenes } from './scenes';
import { states } from './states';

const directory = fileURLToPath(new URL('../references/', import.meta.url));

const imagesOf = (scene: string) => [
  'light',
  'dark',
  'rtl',
  ...states
    .filter((state) => state.scene === scene)
    .flatMap(({ name }) => [name, `${name}-dark`]),
];

const pathsOf = (framework: Framework, scene: string) =>
  imagesOf(scene).map((image) => join(...referenceOf(framework, scene, image)));

test.beforeEach(() => {
  test.skip(
    test.info().project.name !== 'react' ||
      test.info().config.updateSnapshots !== 'none',
    'The files are read once, and not while they are written',
  );
});

test('every reference image is the one of a test', () => {
  const expected = new Set(
    frameworks.flatMap((framework) =>
      scenes.flatMap((scene) => pathsOf(framework, scene)),
    ),
  );
  const unused = readdirSync(directory, { recursive: true, encoding: 'utf8' })
    .filter((path) => path.endsWith('.png'))
    .filter((path) => !expected.has(path));
  expect(unused, 'Delete these images').toEqual([]);
});

test('every state is the one of an example', () => {
  const unknown = states.filter(({ scene }) => !scenes.includes(scene));
  expect(unknown).toEqual([]);
});

for (const framework of frameworks) {
  for (const scene of Object.keys(knownDifferences[framework] ?? {})) {
    test(`${framework} still differs from React in ${scene}`, () => {
      const read = (path: string) =>
        existsSync(join(directory, path))
          ? readFileSync(join(directory, path)).toString('base64')
          : undefined;
      const own = pathsOf(framework, scene).map(read);
      const shared = pathsOf('react', scene).map(read);
      expect(
        own,
        'It looks like React now: remove its entry from known-differences.ts, and its images',
      ).not.toEqual(shared);
    });
  }
}
