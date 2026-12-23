import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stableProjects } from './stable-projects.mjs';

test('keeps the public packages with a stable version', () => {
  assert.deepEqual(
    stableProjects([
      { name: '@udixio/ui-react', version: '6.0.0' },
      { name: 'ui-angular', version: '1.0.0', private: false },
    ]),
    ['@udixio/ui-react', 'ui-angular'],
  );
});

test('leaves out prereleases, private packages and missing versions', () => {
  assert.deepEqual(
    stableProjects([
      { name: 'ui-svelte', version: '0.1.1-next.9' },
      { name: '@udixio/design-check', version: '0.0.1', private: true },
      { name: 'no-version' },
      { name: '@udixio/core', version: '1.0.0' },
    ]),
    ['@udixio/core'],
  );
});

test('gives the npm names, which differ from the names of the projects', () => {
  const packages = [
    {
      name: 'ui-angular',
      packageName: '@udixio/ui-angular',
      version: '1.0.0',
    },
    {
      name: '@udixio/core',
      packageName: '@udixio/core',
      version: '1.0.0-next.1',
    },
  ];
  assert.deepEqual(stableProjects(packages), ['ui-angular']);
  assert.deepEqual(stableProjects(packages, 'packageName'), [
    '@udixio/ui-angular',
  ]);
});
