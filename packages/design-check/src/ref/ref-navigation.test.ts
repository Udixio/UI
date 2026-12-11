// ref on a page that navigates while it is captured, through the CLI as a user runs it, in a process of its own: a reload
// that a refusal causes is waited for and the capture goes on; a page that reloads once while it is scrolled is captured
// after that reload; a page that reloads every time it is scrolled fails the capture, and the process ends with exit 3.
import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { EXIT_INFRASTRUCTURE, EXIT_OK } from '../exit-codes';
import { runCli } from '../test-support/cli';
import { makeProject, type TestProject } from '../test-support/project';
import { startSite, type Site } from '../test-support/site';

// A capture of a page takes about a minute at most: a process still running after this is a hung one.
const LIMIT_MS = 200000;
const TIMEOUT_MS = 240000;
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
// The scroll position from which a scroll reloads the page: past the first screen of the pages below.
const SCROLL_RELOAD_Y = 1000;

// Three sections, each a screen tall, so that the page is scrolled through.
const SECTIONS = [
  '<section style="height:900px">One</section>',
  '<section style="height:900px">Two</section>',
  '<section style="height:900px">Three</section>',
].join('');

// A banner that a refusal reloads the page for, as a consent manager does once the choice is saved: the click stores the
// choice, and the page reloads a second later. The reloaded page reads the choice and shows no banner.
const RELOAD_AFTER_REFUSAL = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Reload after refusal</title></head>
<body style="margin:0"><main>${SECTIONS}</main>
<div id="banner" role="dialog" style="position:fixed;left:0;right:0;bottom:0;height:96px;background:#fff">
  <p>We use cookies.</p><button id="accept" type="button">Accept all</button><button id="refuse" type="button">Reject all</button>
</div>
<script>
  if (document.cookie.includes('choice=refused')) document.getElementById('banner').remove();
  document.getElementById('refuse').addEventListener('click', () => {
    document.cookie = 'choice=refused; path=/';
    setTimeout(() => location.reload(), 800);
  });
</script></body></html>`;

// A page that reloads itself when it is scrolled past SCROLL_RELOAD_Y: on the first such scroll only, when mode is 'once'
// (the session keeps the note of the reload), or on every such scroll, when mode is 'always'.
function scrollReloadPage(mode: 'once' | 'always'): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Reload on scroll</title></head>
<body style="margin:0"><main>${SECTIONS}</main>
<script>
  window.addEventListener('scroll', () => {
    if (window.scrollY < ${SCROLL_RELOAD_Y}) return;
    if ('${mode}' === 'once') {
      if (sessionStorage.getItem('reloaded')) return;
      sessionStorage.setItem('reloaded', 'yes');
    }
    location.reload();
  });
</script></body></html>`;
}

let site: Site | null = null;
let project: TestProject | null = null;
afterEach(async () => {
  await site?.close();
  await project?.remove();
  site = null;
  project = null;
});

describe('ref on a page that navigates while it is captured', () => {
  it(
    'waits for the reload that a refusal causes, and captures the page it reloads into',
    async () => {
      site = await startSite({ '/': RELOAD_AFTER_REFUSAL });
      project = await makeProject();
      const run = await runCli(
        ['ref', site.origin + '/', '--name', 'site', '--project', project.dir],
        { cwd: project.dir, limitMs: LIMIT_MS },
      );
      expect(run.ended, run.stderr).toBe(true);
      expect(run.code, run.stderr).toBe(EXIT_OK);

      const folder = join(project.dir, '.udixio', 'refs', 'site');
      const capture = JSON.parse(
        await readFile(join(folder, 'capture.json'), 'utf8'),
      ) as { banner: string };
      expect(capture.banner).toBe('refused');
      const screen = await readFile(join(folder, 'first-screen-1440x900.png'));
      expect(screen.subarray(0, 4)).toEqual(PNG_SIGNATURE);
    },
    TIMEOUT_MS,
  );

  it(
    'captures a page that reloads once while it is scrolled, after that reload, and exits 0',
    async () => {
      site = await startSite({ '/': scrollReloadPage('once') });
      project = await makeProject();
      const run = await runCli(
        ['ref', site.origin + '/', '--name', 'site', '--project', project.dir],
        { cwd: project.dir, limitMs: LIMIT_MS },
      );
      expect(run.ended, run.stderr).toBe(true);
      expect(run.code, run.stderr).toBe(EXIT_OK);

      const folder = join(project.dir, '.udixio', 'refs', 'site');
      for (const name of [
        'first-screen-1440x900.png',
        'page-1440.png',
        'first-screen-390x844.png',
        'page-390.png',
      ]) {
        const bytes = await readFile(join(folder, name));
        expect(bytes.subarray(0, 4), name).toEqual(PNG_SIGNATURE);
      }
      const outline = JSON.parse(
        await readFile(join(folder, 'outline-1440.json'), 'utf8'),
      ) as unknown[];
      expect(outline.length).toBeGreaterThan(0);
    },
    TIMEOUT_MS,
  );

  it(
    'fails the capture when the page keeps reloading as it is scrolled: the process ends with exit 3 and leaves no folder',
    async () => {
      site = await startSite({ '/': scrollReloadPage('always') });
      project = await makeProject();
      const run = await runCli(
        ['ref', site.origin + '/', '--name', 'site', '--project', project.dir],
        { cwd: project.dir, limitMs: LIMIT_MS },
      );
      expect(run.ended, 'the process did not end: ' + run.stderr).toBe(true);
      expect(run.code, run.stderr).toBe(EXIT_INFRASTRUCTURE);
      expect(run.stderr).toMatch(
        /could not run: the page navigated again during its capture/,
      );
      await expect(
        stat(join(project.dir, '.udixio', 'refs', 'site')),
      ).rejects.toThrow();
    },
    TIMEOUT_MS,
  );
});
