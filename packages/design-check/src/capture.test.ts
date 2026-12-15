// The captures of a served page in a real browser: a phone capture has the pointer a phone has, as the probe reads it at a
// phone width (project-page.ts), and a desktop capture keeps its fine one.
import { join } from 'node:path';
import { afterEach, expect, it } from 'vitest';
import { captureRun } from './capture';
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

it(
  'takes a phone capture with a coarse pointer and a desktop capture with a fine one',
  async () => {
    server = await startTestServer({
      '/': '<!doctype html><body><main>Hello</main></body>',
    });
    project = await makeProject();
    const pointers: Record<string, boolean> = {};
    await captureRun({
      url: server.origin,
      outDir: join(project.dir, 'shots'),
      captures: ['desktop-light', 'mobile-light'],
      afterCapture: async ({ page, capture }) => {
        pointers[capture.name] = await page.evaluate(
          () => matchMedia('(pointer: coarse)').matches,
        );
        return [];
      },
    });
    expect(pointers).toEqual({ 'desktop-light': false, 'mobile-light': true });
  },
  TIMEOUT_MS,
);
