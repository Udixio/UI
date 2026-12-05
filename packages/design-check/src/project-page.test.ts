// The page session against a real server and browser: the viewport of a width, the touch of a phone, the dark scheme asked
// both ways, the reduced-motion preference, the scale, the path and the findings of the page itself.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { BROWSER_ENV } from './browser';
import { withProjectPage, type ProjectPageOptions } from './project-page';
import { withNoBrowser } from './test-support/browser';
import { startTestServer, type TestServer } from './test-support/page-server';
import { makeProject, type TestProject } from './test-support/project';

const TIMEOUT_MS = 120000;

let server: TestServer | null = null;
let project: TestProject | null = null;
afterEach(async () => {
  await server?.close();
  await project?.remove();
  server = null;
  project = null;
});

const PAGE = '<!doctype html><body><main>Hello</main></body>';

// Runs callback on a page served at "/" (and "/other" with other text) in a session with the options.
async function session<T>(
  options: Omit<ProjectPageOptions, 'projectDir' | 'url'>,
  callback: Parameters<typeof withProjectPage<T>>[1],
  pages: Record<string, string> = { '/': PAGE },
) {
  server = await startTestServer(pages);
  project = await makeProject();
  return withProjectPage(
    { ...options, projectDir: project.dir, url: server.origin },
    callback,
  );
}

describe('withProjectPage', () => {
  it(
    'opens the page at the viewport of the width, with the probe installed before the page runs',
    async () => {
      const { value, findings } = await session(
        { width: 1024 },
        async ({ page, viewport }) => ({
          viewport,
          inner: await page.evaluate(() => [innerWidth, innerHeight]),
          probe: await page.evaluate(
            () => typeof (window as { __probe?: unknown }).__probe,
          ),
        }),
      );
      expect(value.viewport).toEqual({ width: 1024, height: 768 });
      expect(value.inner).toEqual([1024, 768]);
      expect(value.probe).toBe('object');
      expect(findings).toEqual([]);
    },
    TIMEOUT_MS,
  );

  it(
    'gives a phone width a coarse pointer, and a desktop width its fine one',
    async () => {
      const pointer = ({ page }: { page: import('playwright-core').Page }) =>
        page.evaluate(() => ({
          coarse: matchMedia('(pointer: coarse)').matches,
          fine: matchMedia('(pointer: fine)').matches,
        }));
      expect((await session({ width: 390 }, pointer)).value).toEqual({
        coarse: true,
        fine: false,
      });
      await server?.close();
      await project?.remove();
      expect((await session({ width: 1440 }, pointer)).value).toEqual({
        coarse: false,
        fine: true,
      });
    },
    TIMEOUT_MS,
  );

  it(
    'asks for the dark scheme both ways at once: the dark class on the root and prefers-color-scheme',
    async () => {
      const read = ({ page }: { page: import('playwright-core').Page }) =>
        page.evaluate(() => ({
          className: document.documentElement.classList.contains('dark'),
          media: matchMedia('(prefers-color-scheme: dark)').matches,
        }));
      expect((await session({ dark: true }, read)).value).toEqual({
        className: true,
        media: true,
      });
      await server?.close();
      await project?.remove();
      expect((await session({}, read)).value).toEqual({
        className: false,
        media: false,
      });
    },
    TIMEOUT_MS,
  );

  it(
    'emulates reduced motion and the device pixel ratio when asked',
    async () => {
      const { value } = await session({ reduced: true, scale: 2 }, ({ page }) =>
        page.evaluate(() => ({
          reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
          ratio: devicePixelRatio,
        })),
      );
      expect(value).toEqual({ reduced: true, ratio: 2 });
    },
    TIMEOUT_MS,
  );

  it(
    'loads the path it is given',
    async () => {
      const { value } = await session(
        { path: '/other' },
        ({ page }) => page.evaluate(() => document.body.innerText),
        { '/': PAGE, '/other': '<!doctype html><body>Other page</body>' },
      );
      expect(value).toBe('Other page');
    },
    TIMEOUT_MS,
  );

  it(
    'reports a console error, an exception and a page with no visible text as FAIL findings',
    async () => {
      const { findings } = await session({}, async () => undefined, {
        '/': "<!doctype html><body><script>console.error('first'); setTimeout(() => { throw new Error('second') })</script></body>",
      });
      expect(findings).toContainEqual({
        level: 'FAIL',
        kind: 'console-error',
        message: 'page: first',
      });
      expect(findings).toContainEqual({
        level: 'FAIL',
        kind: 'console-error',
        message: 'page: second',
      });
      expect(findings).toContainEqual({
        level: 'FAIL',
        kind: 'blank-page',
        message: 'page: the page has no visible text',
      });
    },
    TIMEOUT_MS,
  );

  it("finds the browser before it starts the project's server, and names it when there is none", async () => {
    const fixture = await makeProject({
      'server.js': [
        "const fs = require('node:fs');",
        "fs.appendFileSync('starts.log', 'started\\n');",
        "const http = require('node:http');",
        'const port = Number(process.argv[process.argv.length - 1]);',
        "http.createServer((_, response) => response.end('served')).listen(port);",
      ].join('\n'),
    });
    project = fixture;
    await expect(
      withNoBrowser(BROWSER_ENV, () =>
        withProjectPage(
          {
            projectDir: fixture.dir,
            config: { command: 'node server.js {port}' },
          },
          async () => undefined,
        ),
      ),
    ).rejects.toThrow(BROWSER_ENV);
    await expect(
      readFile(join(fixture.dir, 'starts.log'), 'utf8'),
    ).rejects.toThrow(/ENOENT/);
  });

  it(
    'reads a page whose network never goes idle as it is after its load, and says so with an INFO',
    async () => {
      const { value, findings } = await session(
        {},
        ({ page }) => page.evaluate(() => document.body.innerText),
        {
          '/': '<!doctype html><body><main>Hello</main><script>setInterval(() => fetch("/poll").catch(() => undefined), 100)</script></body>',
          '/poll': 'ok',
        },
      );
      expect(value).toBe('Hello');
      expect(findings).toContainEqual(
        expect.objectContaining({ level: 'INFO', kind: 'network-busy' }),
      );
    },
    TIMEOUT_MS,
  );

  it('serves nothing and says so when there is neither --url nor a server to start', async () => {
    project = await makeProject({ 'package.json': '{}' });
    await expect(
      withProjectPage({ projectDir: project.dir }, async () => undefined),
    ).rejects.toThrow(/pass --url/);
  });
});
