// look: the command against a real server and browser on small static pages. Ported from the lab's look.test.mjs.
import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { BROWSER_ENV } from './browser';
import { COMMANDS, dispatch } from './dispatch';
import { EXIT_FINDINGS, EXIT_INFRASTRUCTURE, EXIT_OK } from './exit-codes';
import { look as lookWith, parseLookArgs, runLook } from './look';
import { recordIo } from './test-support/command-io';
import { startTestServer, type TestServer } from './test-support/page-server';
import { withNoBrowser } from './test-support/browser';
import { makeProject, type TestProject } from './test-support/project';

const TIMEOUT_MS = 240000;
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
const PNGS = [
  'desktop-light.png',
  'desktop-dark.png',
  'laptop-light.png',
  'tablet-light.png',
  'laptop-small-light.png',
  'mobile-light.png',
  'mobile-dark.png',
];
const CONSOLE_MESSAGE = 'look test: console error';
const HOVER_MESSAGE = 'look test: hovered';

let server: TestServer | null = null;
let project: TestProject | null = null;
afterEach(async () => {
  await server?.close();
  await project?.remove();
  server = null;
  project = null;
});

// A page with the surface variable the theme defines, which differs between light and dark as a themed page's does.
const page = (body: string, head = ''): string =>
  '<!doctype html><html><head><style>' +
  ':root{--color-surface:#ffffff;color-scheme:light}.dark{--color-surface:#111111;color-scheme:dark}' +
  'body{margin:0;font:16px sans-serif;background:var(--color-surface);color:#111}.dark body{color:#eee}' +
  '</style>' +
  head +
  '</head><body>' +
  body +
  '</body></html>';

const CLEAN_PAGE = page('<main>Content</main>');

interface Looked {
  code: number;
  out: string[];
  err: string[];
  dir: string;
  lookDir: string;
}

// Serves html as the user's dev server, and creates the project that look writes its captures in.
async function serve(html: string): Promise<void> {
  server = await startTestServer({ '/': html });
  project = await makeProject();
}

// Runs look on the served page with flags; resolves the exit code and the output.
async function look(flags: readonly string[] = []): Promise<Looked> {
  if (server === null || project === null)
    throw new Error('serve a page first');
  const io = recordIo();
  const code = await runLook(
    [...flags, '--url', server.origin, '--project', project.dir],
    io,
  );
  return {
    code,
    out: io.out,
    err: io.err,
    dir: project.dir,
    lookDir: join(project.dir, '.udixio', 'look'),
  };
}

async function expectPngs(
  looked: Looked,
  names: readonly string[] = PNGS,
): Promise<void> {
  const paths = looked.out.slice(0, names.length);
  expect(paths).toEqual(names.map((name) => join(looked.lookDir, name)));
  for (const name of names) {
    const bytes = await readFile(join(looked.lookDir, name));
    expect(bytes.subarray(0, 4), name).toEqual(PNG_SIGNATURE);
  }
}

const findings = (looked: Looked): string[] => looked.out.slice(PNGS.length);

describe('parseLookArgs', () => {
  it('reads the flags and the target', () => {
    expect(
      parseLookArgs(['--interact', '--sections', '--tabs', '--path', '/a']),
    ).toMatchObject({
      interact: true,
      sections: true,
      tabs: true,
      target: { path: '/a', url: null },
    });
    expect(parseLookArgs([])).toMatchObject({
      interact: false,
      sections: false,
      tabs: false,
    });
  });
});

describe('look on a page', () => {
  it(
    'writes the seven PNGs into .udixio/look, prints their paths and exits 0',
    async () => {
      await serve(CLEAN_PAGE);
      const looked = await look();
      expect(looked.code, looked.out.join('\n')).toBe(EXIT_OK);
      await expectPngs(looked);
      expect(looked.out).toHaveLength(PNGS.length);
      // No reduced-motion capture and no report: a look only shows.
      await expect(
        stat(join(looked.lookDir, 'desktop-light-reduced.png')),
      ).rejects.toThrow();
    },
    TIMEOUT_MS,
  );

  it(
    'exits 1 with a line per failure and still prints the PNGs',
    async () => {
      await serve(
        page(
          '<main>Content</main>',
          "<script>console.error('" + CONSOLE_MESSAGE + "')</script>",
        ),
      );
      const looked = await look();
      expect(looked.code).toBe(EXIT_FINDINGS);
      await expectPngs(looked);
      expect(findings(looked)).toContain(
        'FAIL console-error desktop-light: ' + CONSOLE_MESSAGE,
      );
    },
    TIMEOUT_MS,
  );

  it(
    'fails a page whose light and dark surfaces are the same',
    async () => {
      await serve(
        '<!doctype html><body style="margin:0"><main>Content</main></body>',
      );
      const looked = await look();
      expect(looked.code).toBe(EXIT_FINDINGS);
      expect(findings(looked).join('\n')).toMatch(
        /FAIL surface-unchanged desktop: light and dark surfaces are both ""/,
      );
    },
    TIMEOUT_MS,
  );

  it(
    'with --interact hovers the links, opens the mobile menu and writes mobile-menu.png',
    async () => {
      await serve(
        page(`<header>
  <button type="button" id="menu" aria-expanded="false">Menu</button>
  <a href="#top" onmouseenter="console.error('${HOVER_MESSAGE}')">Home</a>
</header>
<nav id="panel" hidden style="position:fixed;top:60px;left:0">Panel</nav>
<main>Content</main>
<script>
  const button = document.getElementById('menu');
  button.addEventListener('click', () => {
    const open = button.getAttribute('aria-expanded') === 'true';
    button.setAttribute('aria-expanded', String(!open));
    document.getElementById('panel').hidden = open;
  });
</script>`),
      );
      const looked = await look(['--interact']);
      // The hover handler of the link logged a console error: the look reports it.
      expect(looked.code).toBe(EXIT_FINDINGS);
      expect(looked.out.join('\n')).toMatch(
        new RegExp('FAIL console-error \\w+-\\w+: ' + HOVER_MESSAGE),
      );
      // The menu capture follows the one it was taken from.
      const withMenu = [...PNGS];
      withMenu.splice(
        withMenu.indexOf('mobile-light.png') + 1,
        0,
        'mobile-menu.png',
      );
      await expectPngs(looked, withMenu);
      // Without --interact the same page is not hovered nor clicked.
      const plain = await look();
      expect(plain.code, plain.out.join('\n')).toBe(EXIT_OK);
      await expectPngs(plain);
      await expect(
        stat(join(plain.lookDir, 'mobile-menu.png')),
      ).rejects.toThrow();
    },
    TIMEOUT_MS,
  );

  it(
    'checks overflow, header wrapping and contrast at every width and merges the captures of a failure',
    async () => {
      await serve(
        page(
          `<header class="nav" style="display:flex;gap:8px;padding:16px">
  <a href="#top">Places de marche</a><a href="#top">Se connecter</a>
</header>
<section class="wide" style="height:20px;background:#ccc">Wide</section>
<p style="color:#999;background:#fff">Pale grey text</p>`,
          '<style>@media (max-width: 800px) { .wide { width: 1200px } } @media (max-width: 900px) { .nav a { width: 50px } }</style>',
        ),
      );
      const looked = await look();
      expect(looked.code).toBe(EXIT_FINDINGS);
      await expectPngs(looked);
      const text = findings(looked).join('\n');
      expect(text).toMatch(
        /FAIL overflow page: the page is 1200px wide in a 768px viewport \(section\.wide by 432px\) \(tablet-light\)/,
      );
      expect(text).toMatch(
        /FAIL overflow page: the page is 1200px wide in a 390px viewport .* \(mobile-light, mobile-dark\)/,
      );
      // Not at 1280 or 1024, where the media queries do not apply.
      expect(text).not.toMatch(/overflow [^\n]*\((?:[^)]*, )?(laptop|desktop)/);
      expect(text).toMatch(
        /FAIL header-wraps page: .*text wraps in "Places de marche".* \(tablet-light, mobile-light, mobile-dark\)/,
      );
      expect(text).toMatch(
        /FAIL contrast page: 2\.85:1 \(needs 4\.5\) #999999 on #ffffff, "Pale grey text" in p \(desktop-light, desktop-dark, laptop-light, tablet-light, laptop-small-light, mobile-light, mobile-dark\)/,
      );
    },
    TIMEOUT_MS,
  );

  it(
    'with --tabs writes one PNG per tab panel of the desktop light page, after the page and its sections, and leaves none behind without it',
    async () => {
      const tabsPage = page(`<main>
  <div role="tablist">
    <button role="tab" id="t0" aria-selected="true" aria-controls="p0">Plans</button>
    <button role="tab" id="t1" aria-selected="false" aria-controls="p1">Usage</button>
  </div><div id="host"></div></main>
<script>
  const tabs = [...document.querySelectorAll('[role=tab]')];
  function select(i) {
    tabs.forEach((tab, j) => tab.setAttribute('aria-selected', String(i === j)));
    document.getElementById('host').innerHTML = '<div role="tabpanel" id="p' + i + '" aria-labelledby="t' + i + '" style="height:120px">Panel ' + i + '</div>';
  }
  tabs.forEach((tab, i) => tab.addEventListener('click', () => select(i)));
  select(0);
</script>`);
      const names = [...PNGS];
      names.splice(1, 0, 'tabs/01-plans.png', 'tabs/02-usage.png');
      await serve(tabsPage);
      const looked = await look(['--tabs']);
      expect(looked.code, looked.out.join('\n')).toBe(EXIT_OK);
      await expectPngs(looked, names);
      const plain = await look();
      expect(plain.code).toBe(EXIT_OK);
      await expectPngs(plain);
      await expect(stat(join(plain.lookDir, 'tabs'))).rejects.toThrow();
    },
    TIMEOUT_MS,
  );

  it(
    'with --sections writes one PNG per top-level header, section and footer of the desktop light page, and none without it',
    async () => {
      const sectionsPage = page(`<header><a href="#top">Home</a></header>
<main>
  <section id="hero"><h1>Hello</h1></section>
  <section><h2>Second</h2><section>Nested</section></section>
</main>
<footer>Bye</footer>`);
      const names = [...PNGS];
      names.splice(
        1,
        0,
        'sections/01-header.png',
        'sections/02-hero.png',
        'sections/03-section.png',
        'sections/04-footer.png',
      );
      await serve(sectionsPage);
      const looked = await look(['--sections']);
      expect(looked.code, looked.out.join('\n')).toBe(EXIT_OK);
      await expectPngs(looked, names);
      const plain = await look();
      expect(plain.code).toBe(EXIT_OK);
      await expectPngs(plain);
      await expect(stat(join(plain.lookDir, 'sections'))).rejects.toThrow();
    },
    TIMEOUT_MS,
  );
});

describe('look as a command', () => {
  it('exits 3 and prints nothing on stdout when there is no server to read the page from', async () => {
    project = await makeProject({ 'package.json': '{}' });
    const io = recordIo();
    const code = await dispatch(['look', '--project', project.dir], {
      ...io,
      commands: COMMANDS,
    });
    expect(code).toBe(EXIT_INFRASTRUCTURE);
    expect(io.out).toEqual([]);
    expect(io.err.join('\n')).toMatch(/look could not run: .*pass --url/);
  });
});

describe('look finds the browser before it starts the server', () => {
  it('names the browser the variable should name, and starts nothing', async () => {
    project = await makeProject({
      'server.js': [
        "const fs = require('node:fs');",
        "fs.appendFileSync('starts.log', 'started\\n');",
        "const http = require('node:http');",
        'const port = Number(process.argv[process.argv.length - 1]);',
        "http.createServer((_, response) => response.end('served')).listen(port);",
      ].join('\n'),
      '.udixio/design.json': JSON.stringify({
        command: 'node server.js {port}',
      }),
    });
    await expect(
      withNoBrowser(BROWSER_ENV, () =>
        lookWith({
          target: { projectDir: project!.dir, url: null, path: '/' },
          interact: false,
          sections: false,
          tabs: false,
        }),
      ),
    ).rejects.toThrow(BROWSER_ENV);
    await expect(
      readFile(join(project!.dir, 'starts.log'), 'utf8'),
    ).rejects.toThrow(/ENOENT/);
  });
});
