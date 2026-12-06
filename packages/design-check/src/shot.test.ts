// shot: the command line, then a capture against a real server and browser on small static pages.
// Ported from the lab's shot.test.mjs.
import { readFile, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { UsageError } from './args';
import { COMMANDS, dispatch } from './dispatch';
import { EXIT_INFRASTRUCTURE, EXIT_OK, EXIT_USAGE } from './exit-codes';
import { defaultOutFile, parseShotArgs, runShot, tabsTarget } from './shot';
import { recordIo } from './test-support/command-io';
import { startTestServer, type TestServer } from './test-support/page-server';
import { makeProject, type TestProject } from './test-support/project';

const TIMEOUT_MS = 180000;
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
const PROJECT = resolve('p');

let server: TestServer | null = null;
let project: TestProject | null = null;
afterEach(async () => {
  await server?.close();
  await project?.remove();
  server = null;
  project = null;
});

const height = (png: Buffer): number => png.readUInt32BE(20);
const width = (png: Buffer): number => png.readUInt32BE(16);

describe('parseShotArgs', () => {
  it('reads the options', () => {
    expect(
      parseShotArgs([
        '--project',
        'p',
        '--width',
        '390',
        '--dark',
        '--section',
        '2',
        '--tabs',
        '--out',
        'panels',
        '--scale',
        '2',
        '--path',
        '/pricing',
      ]),
    ).toEqual({
      target: { projectDir: PROJECT, url: null, path: '/pricing' },
      width: 390,
      dark: true,
      section: 2,
      tabs: true,
      out: join(PROJECT, 'panels'),
      scale: 2,
    });
    expect(parseShotArgs(['--project', 'p'])).toEqual({
      target: { projectDir: PROJECT, url: null, path: '/' },
      width: 1440,
      dark: false,
      section: null,
      tabs: false,
      out: null,
      scale: 1,
    });
    for (const scale of ['1', '2', '3'])
      expect(parseShotArgs(['--scale', scale]).scale).toBe(Number(scale));
  });

  it('refuses what it does not know', () => {
    expect(() => parseShotArgs(['--out'])).toThrow(/--out needs a value/);
    for (const scale of ['0', '4', '1.5', 'x'])
      expect(() => parseShotArgs(['--scale', scale])).toThrow(
        /--scale needs a whole number from 1 to 3/,
      );
    expect(() => parseShotArgs(['--scale'])).toThrow(/--scale needs a value/);
    expect(() => parseShotArgs(['--what'])).toThrow(/unknown option --what/);
    expect(() => parseShotArgs(['p'])).toThrow(UsageError);
  });

  it('resolves a relative --out against the project, so that a capture never lands in the working directory', () => {
    expect(
      parseShotArgs(['--project', 'p', '--out', '.udixio/signature/1440.png'])
        .out,
    ).toBe(join(PROJECT, '.udixio', 'signature', '1440.png'));
    expect(parseShotArgs(['--out', 'a.png']).out).toBe(resolve('a.png'));
    expect(
      parseShotArgs(['--project', 'p', '--out', resolve('elsewhere.png')]).out,
    ).toBe(resolve('elsewhere.png'));
  });
  it('refuses an image file name as --out with --tabs, which writes one file per tab into a directory', () => {
    for (const name of [
      'name.png',
      'name.jpg',
      'name.jpeg',
      'name.webp',
      'name.PNG',
    ]) {
      expect(() => parseShotArgs(['--tabs', '--out', name])).toThrow(
        UsageError,
      );
      expect(() => parseShotArgs(['--tabs', '--out', name])).toThrow(
        '--tabs writes one file per tab into a directory',
      );
    }
    expect(() => parseShotArgs(['--tabs', '--out', 'panels'])).not.toThrow();
    expect(() => parseShotArgs(['--tabs', '--out', 'panels.v2'])).not.toThrow();
  });

  it('still takes an image file name as --out when there are no tabs', () => {
    expect(parseShotArgs(['--project', 'p', '--out', 'name.png']).out).toBe(
      join(PROJECT, 'name.png'),
    );
  });
});

describe('where a shot writes', () => {
  it('is in the project, named after the width, the scheme, the scale and the section', () => {
    const options = (...flags: string[]) =>
      parseShotArgs(['--project', 'p', ...flags]);
    expect(defaultOutFile(options())).toBe(
      join(PROJECT, '.udixio', 'look', 'shot-1440-light.png'),
    );
    expect(
      defaultOutFile(options('--width', '390', '--dark', '--section', '3')),
    ).toBe(join(PROJECT, '.udixio', 'look', 'shot-390-dark-section-3.png'));
    expect(defaultOutFile(options('--section', '.a > b'))).toMatch(
      /shot-1440-light-section-_a_b\.png$/,
    );
    expect(defaultOutFile(options('--section', '1', '--scale', '2'))).toBe(
      join(PROJECT, '.udixio', 'look', 'shot-1440-light-2x-section-1.png'),
    );
  });

  it('puts the tab panels in the project, or in --out, named after the width, the scheme and their number', () => {
    const options = (...flags: string[]) =>
      parseShotArgs(['--project', 'p', '--tabs', ...flags]);
    expect(tabsTarget(options())).toEqual({
      directory: join(PROJECT, '.udixio', 'look'),
      prefix: 'shot-1440-light-tab-',
    });
    expect(
      tabsTarget(options('--dark', '--width', '900', '--out', 'panels')),
    ).toEqual({
      directory: join(PROJECT, 'panels'),
      prefix: 'shot-900-dark-tab-',
    });
    expect(tabsTarget(options('--scale', '2')).prefix).toBe(
      'shot-1440-light-2x-tab-',
    );
  });
});

const SECTIONS_PAGE =
  '<!doctype html><body style="margin:0">' +
  '<section style="height:300px;background:#ffcc00">One</section>' +
  '<section style="height:500px;background:#00ccff">Two</section></body>';

describe('shot on a page', () => {
  it(
    'writes the page, or one section, as a PNG, at the scale asked for, and prints its path',
    async () => {
      server = await startTestServer({ '/': SECTIONS_PAGE });
      project = await makeProject();
      const base = [
        '--url',
        server.origin,
        '--project',
        project.dir,
        '--width',
        '600',
      ];

      const page = recordIo();
      expect(await runShot(base, page)).toBe(EXIT_OK);
      const pagePath = join(
        project.dir,
        '.udixio',
        'look',
        'shot-600-light.png',
      );
      expect(page.out).toEqual([pagePath]);
      const pageBytes = await readFile(pagePath);
      expect(pageBytes.subarray(0, 4)).toEqual(PNG_SIGNATURE);
      expect(width(pageBytes)).toBe(600);
      expect(height(pageBytes)).toBeGreaterThanOrEqual(800);

      const out = join(project.dir, 'two.png');
      const section = recordIo();
      await runShot(
        [...base, '--section', '2', '--dark', '--out', out],
        section,
      );
      expect(section.out).toEqual([out]);
      const sectionBytes = await readFile(out);
      expect(width(sectionBytes)).toBe(600);
      expect(height(sectionBytes)).toBe(500);

      // The same section at two device pixels per CSS pixel: twice as wide and as high.
      const retina = join(project.dir, 'two-2x.png');
      await runShot(
        [...base, '--section', '2', '--scale', '2', '--out', retina],
        recordIo(),
      );
      const retinaBytes = await readFile(retina);
      expect(width(retinaBytes)).toBe(1200);
      expect(height(retinaBytes)).toBe(1000);

      await expect(
        runShot([...base, '--section', '9'], recordIo()),
      ).rejects.toThrow(/no section 9/);
    },
    TIMEOUT_MS,
  );

  it(
    'writes one PNG per tab panel, the selected tab included, and prints their paths',
    async () => {
      server = await startTestServer({
        '/': `<!doctype html><body style="margin:0"><main>
<div role="tablist">
  <button role="tab" id="t0" aria-selected="true" aria-controls="p0" style="height:48px">Plans</button>
  <button role="tab" id="t1" aria-selected="false" aria-controls="p1" style="height:48px">Usage</button>
  <button role="tab" id="t2" aria-selected="false" aria-controls="p2" style="height:48px">Billing and invoices</button>
</div><div id="host"></div></main><script>
const colours = ['#ffcc00', '#00ccff', '#cc00ff'];
const tabs = [...document.querySelectorAll('[role=tab]')];
function select(i) {
  tabs.forEach((tab, j) => tab.setAttribute('aria-selected', String(i === j)));
  document.getElementById('host').innerHTML = '<div role="tabpanel" id="p' + i + '" aria-labelledby="t' + i +
    '" style="height:' + (100 + i * 50) + 'px;background:' + colours[i] + '">Panel ' + i + '</div>';
}
tabs.forEach((tab, i) => tab.addEventListener('click', () => select(i)));
select(0);
</script></body>`,
      });
      project = await makeProject();
      const io = recordIo();
      const code = await runShot(
        ['--url', server.origin, '--project', project.dir, '--tabs'],
        io,
      );
      expect(code).toBe(EXIT_OK);
      const directory = join(project.dir, '.udixio', 'look');
      const expected = [
        'shot-1440-light-tab-01-plans.png',
        'shot-1440-light-tab-02-usage.png',
        'shot-1440-light-tab-03-billing-and-invoices.png',
      ].map((name) => join(directory, name));
      expect(io.out).toEqual(expected);
      for (const [index, path] of expected.entries()) {
        const bytes = await readFile(path);
        expect(bytes.subarray(0, 4)).toEqual(PNG_SIGNATURE);
        // Each panel's own height: the capture is the panel, not the page.
        expect(height(bytes)).toBe(100 + index * 50);
      }
      await expect(
        runShot(
          [
            '--url',
            server.origin,
            '--project',
            project.dir,
            '--tabs',
            '--section',
            'footer',
          ],
          recordIo(),
        ),
      ).rejects.toThrow(/no tab panel/);
    },
    TIMEOUT_MS,
  );
});

describe('shot as a command', () => {
  it(
    'exits 2 on a usage mistake, and on a section the page does not have',
    async () => {
      const io = recordIo();
      expect(await dispatch(['shot', '--wat'], { ...io })).toBe(EXIT_USAGE);
      server = await startTestServer({ '/': SECTIONS_PAGE });
      project = await makeProject();
      const missing = recordIo();
      expect(
        await dispatch(
          [
            'shot',
            '--url',
            server.origin,
            '--project',
            project.dir,
            '--section',
            '9',
          ],
          { ...missing, commands: COMMANDS },
        ),
      ).toBe(EXIT_USAGE);
      expect(missing.err.join('\n')).toMatch(/no section 9/);
    },
    TIMEOUT_MS,
  );

  it('exits 2 and writes nothing when --tabs is given an image file name as --out', async () => {
    project = await makeProject();
    const io = recordIo();
    expect(
      await dispatch(
        ['shot', '--project', project.dir, '--tabs', '--out', 'panels.png'],
        { ...io },
      ),
    ).toBe(EXIT_USAGE);
    expect(io.out).toEqual([]);
    expect(io.err).toHaveLength(1);
    expect(io.err[0]).toMatch(
      /--tabs writes one file per tab into a directory/,
    );
    await expect(stat(join(project.dir, 'panels.png'))).rejects.toMatchObject({
      code: 'ENOENT',
    });
  });

  it('exits 3 when there is no server to read the page from', async () => {
    project = await makeProject({ 'package.json': '{}' });
    const io = recordIo();
    expect(await dispatch(['shot', '--project', project.dir], { ...io })).toBe(
      EXIT_INFRASTRUCTURE,
    );
    expect(io.err.join('\n')).toMatch(/shot could not run: .*pass --url/);
  });
});
