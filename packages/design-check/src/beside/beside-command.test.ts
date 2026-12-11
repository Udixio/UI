// beside: the command line, then the pictures it writes beside a reference that ref captured, with a real browser and local
// pages. The reference is captured by ref itself from a local site; the project's page is served by a local test server,
// given with --url. Each picture is read back: its size from its header, and the colours of its two halves, which are the
// project's page (red, or yellow for a section) and the reference's (blue). The pictures and findings are read through
// runBeside, which takes the output; the exit codes and the errors through dispatch, as the user gets them.
import { cp, readdir, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import type { Browser } from 'playwright-core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { UsageError } from '../args';
import { BROWSER_ENV } from '../browser';
import { dispatch } from '../dispatch';
import {
  EXIT_FINDINGS,
  EXIT_INFRASTRUCTURE,
  EXIT_OK,
  EXIT_USAGE,
} from '../exit-codes';
import { LABEL_STRIP_HEIGHT, MAX_BOARD_HEIGHT } from '../filmstrip-stitch';
import { captureReference } from '../ref/ref-capture';
import { freePort } from '../serve';
import { launchBrowser, withNoBrowser } from '../test-support/browser';
import { recordIo, type RecordedIo } from '../test-support/command-io';
import { pixelsOf, pngDimensions, type Point } from '../test-support/pixels';
import { makeProject, type TestProject } from '../test-support/project';
import { startTestServer, type TestServer } from '../test-support/page-server';
import { startSite, type Site } from '../test-support/site';
import { BESIDE_GAP } from './beside-layout';
import { parseBesideArgs, runBeside } from './beside-command';

const TIMEOUT_MS = 240000;
const CASE_TIMEOUT_MS = 120000;
const REFERENCE = 'blue';
const BESIDE = join('.udixio', 'beside', REFERENCE);
// The reference page: its header 64 px, its sections of 600 px (Alpha) and 400 px (Beta), its footer 120 px: 1184 px high.
// Its headings have no margin, so that no margin collapses out of a box and makes the page taller than its boxes.
const REFERENCE_HEIGHT = 1184;
const ALPHA_HEIGHT = 600;
const DESKTOP_WIDTH = 1440;
const PHONE_WIDTH = 390;
// A point in the middle of a picture's height: the headings sit in the top left corner of their section, so not there.
const MIDDLE_Y = LABEL_STRIP_HEIGHT + 300;
const RED = [255, 0, 0, 255];
const BLUE = [0, 0, 255, 255];
const YELLOW = [255, 255, 0, 255];

const REFERENCE_PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Reference</title><style>
  body { margin: 0; background: #0000ff; font: 16px sans-serif; }
  h1, h2 { margin: 0; }
  header { height: 64px; }
  #alpha { height: 600px; }
  #beta { height: 400px; }
  footer { height: 120px; }
</style></head><body>
<header><h1>Reference</h1></header>
<main>
  <section id="alpha"><h2>Alpha</h2></section>
  <section id="beta"><h2>Beta</h2></section>
</main>
<footer>Footer</footer>
</body></html>`;

// The project's page: a red page, 1000 px high, with a line of text: a page with no visible text is blank, and read as one.
const PROJECT_PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Project</title><style>
  body { margin: 0; height: 1000px; background: #ff0000; }
  p { margin: 0; }
</style></head><body><p>Project</p></body></html>`;

// The project's sections: a green one of 300 px, then a yellow one of 500 px, which is the second.
const SECTIONS_PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Sections</title><style>
  body { margin: 0; }
  section { height: 300px; background: #00ff00; }
  section + section { height: 500px; background: #ffff00; }
</style></head><body>
<main>
  <section>One</section>
  <section>Two</section>
</main>
</body></html>`;

// A page 17000 px high: taller than the stitcher makes beside the reference's 1184 px.
const TALL_PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Tall</title><style>
  body { margin: 0; background: #ff0000; }
  div { height: 17000px; }
  p { margin: 0; }
</style></head><body><p>Tall</p><div></div></body></html>`;

// A page with no text at all, and a page whose script throws after its heading.
const BLANK_PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Blank</title></head><body></body></html>`;
const CRASH_PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Crash</title></head><body><h1>Crashed</h1><script>throw new Error("boom");</script></body></html>`;

let reference: Site;
let served: TestServer;
let project: TestProject;
let browser: Browser;

beforeAll(async () => {
  reference = await startSite({ '/': REFERENCE_PAGE });
  served = await startTestServer({
    '/': PROJECT_PAGE,
    '/sections': SECTIONS_PAGE,
    '/tall': TALL_PAGE,
    '/blank': BLANK_PAGE,
    '/crash': CRASH_PAGE,
  });
  project = await makeProject();
  await captureReference({
    url: reference.origin,
    name: REFERENCE,
    projectDir: project.dir,
  });
  browser = await launchBrowser();
}, TIMEOUT_MS);

afterAll(async () => {
  await browser?.close();
  await served?.close();
  await reference?.close();
  await project?.remove();
});

// The paths a run printed: the PNGs, which end in .png. The findings are printed too, and are not paths.
const pathsOf = (lines: readonly string[]): string[] =>
  lines.filter((line) => line.endsWith('.png'));

// The arguments of beside after its name: the reference, the served project and the extra options.
function besideArgs(...extra: string[]): string[] {
  return [
    REFERENCE,
    '--project',
    project.dir,
    '--url',
    served.origin,
    ...extra,
  ];
}

// The size of a picture, read from its header.
const sizeOf = async (file: string) => pngDimensions(await readFile(file));

// The points to read in a board of two equal columns: the middle of the left one (the project's) and of the right one (the
// reference's), each column being the width given.
function halvesAt(column: number): Point[] {
  return [
    { x: column / 2, y: MIDDLE_Y },
    { x: column + BESIDE_GAP + column / 2, y: MIDDLE_Y },
  ];
}

const coloursOf = (file: string, points: readonly Point[]) =>
  pixelsOf(browser, file, points);

describe('parseBesideArgs', () => {
  it('reads the reference, the project and the page, and has no pair without a section', () => {
    expect(
      parseBesideArgs([
        REFERENCE,
        '--project',
        '/p',
        '--url',
        'http://localhost:5173',
        '--path',
        '/pricing',
      ]),
    ).toEqual({
      target: {
        projectDir: '/p',
        url: 'http://localhost:5173',
        path: '/pricing',
      },
      name: REFERENCE,
      pair: null,
    });
  });

  it('reads a section and a block, at 1440 pixels unless a width is given', () => {
    expect(
      parseBesideArgs([REFERENCE, '--section', '2', '--block', '1']).pair,
    ).toEqual({ section: 2, block: 1, width: DESKTOP_WIDTH });
    expect(
      parseBesideArgs([
        REFERENCE,
        '--section',
        '2',
        '--block',
        '1',
        '--width',
        '390',
      ]).pair,
    ).toEqual({ section: 2, block: 1, width: PHONE_WIDTH });
  });

  it('refuses a command line with no reference name, a section without a block or the reverse, and a width without a pair', () => {
    expect(() => parseBesideArgs([])).toThrow(UsageError);
    expect(() => parseBesideArgs([])).toThrow(
      'beside needs the name of a reference that ref captured',
    );
    expect(() => parseBesideArgs([REFERENCE, '--section', '2'])).toThrow(
      '--section and --block go together',
    );
    expect(() => parseBesideArgs([REFERENCE, '--block', '1'])).toThrow(
      '--section and --block go together',
    );
    expect(() =>
      parseBesideArgs([REFERENCE, '--width', String(PHONE_WIDTH)]),
    ).toThrow('--width goes with --section and --block');
  });

  it('takes a width of the stills only, 1440 or 390, and a section from 1 and a block from 0', () => {
    expect(() =>
      parseBesideArgs([
        REFERENCE,
        '--section',
        '2',
        '--block',
        '1',
        '--width',
        '1024',
      ]),
    ).toThrow('--width needs 1440 or 390');
    expect(() =>
      parseBesideArgs([REFERENCE, '--section', '0', '--block', '1']),
    ).toThrow(UsageError);
    expect(() => parseBesideArgs([REFERENCE, 'extra'])).toThrow(
      'unexpected argument extra',
    );
  });
});

describe('the screen pictures', () => {
  let screens: { code: number; io: RecordedIo };

  beforeAll(async () => {
    const io = recordIo();
    const code = await runBeside(besideArgs(), io);
    screens = { code, io };
  }, CASE_TIMEOUT_MS);

  it('writes the first screen and the two pages into .udixio/beside/<name>, and prints their paths in order', () => {
    expect(screens.code).toBe(EXIT_OK);
    expect(screens.io.out).toEqual([
      join(project.dir, BESIDE, 'first-screen-1440.png'),
      join(project.dir, BESIDE, 'page-1440.png'),
      join(project.dir, BESIDE, 'page-390.png'),
    ]);
  });

  it('sets the two first screens side by side at 1440 by 900, and the pages at half scale and at 390', async () => {
    const [firstScreen, desktopPage, phonePage] = screens.io.out;
    expect(await sizeOf(firstScreen)).toEqual({
      width: DESKTOP_WIDTH * 2 + BESIDE_GAP,
      height: LABEL_STRIP_HEIGHT + 900,
    });
    // The pages at half scale: the reference's 1184 px is the taller, at 592 px.
    expect(await sizeOf(desktopPage)).toEqual({
      width: (DESKTOP_WIDTH / 2) * 2 + BESIDE_GAP,
      height: LABEL_STRIP_HEIGHT + REFERENCE_HEIGHT / 2,
    });
    expect(await sizeOf(phonePage)).toEqual({
      width: PHONE_WIDTH * 2 + BESIDE_GAP,
      height: LABEL_STRIP_HEIGHT + REFERENCE_HEIGHT,
    });
  });

  it('draws the project on the left of each picture, and the reference on the right, both non-blank', async () => {
    const [firstScreen, desktopPage, phonePage] = screens.io.out;
    expect(await coloursOf(firstScreen, halvesAt(DESKTOP_WIDTH))).toEqual([
      RED,
      BLUE,
    ]);
    expect(await coloursOf(desktopPage, halvesAt(DESKTOP_WIDTH / 2))).toEqual([
      RED,
      BLUE,
    ]);
    expect(await coloursOf(phonePage, halvesAt(PHONE_WIDTH))).toEqual([
      RED,
      BLUE,
    ]);
  });
});

describe('a section beside a block of the reference', () => {
  it(
    'writes section-<n>-block-<mm>-1440.png: the section at 1440 by its own height, beside the block',
    async () => {
      const io = recordIo();
      expect(
        await runBeside(
          besideArgs('--path', '/sections', '--section', '2', '--block', '1'),
          io,
        ),
      ).toBe(EXIT_OK);
      const file = join(project.dir, BESIDE, 'section-2-block-01-1440.png');
      expect(io.out[0]).toBe(file);
      expect(await sizeOf(file)).toEqual({
        width: DESKTOP_WIDTH * 2 + BESIDE_GAP,
        height: LABEL_STRIP_HEIGHT + ALPHA_HEIGHT,
      });
      expect(await coloursOf(file, halvesAt(DESKTOP_WIDTH))).toEqual([
        YELLOW,
        BLUE,
      ]);
      // The section is one more picture of the folder: the screens of the earlier run stay, and no staging folder is left.
      expect(await readdir(join(project.dir, '.udixio', 'beside'))).toEqual([
        REFERENCE,
      ]);
      expect(
        await readFile(join(project.dir, BESIDE, 'first-screen-1440.png')),
      ).toBeInstanceOf(Buffer);
    },
    CASE_TIMEOUT_MS,
  );

  it(
    'takes the width asked: the section and the block at 390',
    async () => {
      const io = recordIo();
      expect(
        await runBeside(
          besideArgs(
            '--path',
            '/sections',
            '--section',
            '2',
            '--block',
            '1',
            '--width',
            String(PHONE_WIDTH),
          ),
          io,
        ),
      ).toBe(EXIT_OK);
      const file = join(project.dir, BESIDE, 'section-2-block-01-390.png');
      expect(io.out[0]).toBe(file);
      expect(await sizeOf(file)).toEqual({
        width: PHONE_WIDTH * 2 + BESIDE_GAP,
        height: LABEL_STRIP_HEIGHT + ALPHA_HEIGHT,
      });
      expect(await coloursOf(file, halvesAt(PHONE_WIDTH))).toEqual([
        YELLOW,
        BLUE,
      ]);
    },
    CASE_TIMEOUT_MS,
  );
});

describe('a page taller than the stitcher makes', () => {
  it(
    'cuts both pictures at the same height, and says so as an INFO finding',
    async () => {
      const io = recordIo();
      expect(await runBeside(besideArgs('--path', '/tall'), io)).toBe(EXIT_OK);
      expect(
        io.found
          .filter(({ kind }) => kind === 'beside-capped')
          .map(({ level, message }) => ({ level, message })),
      ).toEqual([
        {
          level: 'INFO',
          message:
            'page-390.png: cut at ' +
            MAX_BOARD_HEIGHT +
            ' px, the most the stitcher makes: the two pictures are cut at the same height',
        },
      ]);
      const file = join(project.dir, BESIDE, 'page-390.png');
      expect(await sizeOf(file)).toEqual({
        width: PHONE_WIDTH * 2 + BESIDE_GAP,
        height: MAX_BOARD_HEIGHT,
      });
      expect(await coloursOf(file, halvesAt(PHONE_WIDTH))).toEqual([RED, BLUE]);
    },
    CASE_TIMEOUT_MS,
  );
});

describe('a project page that is blank, or that throws', () => {
  it(
    'prints a FAIL for the blank page at each width it is read at, still writes the pictures, and exits 1',
    async () => {
      const io = recordIo();
      expect(await runBeside(besideArgs('--path', '/blank'), io)).toBe(
        EXIT_FINDINGS,
      );
      expect(
        io.found
          .filter(
            ({ level, kind }) => level === 'FAIL' && kind === 'blank-page',
          )
          .map(({ message }) => message),
      ).toEqual([
        'page [1440px]: the page has no visible text',
        'page [390px]: the page has no visible text',
      ]);
      expect(pathsOf(io.out)).toHaveLength(3);
    },
    CASE_TIMEOUT_MS,
  );

  it(
    'prints a FAIL for an error the page throws, still writes the pictures, and exits 1',
    async () => {
      const io = recordIo();
      expect(await runBeside(besideArgs('--path', '/crash'), io)).toBe(
        EXIT_FINDINGS,
      );
      const errors = io.found.filter(
        ({ level, kind }) => level === 'FAIL' && kind === 'console-error',
      );
      expect(errors.map(({ message }) => message).join('\n')).toContain('boom');
      expect(errors.every(({ message }) => message.startsWith('page ['))).toBe(
        true,
      );
      expect(pathsOf(io.out)).toHaveLength(3);
    },
    CASE_TIMEOUT_MS,
  );
});

describe('a reference that lacks its full pages', () => {
  let partial: TestProject;

  beforeAll(async () => {
    partial = await makeProject();
    const folder = join(partial.dir, '.udixio', 'refs', 'partial');
    await cp(join(project.dir, '.udixio', 'refs', REFERENCE), folder, {
      recursive: true,
    });
    await rm(join(folder, 'page-1440.png'));
    await rm(join(folder, 'page-390.png'));
  }, CASE_TIMEOUT_MS);

  afterAll(async () => {
    await partial?.remove();
  });

  it(
    'writes the first screen alone, and an INFO finding for each full page it lacks',
    async () => {
      const io = recordIo();
      expect(
        await runBeside(
          ['partial', '--project', partial.dir, '--url', served.origin],
          io,
        ),
      ).toBe(EXIT_OK);
      const firstScreen = join(
        partial.dir,
        '.udixio',
        'beside',
        'partial',
        'first-screen-1440.png',
      );
      expect(pathsOf(io.out)).toEqual([firstScreen]);
      expect(
        io.found
          .filter(({ kind }) => kind === 'beside-skipped')
          .map(({ level, message }) => ({ level, message })),
      ).toEqual([
        {
          level: 'INFO',
          message:
            'page-1440.png: the reference "partial" has no page-1440.png (ref skipped it), so the picture is not written',
        },
        {
          level: 'INFO',
          message:
            'page-390.png: the reference "partial" has no page-390.png (ref skipped it), so the picture is not written',
        },
      ]);
      expect(await sizeOf(firstScreen)).toEqual({
        width: DESKTOP_WIDTH * 2 + BESIDE_GAP,
        height: LABEL_STRIP_HEIGHT + 900,
      });
      expect(await coloursOf(firstScreen, halvesAt(DESKTOP_WIDTH))).toEqual([
        RED,
        BLUE,
      ]);
    },
    CASE_TIMEOUT_MS,
  );
});

describe('a picture that cannot be composed', () => {
  it(
    'stops the project server it started, and writes no picture',
    async () => {
      const port = await freePort();
      const broken = await makeProject({
        '.udixio/design.json': JSON.stringify({
          command: `node -e "require('node:http').createServer((request, response) => response.end('<h1>Served</h1>')).listen({port})"`,
          port,
        }),
        '.udixio/refs/broken/capture.json': '{}',
        '.udixio/refs/broken/first-screen-1440x900.png': 'not a picture',
      });
      try {
        const io = recordIo();
        expect(
          await dispatch(['beside', 'broken', '--project', broken.dir], io),
        ).toBe(EXIT_INFRASTRUCTURE);
        expect(io.err.join('\n')).toContain('not a PNG picture');
        await expect(fetch('http://localhost:' + port)).rejects.toThrow();
        await expect(
          readFile(
            join(
              broken.dir,
              '.udixio',
              'beside',
              'broken',
              'first-screen-1440.png',
            ),
          ),
        ).rejects.toMatchObject({ code: 'ENOENT' });
      } finally {
        await broken.remove();
      }
    },
    CASE_TIMEOUT_MS,
  );
});

describe('a request that cannot be made', () => {
  it('refuses a reference the project does not have, and lists the ones it has', async () => {
    const io = recordIo();
    expect(
      await dispatch(
        ['beside', 'nope', '--project', project.dir, '--url', served.origin],
        io,
      ),
    ).toBe(EXIT_USAGE);
    expect(io.err.join('\n')).toContain(
      'no reference named "nope" in .udixio/refs: the references are ' +
        REFERENCE,
    );
  });

  it(
    'refuses a section the page does not have, as shot does',
    async () => {
      const io = recordIo();
      expect(
        await dispatch(
          ['beside', ...besideArgs('--section', '9', '--block', '1')],
          io,
        ),
      ).toBe(EXIT_USAGE);
      expect(io.err.join('\n')).toContain('no section 9 in the page');
    },
    CASE_TIMEOUT_MS,
  );

  it('lists the blocks the reference has at the width when the block is not one of them', async () => {
    const io = recordIo();
    expect(
      await dispatch(
        [
          'beside',
          ...besideArgs(
            '--path',
            '/sections',
            '--section',
            '1',
            '--block',
            '9',
          ),
        ],
        io,
      ),
    ).toBe(EXIT_USAGE);
    expect(io.err.join('\n')).toMatch(
      /has no block 9 at 1440 px: its blocks at 1440 px are 00 \(header: "Reference"\), 01 \(block: "Alpha"\), 02 \(block: "Beta"\)/,
    );
  });

  it('exits 3 when no browser can be found, and names the command that could not run', async () => {
    const io = recordIo();
    const code = await withNoBrowser(BROWSER_ENV, () =>
      dispatch(['beside', ...besideArgs()], io),
    );
    expect(code).toBe(EXIT_INFRASTRUCTURE);
    expect(io.err.join('\n')).toContain('udixio-design beside could not run');
  });

  it(
    'exits 3 when the page answers with an error status, as ref does',
    async () => {
      const io = recordIo();
      expect(
        await dispatch(['beside', ...besideArgs('--path', '/nowhere')], io),
      ).toBe(EXIT_INFRASTRUCTURE);
      expect(io.err.join('\n')).toContain('answers with HTTP 404');
    },
    CASE_TIMEOUT_MS,
  );

  it('exits 3 for a reference that lacks a picture, and says to capture it again', async () => {
    const broken = await makeProject({
      '.udixio/refs/broken/capture.json': '{}',
    });
    try {
      const io = recordIo();
      expect(
        await dispatch(
          ['beside', 'broken', '--project', broken.dir, '--url', served.origin],
          io,
        ),
      ).toBe(EXIT_INFRASTRUCTURE);
      expect(io.err.join('\n')).toContain(
        'the reference "broken" has no first-screen-1440x900.png: capture it again with ref',
      );
    } finally {
      await broken.remove();
    }
  });
});
