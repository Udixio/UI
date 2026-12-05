import { afterEach, describe, expect, it } from 'vitest';
import { UsageError } from './args';
import { COMMANDS, dispatch } from './dispatch';
import { EXIT_INFRASTRUCTURE, EXIT_OK, EXIT_USAGE } from './exit-codes';
import {
  DOCS_URL_ENV,
  PUBLIC_DOCS_URL,
  docsBase,
  docsPageUrl,
  runDocs,
} from './docs';
import { recordIo } from './test-support/command-io';
import { startTestServer, type TestServer } from './test-support/page-server';
import { makeProject, type TestProject } from './test-support/project';

let server: TestServer | null = null;
let project: TestProject | null = null;
afterEach(async () => {
  await server?.close();
  await project?.remove();
  server = null;
  project = null;
});

describe('docsPageUrl', () => {
  it('adds .md to a page path, and keeps a path that already names a mirrored file', () => {
    const base = 'https://docs.example';
    expect(docsPageUrl(base, 'theme/colors')).toBe(base + '/theme/colors.md');
    expect(docsPageUrl(base, '/components/tabs.svelte/')).toBe(
      base + '/components/tabs.svelte.md',
    );
    expect(docsPageUrl(base, 'llms.txt')).toBe(base + '/llms.txt');
    expect(docsPageUrl(base, 'motion/glossary.md')).toBe(
      base + '/motion/glossary.md',
    );
    expect(docsPageUrl(base, 'motion-manifest.json')).toBe(
      base + '/motion-manifest.json',
    );
  });
});

describe('docsBase', () => {
  it('is the environment, else the docsUrl of design.json, else the public site, without a trailing slash', async () => {
    project = await makeProject({
      '.udixio/design.json': JSON.stringify({
        docsUrl: 'http://localhost:4321/',
      }),
    });
    expect(
      await docsBase(project.dir, { [DOCS_URL_ENV]: 'http://env.example//' }),
    ).toBe('http://env.example');
    expect(await docsBase(project.dir, {})).toBe('http://localhost:4321');
    const bare = await makeProject();
    try {
      expect(await docsBase(bare.dir, {})).toBe(PUBLIC_DOCS_URL);
    } finally {
      await bare.remove();
    }
  });

  it('names the site that apps/doc sets as its own', () => {
    expect(PUBLIC_DOCS_URL).toBe('https://ui.udixio.fr');
  });
});

describe('runDocs', () => {
  async function serveDocs(): Promise<string[]> {
    server = await startTestServer({
      '/theme/colors.md': {
        type: 'text/markdown',
        body: '# Colors\n\nUse tokens.\n',
      },
      '/llms.txt': { type: 'text/plain', body: 'Udixio docs index\n' },
    });
    project = await makeProject({
      '.udixio/design.json': JSON.stringify({ docsUrl: server.origin }),
    });
    return ['--project', project.dir];
  }

  it('prints the markdown of the page', async () => {
    const flags = await serveDocs();
    const io = recordIo();
    expect(await runDocs(['theme/colors', ...flags], io)).toBe(EXIT_OK);
    expect(io.out).toEqual(['# Colors\n\nUse tokens.']);
  });

  it('prints a mirrored file as it is', async () => {
    const flags = await serveDocs();
    const io = recordIo();
    await runDocs(['llms.txt', ...flags], io);
    expect(io.out).toEqual(['Udixio docs index']);
  });

  it('exits 2 for a page that does not exist and for a missing path', async () => {
    const flags = await serveDocs();
    const missing = recordIo();
    expect(
      await dispatch(['docs', 'theme/nope', ...flags], {
        ...missing,
        commands: COMMANDS,
      }),
    ).toBe(EXIT_USAGE);
    expect(missing.err.join('\n')).toMatch(
      /no docs page at .*\/theme\/nope\.md/,
    );
    await expect(runDocs([...flags], recordIo())).rejects.toBeInstanceOf(
      UsageError,
    );
  });

  it('exits 3 when the documentation cannot be reached', async () => {
    project = await makeProject({
      '.udixio/design.json': JSON.stringify({ docsUrl: 'http://127.0.0.1:1' }),
    });
    const io = recordIo();
    expect(
      await dispatch(['docs', 'llms.txt', '--project', project.dir], {
        ...io,
        commands: COMMANDS,
      }),
    ).toBe(EXIT_INFRASTRUCTURE);
    expect(io.err.join('\n')).toMatch(/docs could not run/);
  });
});
