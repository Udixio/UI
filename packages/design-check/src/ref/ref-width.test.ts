// The stills of a page too tall for Chromium to take a full-page screenshot of: the first screen and the outline are written,
// the full-page screenshots that Chromium refuses are skipped with an INFO finding each, and the run goes on.
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import type { Browser } from 'playwright-core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_WIDTH } from '../page-session';
import { launchBrowser } from '../test-support/browser';
import { makeProject, type TestProject } from '../test-support/project';
import { startSite, type Site } from '../test-support/site';
import { captureWidth } from './ref-width';

// A page whose one section is taller than Chromium takes a full-page screenshot of, in this browser: 400000 px.
const TALL_SECTION_PX = 400000;
const TIMEOUT_MS = 240000;
const TALL_PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Tall</title></head><body style="margin:0"><header style="height:64px"><nav><a href="#">Home</a></nav></header><main><section id="long" style="height:${TALL_SECTION_PX}px"><h2>Long section</h2></section></main></body></html>`;

describe('captureWidth of a page too tall for a full-page screenshot', () => {
  let browser: Browser;
  let site: Site | null = null;
  let project: TestProject | null = null;
  beforeEach(async () => {
    browser = await launchBrowser();
  });
  afterEach(async () => {
    await browser.close();
    await site?.close();
    await project?.remove();
    site = null;
    project = null;
  });

  it(
    'writes the first screen and the outline, skips the full-page screenshots, and goes on',
    async () => {
      site = await startSite({ '/': TALL_PAGE });
      project = await makeProject({});
      const outDir = join(project.dir, 'out');
      await mkdir(outDir);
      const captured = await captureWidth(browser, {
        url: site.origin + '/',
        outDir,
        width: DEFAULT_WIDTH,
        blocks: Number.POSITIVE_INFINITY,
      });
      expect(captured.files).toContain('first-screen-1440x900.png');
      expect(captured.files).toContain('outline-1440.json');
      expect(captured.files).not.toContain('page-1440.png');
      expect(captured.findings.map((finding) => finding.level)).toContain(
        'INFO',
      );
      expect(
        captured.findings.map((finding) => finding.message),
      ).toContainEqual(
        expect.stringMatching(
          /^page-1440\.png: could not be taken, and is skipped: /,
        ),
      );
    },
    TIMEOUT_MS,
  );
});
