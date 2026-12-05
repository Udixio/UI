import { afterEach, describe, expect, it } from 'vitest';
import { parseDesignConfig, readDesignConfig } from './design-config';
import { makeProject, type TestProject } from './test-support/project';

let project: TestProject | null = null;
afterEach(async () => {
  await project?.remove();
  project = null;
});

describe('parseDesignConfig', () => {
  it('keeps the fields it knows', () => {
    expect(
      parseDesignConfig({
        url: 'http://localhost:3000',
        command: 'npm start -- --port {port}',
        port: 4000,
        paths: ['/', '/pricing'],
        docsUrl: 'http://localhost:4321',
        other: 1,
      }),
    ).toEqual({
      url: 'http://localhost:3000',
      command: 'npm start -- --port {port}',
      port: 4000,
      paths: ['/', '/pricing'],
      docsUrl: 'http://localhost:4321',
    });
  });

  it('reads "serve" as the command, the command winning when both are given', () => {
    expect(parseDesignConfig({ serve: 'run {port}' })).toEqual({
      command: 'run {port}',
    });
    expect(parseDesignConfig({ serve: 'a', command: 'b' })).toEqual({
      command: 'b',
    });
  });

  it('refuses what is not an object, and fields of the wrong kind', () => {
    expect(() => parseDesignConfig([])).toThrow(/must hold a JSON object/);
    expect(() => parseDesignConfig({ url: 3 })).toThrow(
      /"url" must be a non-empty string/,
    );
    expect(() => parseDesignConfig({ port: 0 })).toThrow(
      /"port" must be a whole number/,
    );
    expect(() => parseDesignConfig({ paths: ['pricing'] })).toThrow(
      /"paths" must be a list of paths that start with "\/"/,
    );
    expect(() => parseDesignConfig({ paths: [] })).toThrow(/"paths"/);
  });
});

describe('readDesignConfig', () => {
  it('is empty when the project has no file', async () => {
    project = await makeProject();
    expect(await readDesignConfig(project.dir)).toEqual({});
  });

  it('reads .udixio/design.json', async () => {
    project = await makeProject({
      '.udixio/design.json': JSON.stringify({ port: 5174, paths: ['/a'] }),
    });
    expect(await readDesignConfig(project.dir)).toEqual({
      port: 5174,
      paths: ['/a'],
    });
  });

  it('names the file when it is not valid JSON', async () => {
    project = await makeProject({ '.udixio/design.json': '{ nope' });
    await expect(readDesignConfig(project.dir)).rejects.toThrow(
      /\.udixio\/design\.json is not valid JSON/,
    );
  });
});
