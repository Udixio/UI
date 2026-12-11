// ref: the command line, then a capture of a local page against a real server and browser. The test site records the
// clicks its pages report (test-support/site.ts).
import { readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { UsageError } from '../args';
import { BROWSER_ENV } from '../browser';
import { COMMANDS, dispatch } from '../dispatch';
import { EXIT_INFRASTRUCTURE, EXIT_OK, EXIT_USAGE } from '../exit-codes';
import { freePort } from '../serve';
import { recordIo } from '../test-support/command-io';
import { withNoBrowser } from '../test-support/browser';
import { makeProject, type TestProject } from '../test-support/project';
import { startSite, type Site } from '../test-support/site';
import type { OutlineEntry } from './outline';
import { parseRefArgs, runRef } from './ref-command';

const TIMEOUT_MS = 240000;
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
const PROJECT = resolve('p');

// The files of a run, in the order it prints them, capture.json last.
const FILES = [
  'first-screen-1440x900.png',
  'outline-1440.json',
  'page-1440.png',
  'block-00-1440.png',
  'block-01-1440.png',
  'block-02-1440.png',
  'block-03-1440.png',
  'block-04-1440.png',
  'first-screen-390x844.png',
  'outline-390.json',
  'page-390.png',
  'block-00-390.png',
  'block-01-390.png',
  'block-02-390.png',
  'film-load-1440.png',
  'film-scroll-1440.png',
  'film-load-1440-reduced.png',
  'film-scroll-1440-reduced.png',
  'capture.json',
];

// A page with a header and three sections, and a banner whose accepting button comes first.
const REFUSE_PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Reference</title><style>
  body { margin: 0; font: 16px sans-serif; }
  h1, h2 { margin: 0; }
  header { height: 64px; background: #223; color: #fff; }
  section { height: 420px; }
  #hero { background: #ffcc00; }
  #features { background: #00ccff; }
  #pricing { background: #cc00ff; }
  footer { height: 120px; background: #333; color: #fff; }
  #banner { position: fixed; left: 0; right: 0; bottom: 0; height: 96px; display: flex;
    align-items: center; justify-content: center; gap: 12px; background: #fff; color: #111; }
</style></head><body>
<header id="top"><nav><a href="#hero">Home</a></nav></header>
<main>
  <section id="hero"><h1>Hero heading</h1></section>
  <section id="features"><h2>Features heading</h2></section>
  <section id="pricing"><h2>Pricing heading</h2></section>
</main>
<footer>Footer</footer>
<div id="banner" role="dialog" aria-label="Cookies">
  <p>We use cookies.</p>
  <button id="accept" type="button">Tout accepter</button>
  <button id="refuse" type="button">Tout refuser</button>
</div>
<script>
  const banner = document.getElementById('banner');
  document.getElementById('accept').addEventListener('click', () => { fetch('/hit/accept'); banner.remove(); });
  document.getElementById('refuse').addEventListener('click', () => { fetch('/hit/refuse'); banner.remove(); });
</script></body></html>`;

// A page whose banner has no button that refuses: only the accepting one.
const ACCEPT_ONLY_PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Accept only</title><style>
  body { margin: 0; font: 16px sans-serif; } section { height: 900px; }
  #banner { position: fixed; left: 0; right: 0; bottom: 0; height: 80px; background: #fff; }
</style></head><body>
<main><h1>Accept only</h1><section>One</section></main>
<div id="banner"><button id="accept" type="button">Accept all</button></div>
<script>document.getElementById('accept').addEventListener('click', () => { fetch('/hit/accept'); });</script>
</body></html>`;

const SIMPLE_PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Simple</title></head>
<body style="margin:0"><main><h1>Simple page</h1><section style="height:900px">One</section></main></body></html>`;

let site: Site | null = null;
let project: TestProject | null = null;
afterEach(async () => {
  await site?.close();
  await project?.remove();
  site = null;
  project = null;
});

const width = (png: Buffer): number => png.readUInt32BE(16);
const height = (png: Buffer): number => png.readUInt32BE(20);

async function readPng(folder: string, name: string): Promise<Buffer> {
  const bytes = await readFile(join(folder, name));
  expect(bytes.subarray(0, 4), name).toEqual(PNG_SIGNATURE);
  return bytes;
}

describe('parseRefArgs', () => {
  it('reads the URL and the project, and takes the name from the URL unless --name gives one', () => {
    expect(
      parseRefArgs(['https://www.adyen.com/fr_FR', '--project', 'p']),
    ).toEqual({
      url: 'https://www.adyen.com/fr_FR',
      name: 'adyen-com-fr-fr',
      projectDir: PROJECT,
    });
    expect(
      parseRefArgs(['https://www.adyen.com/fr_FR', '--name', 'adyen-home']),
    ).toMatchObject({ name: 'adyen-home', projectDir: resolve('.') });
  });

  it('refuses a missing URL, a second argument, an unknown option, a bad URL and a bad name', () => {
    const refused: string[][] = [
      [],
      ['--name', 'home'],
      ['https://a.example/', 'https://b.example/'],
      ['https://a.example/', '--what'],
      ['ftp://a.example/'],
      ['not a url'],
      ['https://a.example/', '--name', 'Bad_Name'],
      ['https://a.example/', '--name'],
    ];
    for (const argv of refused)
      expect(() => parseRefArgs(argv), argv.join(' ')).toThrow(UsageError);
  });
});

describe('ref as a command', () => {
  it('exits 2 on a usage mistake, before any browser is looked for', async () => {
    for (const argv of [
      ['ref'],
      ['ref', 'ftp://example.com/'],
      ['ref', 'https://example.com/', '--name', 'Bad_Name'],
      ['ref', 'https://example.com/', 'https://example.org/'],
    ]) {
      const io = recordIo();
      expect(
        await dispatch(argv, { ...io, commands: COMMANDS }),
        argv.join(' '),
      ).toBe(EXIT_USAGE);
      expect(io.err.join('\n'), argv.join(' ')).not.toBe('');
    }
  });

  it('exits 3 and names the variable when the browser it names is not there', async () => {
    project = await makeProject();
    const dir = project.dir;
    const io = recordIo();
    const code = await withNoBrowser(BROWSER_ENV, () =>
      dispatch(['ref', 'http://127.0.0.1:9/', '--project', dir], {
        ...io,
        commands: COMMANDS,
      }),
    );
    expect(code).toBe(EXIT_INFRASTRUCTURE);
    expect(io.out).toEqual([]);
    expect(io.err.join('\n')).toMatch(
      new RegExp('ref could not run: ' + BROWSER_ENV),
    );
  });
});

describe('ref on a page', () => {
  it(
    'writes the stills and the films into .udixio/refs/<name>, lists them in capture.json, and prints their paths',
    async () => {
      site = await startSite({ '/': REFUSE_PAGE });
      project = await makeProject();
      const io = recordIo();
      const code = await runRef(
        [site.origin + '/', '--name', 'site', '--project', project.dir],
        io,
      );
      expect(code, io.err.join('\n')).toBe(EXIT_OK);
      const folder = join(project.dir, '.udixio', 'refs', 'site');
      expect(io.out.slice(0, FILES.length)).toEqual(
        FILES.map((name) => join(folder, name)),
      );
      expect(io.out.join('\n')).not.toMatch(/cookie-banner/);

      // The first screens at both widths, and the full page at 1440: the page is taller than its first screen.
      const desktop = await readPng(folder, 'first-screen-1440x900.png');
      expect([width(desktop), height(desktop)]).toEqual([1440, 900]);
      const phone = await readPng(folder, 'first-screen-390x844.png');
      expect([width(phone), height(phone)]).toEqual([390, 844]);
      expect(height(await readPng(folder, 'page-1440.png'))).toBeGreaterThan(
        900,
      );

      // One PNG per block at 1440 (the header, then all three sections); at 390 the header and the first two sections.
      expect(height(await readPng(folder, 'block-00-1440.png'))).toBe(64);
      expect(height(await readPng(folder, 'block-03-1440.png'))).toBe(420);
      expect(width(await readPng(folder, 'block-01-390.png'))).toBe(390);
      expect(height(await readPng(folder, 'block-02-390.png'))).toBe(420);
      await expect(stat(join(folder, 'block-03-390.png'))).rejects.toThrow();

      for (const name of [
        'film-load-1440.png',
        'film-scroll-1440.png',
        'film-load-1440-reduced.png',
        'film-scroll-1440-reduced.png',
      ])
        await readPng(folder, name);

      const outline = JSON.parse(
        await readFile(join(folder, 'outline-1440.json'), 'utf8'),
      ) as OutlineEntry[];
      expect(
        outline.map((entry) => [
          entry.index,
          entry.header,
          entry.id,
          entry.top,
          entry.height,
          entry.heading,
        ]),
      ).toEqual([
        [0, true, 'top', 0, 64, ''],
        [1, false, 'hero', 64, 420, 'Hero heading'],
        [2, false, 'features', 484, 420, 'Features heading'],
        [3, false, 'pricing', 904, 420, 'Pricing heading'],
        [4, false, '', 1324, 120, ''],
      ]);

      const capture = JSON.parse(
        await readFile(join(folder, 'capture.json'), 'utf8'),
      ) as { url: string; date: string; banner: string; files: string[] };
      expect(capture).toMatchObject({
        url: site.origin + '/',
        banner: 'refused',
        files: FILES.slice(0, -1),
      });
      expect(Number.isNaN(Date.parse(capture.date))).toBe(false);

      // The refusing control was clicked once per still width (each width is a browser context of its own) and once per
      // scroll film; the load films click nothing, and the accepting button was never clicked.
      expect(site.hits).toEqual(['refuse', 'refuse', 'refuse', 'refuse']);
    },
    TIMEOUT_MS,
  );

  it(
    'leaves a banner that has no refusing control, says so in one INFO line, and clicks nothing',
    async () => {
      site = await startSite({ '/': ACCEPT_ONLY_PAGE });
      project = await makeProject();
      const io = recordIo();
      const code = await runRef(
        [site.origin + '/', '--name', 'accept', '--project', project.dir],
        io,
      );
      expect(code, io.err.join('\n')).toBe(EXIT_OK);
      expect(io.out.join('\n')).toContain(
        'INFO cookie-banner page: no control refuses the non-essential cookies at 1440px, 390px: the captures there may show a cookie banner',
      );
      expect(io.found.map((finding) => finding.kind)).toContain(
        'cookie-banner',
      );
      expect(site.hits).toEqual([]);
      const capture = JSON.parse(
        await readFile(
          join(project.dir, '.udixio', 'refs', 'accept', 'capture.json'),
          'utf8',
        ),
      ) as { banner: string };
      expect(capture.banner).toBe('left');
    },
    TIMEOUT_MS,
  );

  it(
    'captures a page with no banner as none, and says nothing about a banner',
    async () => {
      site = await startSite({ '/': SIMPLE_PAGE });
      project = await makeProject();
      const io = recordIo();
      const code = await runRef(
        [site.origin + '/', '--name', 'plain', '--project', project.dir],
        io,
      );
      expect(code, io.err.join('\n')).toBe(EXIT_OK);
      expect(io.out.join('\n')).not.toMatch(/cookie-banner/);
      expect(io.found.map((finding) => finding.kind)).not.toContain(
        'cookie-banner',
      );
      expect(site.hits).toEqual([]);
      const capture = JSON.parse(
        await readFile(
          join(project.dir, '.udixio', 'refs', 'plain', 'capture.json'),
          'utf8',
        ),
      ) as { banner: string };
      expect(capture.banner).toBe('none');
    },
    TIMEOUT_MS,
  );

  it(
    'replaces the folder of its name, and a run that fails leaves the folder of the earlier one as it was',
    async () => {
      site = await startSite({ '/': SIMPLE_PAGE });
      project = await makeProject();
      const refs = join(project.dir, '.udixio', 'refs');
      const folder = join(refs, 'kept');
      const args = ['--name', 'kept', '--project', project.dir];
      expect(await runRef([site.origin + '/', ...args], recordIo())).toBe(
        EXIT_OK,
      );
      // A file the earlier run did not write: the second run replaces the whole folder.
      await writeFile(join(folder, 'stale.txt'), 'from an earlier run');
      expect(await runRef([site.origin + '/', ...args], recordIo())).toBe(
        EXIT_OK,
      );
      await expect(stat(join(folder, 'stale.txt'))).rejects.toThrow();

      // A page that answers 404 fails the run: the folder of the earlier run stays, and no run is left beside it.
      const failed = recordIo();
      expect(
        await dispatch(['ref', site.origin + '/missing', ...args], {
          ...failed,
          commands: COMMANDS,
        }),
      ).toBe(EXIT_INFRASTRUCTURE);
      expect(failed.err.join('\n')).toMatch(/answers with HTTP 404/);
      expect(await readdir(folder)).toContain('capture.json');
      expect(await readdir(refs)).toEqual(['kept']);
    },
    TIMEOUT_MS,
  );

  it(
    'exits 3 and writes nothing when the page cannot be loaded or answers with an error status',
    async () => {
      site = await startSite({});
      project = await makeProject();
      const unreachable = recordIo();
      const port = await freePort();
      expect(
        await dispatch(
          ['ref', 'http://127.0.0.1:' + port + '/', '--project', project.dir],
          { ...unreachable, commands: COMMANDS },
        ),
      ).toBe(EXIT_INFRASTRUCTURE);
      expect(unreachable.err.join('\n')).toMatch(/ref could not run: /);

      const missing = recordIo();
      expect(
        await dispatch(
          ['ref', site.origin + '/gone', '--project', project.dir],
          { ...missing, commands: COMMANDS },
        ),
      ).toBe(EXIT_INFRASTRUCTURE);
      expect(missing.err.join('\n')).toMatch(/answers with HTTP 404/);
      expect(await readdir(join(project.dir, '.udixio', 'refs'))).toEqual([]);
    },
    TIMEOUT_MS,
  );
});
