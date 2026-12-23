import { afterEach, describe, expect, it } from 'vitest';
import {
  parseDesignConfig,
  readAccept,
  readDesignConfig,
  AGREED_PLACEHOLDER,
  REASON_PLACEHOLDER,
  USER_AGREED_KINDS,
} from './design-config';
import { makeProject, type TestProject } from './test-support/project';
import { FIRST_SCREEN_VIEW_KIND, VIEWS_ALIKE_KIND } from './finding';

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
    expect(
      parseDesignConfig({ serve: 'run {port}', command: 'run {port} --host' }),
    ).toEqual({ command: 'run {port} --host' });
  });

  it('refuses a command that does not say where the port goes, unless the port is given', () => {
    expect(() => parseDesignConfig({ command: 'npm run dev' })).toThrow(
      /"command" must contain \{port\} unless "port" is set/,
    );
    expect(parseDesignConfig({ command: 'npm run dev', port: 5173 })).toEqual({
      command: 'npm run dev',
      port: 5173,
    });
  });

  it('refuses a url or a docsUrl that is not an http or https URL', () => {
    expect(() => parseDesignConfig({ url: 'file:///etc' })).toThrow(
      /"url" must be an http or https URL/,
    );
    expect(() => parseDesignConfig({ docsUrl: 'ftp://docs.example' })).toThrow(
      /"docsUrl" must be an http or https URL/,
    );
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

describe('parseDesignConfig: accept', () => {
  it('keeps each accepted finding: its kind, its place when given, and its reason', () => {
    expect(
      parseDesignConfig({
        accept: [
          {
            kind: 'overlapping-control',
            where: 'Pause',
            reason: 'on the field',
          },
          { kind: 'theme-error-like', reason: 'the brand red' },
        ],
      }),
    ).toEqual({
      accept: [
        { kind: 'overlapping-control', where: 'Pause', reason: 'on the field' },
        { kind: 'theme-error-like', reason: 'the brand red' },
      ],
    });
  });

  it('refuses an entry without a reason, or with an empty one: the reason is what makes it an acceptance', () => {
    expect(() =>
      parseDesignConfig({ accept: [{ kind: 'wrapped-label' }] }),
    ).toThrow(/accept\[0\] needs a "reason"/);
    expect(() =>
      parseDesignConfig({ accept: [{ kind: 'x', reason: '  ' }] }),
    ).toThrow(/accept\[0\] needs a "reason"/);
  });

  it('refuses an entry without a kind, and a place that is empty or not a string', () => {
    expect(() => parseDesignConfig({ accept: [{ reason: 'why' }] })).toThrow(
      /accept\[0\] needs a "kind"/,
    );
    expect(() =>
      parseDesignConfig({ accept: [{ kind: 'x', where: '', reason: 'why' }] }),
    ).toThrow(/accept\[0\] "where" must be a non-empty string/);
    expect(() =>
      parseDesignConfig({ accept: [{ kind: 'x', where: 3, reason: 'why' }] }),
    ).toThrow(/accept\[0\] "where" must be a non-empty string/);
  });

  it('refuses a misspelt field, which would otherwise widen the entry to every place of its kind', () => {
    expect(() =>
      parseDesignConfig({
        accept: [{ kind: 'x', wher: 'Pause', reason: 'why' }],
      }),
    ).toThrow(/accept\[0\] has an unknown field "wher"/);
  });

  it('refuses what is not a list of entries', () => {
    expect(() => parseDesignConfig({ accept: 'x' })).toThrow(
      /"accept" must be a list/,
    );
    expect(() => parseDesignConfig({ accept: [['x']] })).toThrow(
      /accept\[0\] must be an object/,
    );
  });

  it('refuses the placeholder of the accept entry the tool prints, as its reason', () => {
    expect(() =>
      parseDesignConfig({
        accept: [{ kind: 'wrapped-label', reason: '<reason>' }],
      }),
    ).toThrow(/accept\[0\] needs a "reason"/);
  });

  it('reads nothing when the file has no accept list', async () => {
    project = await makeProject({
      '.udixio/design.json': JSON.stringify({ port: 5174 }),
    });
    expect(await readAccept(project.dir)).toEqual([]);
  });

  it('reads the accept list of the project file', async () => {
    project = await makeProject({
      '.udixio/design.json': JSON.stringify({
        accept: [
          { kind: 'long-heading', where: 'Hero', reason: 'a long title' },
        ],
      }),
    });
    expect(await readAccept(project.dir)).toEqual([
      { kind: 'long-heading', where: 'Hero', reason: 'a long title' },
    ]);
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

it('keeps the agreed words of an entry, whatever its kind', () => {
  expect(
    parseDesignConfig({
      accept: [
        {
          kind: 'views-alike',
          reason: 'a list of data cards',
          agreed: 'yes, in the review',
        },
        {
          kind: 'long-heading',
          reason: 'titles run long',
          agreed: 'yes, on the call',
        },
      ],
    }).accept,
  ).toEqual([
    {
      kind: 'views-alike',
      reason: 'a list of data cards',
      agreed: 'yes, in the review',
    },
    {
      kind: 'long-heading',
      reason: 'titles run long',
      agreed: 'yes, on the call',
    },
  ]);
});

it('refuses a kind only the user accepts when it has no agreed words', () => {
  expect(() =>
    parseDesignConfig({
      accept: [{ kind: 'first-screen-view-small', reason: 'why' }],
    }),
  ).toThrow(
    '.udixio/design.json: accept[0] accepts "first-screen-view-small", which only the user accepts: show them the page and write what they said in "agreed"',
  );
});

it('refuses the placeholder of the agreed words, and blank ones, on any kind', () => {
  expect(() =>
    parseDesignConfig({
      accept: [
        {
          kind: 'views-alike',
          reason: 'why',
          agreed: '<what the user said, and when>',
        },
      ],
    }),
  ).toThrow(
    /accept\[0\] needs an "agreed": write what the user said, and when, in place of <what the user said, and when>/,
  );
  expect(() =>
    parseDesignConfig({
      accept: [{ kind: 'views-alike', reason: 'why', agreed: '  ' }],
    }),
  ).toThrow(/accept\[0\] "agreed" must be a non-empty string/);
  expect(() =>
    parseDesignConfig({
      accept: [{ kind: 'long-heading', reason: 'why', agreed: '' }],
    }),
  ).toThrow(/accept\[0\] "agreed" must be a non-empty string/);
});

it('compares the placeholders of the agreed words and of the reason on their trimmed value', () => {
  expect(() =>
    parseDesignConfig({
      accept: [
        {
          kind: 'views-alike',
          reason: 'why',
          agreed: '  ' + AGREED_PLACEHOLDER + '  ',
        },
      ],
    }),
  ).toThrow(/accept\[0\] needs an "agreed"/);
  expect(() =>
    parseDesignConfig({
      accept: [
        { kind: 'long-heading', reason: ' ' + REASON_PLACEHOLDER + ' ' },
      ],
    }),
  ).toThrow(/accept\[0\] needs a "reason"/);
});

it('refuses an agreed that repeats the reason, both compared trimmed', () => {
  expect(() =>
    parseDesignConfig({
      accept: [
        { kind: 'views-alike', reason: 'the review', agreed: ' the review ' },
      ],
    }),
  ).toThrow(
    '.udixio/design.json: accept[0] "agreed" repeats the reason: write what the user said, and when',
  );
});

it('names agreed among the fields of a malformed accept list', () => {
  expect(() => parseDesignConfig({ accept: 'views-alike' })).toThrow(
    '"reason", "agreed" } entries',
  );
});

it('builds the kinds only the user accepts from the constants of their findings', () => {
  expect(USER_AGREED_KINDS).toEqual([VIEWS_ALIKE_KIND, FIRST_SCREEN_VIEW_KIND]);
});
