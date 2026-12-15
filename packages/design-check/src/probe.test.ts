// probe: the command line, then the command against a real server and browser on small static pages (served as the
// user's dev server is: the commands are pointed at them with --url). Ported from the lab's probe.test.mjs.
import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { Browser } from 'playwright-core';
import { UsageError } from './args';
import { COMMANDS, dispatch } from './dispatch';
import {
  EXIT_FINDINGS,
  EXIT_INFRASTRUCTURE,
  EXIT_OK,
  EXIT_USAGE,
} from './exit-codes';
import {
  defaultProbeWidths,
  parseProbeArgs,
  runProbe,
  stripNames,
} from './probe';
import { MOTION_WINDOW_MS, VISIBILITY_SETTLE_MS } from './probe-measure';
import { startTestServer, type TestServer } from './test-support/page-server';
import { recordIo, type RecordedIo } from './test-support/command-io';
import { launchBrowser } from './test-support/browser';
import { makeProject, type TestProject } from './test-support/project';

const TIMEOUT_MS = 180000;

// A page server that records each start in starts.log, in the project it runs in.
const COUNTING_SERVER_SCRIPT = [
  "const fs = require('node:fs');",
  "const http = require('node:http');",
  "fs.appendFileSync('starts.log', 'started\\n');",
  'const port = Number(process.argv[process.argv.length - 1]);',
  "http.createServer((_, response) => response.end('<!doctype html><body><main>Hello</main></body>')).listen(port);",
].join('\n');

let server: TestServer | null = null;
let project: TestProject | null = null;
afterEach(async () => {
  await server?.close();
  await project?.remove();
  server = null;
  project = null;
});

// Serves html at "/" and runs the probe on it with flags, on a project with files; resolves the exit code and the output.
async function probe(
  html: string,
  flags: readonly string[] = [],
  files: Readonly<Record<string, string>> = {},
): Promise<{ code: number; io: RecordedIo; stdout: string }> {
  server = await startTestServer({ '/': html });
  project = await makeProject(files);
  const io = recordIo();
  const code = await runProbe(
    [...flags, '--url', server.origin, '--project', project.dir],
    io,
  );
  return { code, io, stdout: io.out.join('\n') };
}

describe('parseProbeArgs', () => {
  it('reads the project, the page and the options', () => {
    const options = parseProbeArgs([
      '--project',
      'proj',
      '--url',
      'http://localhost:3000',
      '--path',
      '/pricing',
      '--width',
      '390',
      '--dark',
      '--section',
      '3',
      '--motion',
      '--filmstrip',
      '--json',
    ]);
    expect(options).toMatchObject({
      widths: [390],
      breakpoints: false,
      dark: true,
      section: 3,
      motion: true,
      filmstrip: true,
      json: true,
    });
    expect(options.target.url).toBe('http://localhost:3000');
    expect(options.target.path).toBe('/pricing');
    expect(options.target.projectDir).toMatch(/proj$/);
  });

  it('takes a selector for --section that is not a number', () => {
    expect(parseProbeArgs(['--section', 'main > .hero']).section).toBe(
      'main > .hero',
    );
  });

  it('probes the usual widths of the first screens, and the breakpoints of the source, without --width', () => {
    const options = parseProbeArgs([]);
    expect(options).toMatchObject({
      widths: [390, 1024, 1280, 1440],
      dark: false,
      section: null,
      motion: false,
      breakpoints: true,
    });
    expect(options.target.path).toBe('/');
    expect(options.target.projectDir).toBe(process.cwd());
    expect(parseProbeArgs(['--width', '768']).breakpoints).toBe(false);
  });

  it('without --width, reads the usual widths and the breakpoints the project source uses', async () => {
    project = await makeProject({
      'src/App.tsx': '<div className="sm:flex lg:grid" />',
    });
    expect(await defaultProbeWidths(project.dir)).toEqual([
      390, 639, 640, 1023, 1024, 1280, 1440,
    ]);
  });

  it('refuses an unknown option, a bad width, a bad url and a bad path', () => {
    expect(() => parseProbeArgs(['--nope'])).toThrow(/unknown option --nope/);
    expect(() => parseProbeArgs(['--width', 'wide'])).toThrow(
      /--width needs a whole number/,
    );
    expect(() => parseProbeArgs(['--width'])).toThrow(/--width needs a value/);
    expect(() => parseProbeArgs(['--url', 'localhost'])).toThrow(
      /--url needs an origin/,
    );
    expect(() => parseProbeArgs(['--path', 'pricing'])).toThrow(
      /--path needs a path/,
    );
    expect(() => parseProbeArgs(['somewhere'])).toThrow(UsageError);
  });
});

// A page with a covered button, a small control, a heading and a linear bounce that ignores reduced motion.
const PROBLEM_PAGE = `<!doctype html><html><head><style>
  body { margin: 0; font: 16px sans-serif; background: #fff; color: #111 }
  button { padding: 0; border: 0; background: #ddd }
  @keyframes probe-bounce { from { transform: translateX(0) } to { transform: translateX(300px) } }
</style></head><body>
<header style="height:60px"><a href="#top">Home</a></header>
<section id="hero" style="padding:24px;overflow:hidden">
  <h1 style="font-size:48px;font-weight:700">Probe title</h1>
  <button style="width:120px;height:40px">Covered</button>
  <div style="width:40px;height:40px;background:#333;animation:probe-bounce 1000ms linear infinite alternate"></div>
</section>
<section style="padding:24px"><h2>Second</h2><button aria-label="Close" style="width:12px;height:12px"></button></section>
<div style="position:absolute;top:60px;left:0;width:400px;height:200px;background:rgba(0,0,0,.1)"></div>
</body></html>`;

describe('probe on a page', () => {
  it(
    'prints the sections, the covered and small controls and the focus order, and exits 1 on a FAIL',
    async () => {
      const { code, stdout, io } = await probe(PROBLEM_PAGE, [
        '--width',
        '1440',
      ]);
      expect(code, io.err.join('\n')).toBe(EXIT_FINDINGS);
      expect(stdout).toMatch(/^probe .* \(width 1440, light\)/);
      expect(stdout).toMatch(/sections \(3\):/);
      expect(stdout).toMatch(/2 section#hero {2}y=60 /);
      expect(stdout).toMatch(/h1 "Probe title" 48px\/700/);
      expect(stdout).toMatch(
        /FAIL covered-control button "Covered" \(section 2\): covered by div/,
      );
      expect(stdout).toMatch(
        /FAIL small-control button "Close" \(section 3\): 12x12 \(needs 24x24\)/,
      );
      expect(stdout).toMatch(
        /focus order \(first 15 Tab stops\):\n {2}1 a "Home" \(section 1\)/,
      );
      // No --motion: no animation section.
      expect(stdout).not.toMatch(/animations seen/);
    },
    TIMEOUT_MS,
  );

  it(
    'reads the usual widths without --width and labels each finding with its width',
    async () => {
      const { code, stdout } = await probe(PROBLEM_PAGE);
      expect(code).toBe(EXIT_FINDINGS);
      for (const width of [390, 1024, 1440])
        expect(stdout).toMatch(new RegExp('\\(width ' + width + ', light\\)'));
      expect(stdout).toMatch(
        /FAIL small-control button "Close" \(section 3\) \[390px\]: 12x12 \(needs 48x48\)/,
      );
      expect(stdout).toMatch(
        /FAIL small-control button "Close" \(section 3\) \[1440px\]: 12x12 \(needs 24x24\)/,
      );
    },
    TIMEOUT_MS,
  );

  it(
    'limits the report to one section with --section --json and skips the page-wide checks',
    async () => {
      const { code, stdout } = await probe(PROBLEM_PAGE, [
        '--width',
        '1440',
        '--section',
        '3',
        '--json',
      ]);
      expect(code).toBe(EXIT_FINDINGS);
      const report = JSON.parse(stdout);
      expect(
        report.measures.sections.map(
          (section: { index: number }) => section.index,
        ),
      ).toEqual([3]);
      expect(report.measures.focus).toBeUndefined();
      const kinds = report.findings.map(
        (finding: { kind: string }) => finding.kind,
      );
      expect(kinds).not.toContain('covered-control');
      expect(kinds).toContain('small-control');
      expect(
        report.lines.some((line: string) =>
          line.startsWith('FAIL small-control'),
        ),
      ).toBe(true);
    },
    TIMEOUT_MS,
  );

  it(
    'finds the linear bounce and the motion that ignores reduced motion with --motion, at a phone width in dark',
    async () => {
      const { code, stdout } = await probe(PROBLEM_PAGE, [
        '--motion',
        '--width',
        '390',
        '--dark',
      ]);
      expect(code).toBe(EXIT_FINDINGS);
      expect(stdout).toMatch(/\(width 390, dark, motion\)/);
      expect(stdout).toMatch(/animations seen in the first 6 s \(1\):/);
      expect(stdout).toMatch(
        /CSSAnimation probe-bounce \| 1000ms \| linear \| xinfinite \| alternate/,
      );
      expect(stdout).toMatch(
        /keyframes: transform translateX\(0px\) -> translateX\(300px\)/,
      );
      expect(stdout).toMatch(/FAIL abrupt-reversal div/);
      expect(stdout).toMatch(/FAIL reduced-motion div/);
      expect(stdout).toMatch(
        /under prefers-reduced-motion: reduce, 1 animation still running/,
      );
      // On a phone the minimum target is 48 pixels.
      expect(stdout).toMatch(
        /FAIL small-control button "Covered" \(section 2\): 120x40 \(needs 48x48\)/,
      );
    },
    TIMEOUT_MS,
  );
});

// A page whose second tab holds a horizontal scroll area and a heading lost in a gradient, with a collapsed disclosure
// that shows a chip whose text wraps. The first load shows none of them.
const STATES_PAGE = `<!doctype html><html><head><style>
  body { margin: 0; font: 16px sans-serif; background: #fff; color: #111 }
</style></head><body><main style="padding:24px">
<h1 style="font-size:40px">States</h1>
<div role="tablist" style="display:flex;gap:8px">
  <button role="tab" id="tab-0" aria-selected="true" aria-controls="panel-0" style="width:120px;height:48px">One</button>
  <button role="tab" id="tab-1" aria-selected="false" aria-controls="panel-1" style="width:120px;height:48px">Two</button>
</div>
<div id="host"></div>
<button id="more-button" aria-expanded="false" aria-controls="more" style="width:160px;height:48px">More</button>
<div id="more"></div>
</main><script>
const panels = [
  '<p>First panel, fine.</p>',
  '<div style="width:300px;overflow-x:auto"><div style="width:900px">A wide table</div></div>' +
  '<div style="background:linear-gradient(180deg,#000,#fff);padding:60px 0"><h2 style="color:#808080;font-size:32px;margin:0">Lost in the grey</h2></div>',
];
const tabs = [...document.querySelectorAll('[role=tab]')];
const host = document.getElementById('host');
function select(index) {
  tabs.forEach((tab, i) => tab.setAttribute('aria-selected', String(i === index)));
  host.innerHTML = '<div role="tabpanel" id="panel-' + index + '" aria-labelledby="tab-' + index + '">' + panels[index] + '</div>';
}
tabs.forEach((tab, index) => tab.addEventListener('click', () => select(index)));
select(0);
const button = document.getElementById('more-button');
button.addEventListener('click', () => {
  const open = button.getAttribute('aria-expanded') === 'true';
  button.setAttribute('aria-expanded', String(!open));
  document.getElementById('more').innerHTML = open ? '' :
    '<span style="display:inline-block;width:60px;border-radius:12px;background:#ddd;padding:4px 8px">Place de marche</span>';
});
</script></body></html>`;

describe('probe on a page with tabs and disclosures', () => {
  it(
    'activates each tab and disclosure and labels what their regions show',
    async () => {
      const { code, stdout } = await probe(STATES_PAGE, ['--width', '1440']);
      expect(code).toBe(EXIT_FINDINGS);
      expect(stdout).toMatch(
        /states: 2 explored \(tab Two, expanded More\), 0 skipped/,
      );
      expect(stdout).toMatch(
        /FAIL inner-scroll div \(section \d+\) \(tab Two\): content hidden in a horizontal scroll area \(900px of content in 300px\)/,
      );
      expect(stdout).toMatch(
        /FAIL pixel-contrast page \(tab Two\): .*"Lost in the grey" in h2/,
      );
      // The docs page of the kinds found is named once, after the findings.
      expect(stdout.match(/^see \S+\/theme\/colors\.md$/gm)).toHaveLength(1);
      expect(stdout).toMatch(
        /FAIL wrapped-chip "Place de marche".* \(expanded More\)/,
      );
      // Nothing of the first load's panel is reported.
      expect(stdout).not.toMatch(/First panel/);
    },
    TIMEOUT_MS,
  );
});

// A page with tabs whose panels differ in height, a hero whose text column is short beside a tall figure, and a narrow
// view whose labels wrap; its source has a breakpoint (md:).
const COMPOSITION_PAGE = `<!doctype html><html><head><style>
  body { margin: 0; font: 16px sans-serif; background: #fff; color: #111 }
</style></head><body>
<section style="display:flex;align-items:flex-start">
  <div style="width:40%"><h1 style="font-size:40px">Title</h1><button style="width:160px;height:56px">Start</button></div>
  <svg width="600" height="800" role="img" aria-label="Figure"><rect width="600" height="800" fill="#99f"/></svg>
</section>
<section>
  <div role="tablist">
    <button role="tab" id="tab-0" aria-selected="true" aria-controls="panel-0" style="width:120px;height:56px">Short</button>
    <button role="tab" id="tab-1" aria-selected="false" aria-controls="panel-1" style="width:120px;height:56px">Tall</button>
  </div>
  <div id="host"></div>
</section>
<section>
  <div style="width:90px;padding:8px;border:1px solid #888;border-radius:16px">
    <div>Net revenue today</div><div>Gross sales total</div><div>Unique visitors</div><div>Refunds</div><div>Chargebacks</div>
  </div>
</section>
<script>
const heights = [100, 400];
const tabs = [...document.querySelectorAll('[role=tab]')];
const host = document.getElementById('host');
function select(index) {
  tabs.forEach((tab, i) => tab.setAttribute('aria-selected', String(i === index)));
  host.innerHTML = '<div role="tabpanel" id="panel-' + index + '" aria-labelledby="tab-' + index + '" style="height:' + heights[index] + 'px">Panel</div>';
}
tabs.forEach((tab, index) => tab.addEventListener('click', () => select(index)));
select(0);
</script></body></html>`;

describe('probe on a page with a composition', () => {
  it(
    'reads the breakpoints of the source, and reports the tab height jump, the empty zone and the compressed view',
    async () => {
      const files = { 'src/App.tsx': '<section className="md:flex" />' };
      const { stdout, io } = await probe(COMPOSITION_PAGE, [], files);
      // md: is 768: the widths are the default ones and 767 and 768.
      for (const width of [390, 767, 768, 1024, 1440])
        expect(stdout, io.err.join('\n')).toMatch(
          new RegExp('\\(width ' + width + ', light\\)'),
        );
      expect(stdout).not.toMatch(/\(width 1023, light\)/);
      expect(stdout).toMatch(
        /WARN tab-height-jump section 2 \[1440px\]: section 2 height changes by 300px between tabs \(Short \d+px, Tall \d+px\): the page jumps/,
      );
      expect(stdout).toMatch(
        /WARN empty-zone section 1 \[1440px\]: empty zone \d+x\d+ at \d+,\d+ beside /,
      );
      // The empty zone is looked for at a desktop width only.
      expect(stdout).not.toMatch(/empty-zone section \d+ \[(390|767|768)px\]/);
      expect(stdout).toMatch(
        /WARN compressed-view div \(section 3\) \[390px\]: view div is too narrow: 3 of 5 labels wrap/,
      );
      // With --width the breakpoints are not read.
      const single = await probe(COMPOSITION_PAGE, ['--width', '1440'], files);
      expect(single.stdout).toMatch(/\(width 1440, light\)/);
      expect(single.stdout).not.toMatch(/\(width 768, light\)/);
    },
    TIMEOUT_MS,
  );
});

// Product views of text: a card of four labels that fit on one line, with a border and a radius. The card with a picture has
// an image of 200 by 120 pixels above its labels.
const CARD_TEXT =
  '<section><div class="card" style="width:260px;padding:8px;border:1px solid #888;border-radius:16px"><div>Net revenue today</div><div>Gross sales</div><div>Unique visitors</div><div>Refunds</div></div></section>';
const CARD_PICTURE =
  '<section><div class="card" style="width:260px;padding:8px;border:1px solid #888;border-radius:16px"><img alt="" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" style="display:block;width:200px;height:120px"><div>Net revenue today</div><div>Gross sales</div><div>Unique visitors</div><div>Refunds</div></div></section>';
const CARDS_PAGE = (cards: string) =>
  '<!doctype html><html><head><style>body { margin: 0; font: 16px sans-serif; background: #fff; color: #111 }</style></head><body>' +
  cards +
  '</body></html>';

describe('probe on a page whose product views are all panels of text', () => {
  it(
    'raises views-alike once, unlabelled, at the desktop widths, and not at a phone width',
    async () => {
      const { code, stdout, io } = await probe(CARDS_PAGE(CARD_TEXT.repeat(5)));
      expect(code, io.err.join('\n')).toBe(EXIT_OK);
      expect(stdout.match(/^WARN views-alike /gm)).toHaveLength(1);
      expect(stdout).toMatch(
        /^WARN views-alike page: 5 of the 5 views are panels of text \(the first: div\.card, section 1\), none holds a picture, a drawing or a chart$/m,
      );
      const phone = await probe(CARDS_PAGE(CARD_TEXT.repeat(5)), [
        '--width',
        '390',
      ]);
      expect(phone.stdout).not.toMatch(/views-alike/);
    },
    TIMEOUT_MS,
  );

  it(
    'is not raised with a picture in two of five views, nor with three views',
    async () => {
      const twoPictures = await probe(
        CARDS_PAGE(CARD_TEXT.repeat(3) + CARD_PICTURE.repeat(2)),
        ['--width', '1440'],
      );
      expect(twoPictures.stdout).not.toMatch(/views-alike/);
      const three = await probe(CARDS_PAGE(CARD_TEXT.repeat(3)), [
        '--width',
        '1440',
      ]);
      expect(three.stdout).not.toMatch(/views-alike/);
    },
    TIMEOUT_MS,
  );

  it(
    'is an INFO accepted line when the project accepts it, and a WARN does not fail the probe',
    async () => {
      const files = {
        '.udixio/design.json': JSON.stringify({
          accept: [
            {
              kind: 'views-alike',
              reason: 'The screen is a list of data cards.',
              agreed: 'the user saw the page and agreed',
            },
          ],
        }),
      };
      const { code, stdout, io } = await probe(
        CARDS_PAGE(CARD_TEXT.repeat(5)),
        ['--width', '1440'],
        files,
      );
      expect(code, io.err.join('\n')).toBe(EXIT_OK);
      expect(stdout).toContain(
        'INFO accepted views-alike page: The screen is a list of data cards. (agreed: the user saw the page and agreed)',
      );
      expect(stdout).not.toMatch(/^WARN views-alike/m);
    },
    TIMEOUT_MS,
  );

  it(
    'gives no views-alike line for a --section: the views are read on the page pass only',
    async () => {
      const { stdout } = await probe(CARDS_PAGE(CARD_TEXT.repeat(5)), [
        '--section',
        '1',
        '--width',
        '1440',
      ]);
      expect(stdout).toMatch(/\(width 1440, light, section 1\)/);
      expect(stdout).not.toMatch(/views-alike/);
    },
    TIMEOUT_MS,
  );
});

// A page whose title touches the cut edge of a clipped field, and whose one action ends at 840px: below the first screen
// of a 1024x768 desktop, inside the 900px one of a 1440x900 desktop.
const FIRST_SCREEN_PAGE = `<!doctype html><html><head><style>
  body { margin: 0; font: 16px sans-serif; background: #fff; color: #111 }
</style></head><body>
<header style="height:60px"><a href="#top" style="display:inline-block;padding:8px 12px;background:#222;color:#fff">Home</a></header>
<section style="position:relative;height:1000px">
  <div class="field" style="position:absolute;left:0;top:0;width:100%;height:300px;background:#99f;clip-path:polygon(0 0, 100% 0, 100% 100%, 0 60%)"></div>
  <h1 style="position:absolute;left:40px;top:150px;margin:0;font-size:40px">Probe title</h1>
  <button style="position:absolute;left:40px;top:740px;height:40px;padding:0 16px;background:#333;color:#fff">Go</button>
</section></body></html>`;

describe('probe on a page with a first screen', () => {
  it(
    'reads the first screen at the widths with a usual height, and a title that touches a clip-path edge',
    async () => {
      const narrow = await probe(FIRST_SCREEN_PAGE, ['--width', '1024']);
      expect(narrow.code, narrow.io.err.join('\n')).toBe(EXIT_OK);
      expect(narrow.stdout).toMatch(/page: height \d+px, viewport 1024x768/);
      expect(narrow.stdout).toMatch(
        /first screen 768px: 1 primary action ending at y 840/,
      );
      expect(narrow.stdout).toMatch(
        /WARN first-screen-action "Go" \(section 2\): ends at y 840, below the first screen \(768px high\)/,
      );
      expect(narrow.stdout).toMatch(
        /WARN text-touching-clip "Probe title" \(section 2\): gap \d+px to the cut edge of div\.field \(clip-path\)/,
      );
      const desktop = await probe(FIRST_SCREEN_PAGE, ['--width', '1440']);
      expect(desktop.stdout).toMatch(/page: height \d+px, viewport 1440x900/);
      expect(desktop.stdout).toMatch(
        /first screen 900px: 1 primary action ending at y 840/,
      );
      expect(desktop.stdout).not.toMatch(/first-screen-action/);
    },
    TIMEOUT_MS,
  );
});

describe('probe as a command', () => {
  it('exits 2 on a usage mistake', async () => {
    const io = recordIo();
    const code = await dispatch(['probe', '--nope'], { ...io });
    expect(code).toBe(EXIT_USAGE);
    expect(io.err.join('\n')).toMatch(/unknown option/);
  });

  it('exits 3, naming what to pass, when there is no server to read the page from', async () => {
    project = await makeProject({ 'package.json': '{}' });
    const io = recordIo();
    const code = await dispatch(['probe', '--project', project.dir], {
      ...io,
      commands: COMMANDS,
    });
    expect(code).toBe(EXIT_INFRASTRUCTURE);
    expect(io.err.join('\n')).toMatch(/probe could not run: .*pass --url/);
  });
});

describe('probe serving the project', () => {
  it(
    'starts the server of the project once, for all the widths it probes',
    async () => {
      project = await makeProject({
        'server.js': COUNTING_SERVER_SCRIPT,
        '.udixio/design.json': JSON.stringify({
          command: 'node server.js {port}',
        }),
      });
      const io = recordIo();
      await runProbe(['--project', project.dir], io);
      const starts = await readFile(join(project.dir, 'starts.log'), 'utf8');
      expect(
        starts.split('\n').filter((line) => line === 'started'),
      ).toHaveLength(1);
      const report = io.out.join('\n');
      // The widths are read side by side, and reported in their order.
      const order = [390, 1024, 1440].map((width) =>
        report.indexOf('width ' + width),
      );
      expect(order.every((at) => at >= 0)).toBe(true);
      expect([...order].sort((a, b) => a - b)).toEqual(order);
    },
    TIMEOUT_MS,
  );
});
describe('probe: accepted findings', () => {
  // A link styled as a button in a 60 px box: its label wraps over more than one line.
  const NARROW_LINK =
    '<!doctype html><body style="margin:0"><main><a href="#" style="display:inline-block;width:60px;padding:8px;background:#222;color:#fff">Ouvrir un compte</a></main></body>';

  it('without an entry, the label is a WARN wrapped-label', async () => {
    const { stdout } = await probe(NARROW_LINK, ['--width', '390']);
    expect(stdout).toMatch(/^WARN wrapped-label "Ouvrir un compte"/m);
  });

  it('with an entry for it, the WARN is printed as an INFO accepted line with its reason', async () => {
    const { stdout } = await probe(NARROW_LINK, ['--width', '390'], {
      '.udixio/design.json': JSON.stringify({
        accept: [
          {
            kind: 'wrapped-label',
            where: 'Ouvrir',
            reason: 'two lines by design',
          },
        ],
      }),
    });
    expect(stdout).toMatch(
      /^INFO accepted wrapped-label "Ouvrir un compte" \(section \d+\): two lines by design$/m,
    );
    expect(stdout).not.toMatch(/^WARN wrapped-label/m);
  });
});

// The contrast of a section is read in it: the pale texts of both sections fail in light, and --section 2 names only the
// second one, as a page (section 2) finding. The page has no header here: its top-level elements are numbered from 1, so
// the second section is section 2. The other checks of the page (overflow, first screen, focus order) stay
// page-wide and are not read for a section.
const PALE_SECTIONS_PAGE = `<!doctype html><html><head><style>
  body { margin: 0; font: 16px sans-serif; background: #fff; color: #111 }
  section { padding: 24px }
  p { color: #ccc }
</style></head><body>
<section id="first"><p>First section, pale text</p></section>
<section id="second"><p>Second section, pale text</p></section>
</body></html>`;

// The text of the second section is readable in light and under 4.5:1 in dark, and so is the text of the first section
// in dark: only --dark reads the failure of the second section, and --section 2 names no failure of the first.
const DARK_SECTION_PAGE = `<!doctype html><html><head><style>
  body { margin: 0; font: 16px sans-serif; background: #fff; color: #111 }
  .dark body { background: #000 }
  section { padding: 24px }
  p { color: #111 }
  .dark #second p { color: #444 }
</style></head><body>
<section id="first"><p>First section, dark text</p></section>
<section id="second"><p>Second section, dark text</p></section>
</body></html>`;

// A heading over a gradient in the second section: its colour is lost in the grey of the gradient on its worst pixels.
const GRADIENT_SECTION_PAGE = `<!doctype html><html><head><style>
  body { margin: 0; font: 16px sans-serif; background: #fff; color: #111 }
  section { padding: 24px }
</style></head><body>
<section id="first"><p>Quiet first section</p></section>
<section id="second"><div style="background:linear-gradient(180deg,#000,#fff);padding:60px 0"><h2 id="lost" style="color:#808080;margin:0;font-size:32px;text-align:center">Lost in the grey</h2></div></section>
</body></html>`;

describe('probe --section reads the contrast of the section', () => {
  it(
    'names the pale text of the section as a page (section 2) FAIL, and not the text of the other section',
    async () => {
      const { code, io, stdout } = await probe(PALE_SECTIONS_PAGE, [
        '--width',
        '1440',
        '--section',
        '2',
      ]);
      expect(code, io.err.join('\n')).toBe(EXIT_FINDINGS);
      expect(stdout).toMatch(
        /FAIL contrast page \(section 2\): \d+(\.\d+)?:1 \(needs 4\.5\) .*"Second section, pale text" in p/,
      );
      expect(stdout).not.toMatch(/First section, pale text/);
      // The findings reach the gate as values too: the same finding, with its level and its kind.
      expect(
        io.found.some(
          (finding) =>
            finding.level === 'FAIL' &&
            finding.kind === 'contrast' &&
            finding.message.startsWith('page (section 2): '),
        ),
      ).toBe(true);
    },
    TIMEOUT_MS,
  );

  it(
    'reads the section in the light scheme: its dark text is not a failure without --dark',
    async () => {
      const { stdout } = await probe(DARK_SECTION_PAGE, [
        '--width',
        '1440',
        '--section',
        '2',
      ]);
      expect(stdout).not.toMatch(/FAIL contrast/);
    },
    TIMEOUT_MS,
  );

  it(
    'reads the section in the dark scheme with --dark, and names only its own text',
    async () => {
      const { code, stdout } = await probe(DARK_SECTION_PAGE, [
        '--width',
        '1440',
        '--section',
        '2',
        '--dark',
      ]);
      expect(code).toBe(EXIT_FINDINGS);
      expect(stdout).toMatch(
        /FAIL contrast page \(section 2\): .*"Second section, dark text" in p/,
      );
      expect(stdout).not.toMatch(/First section, dark text/);
    },
    TIMEOUT_MS,
  );

  it(
    'reads the pixel contrast of the texts of the section over a gradient',
    async () => {
      const { stdout } = await probe(GRADIENT_SECTION_PAGE, [
        '--width',
        '1440',
        '--section',
        '2',
      ]);
      expect(stdout).toMatch(
        /FAIL pixel-contrast page \(section 2\): .*"Lost in the grey" in h2#lost/,
      );
    },
    TIMEOUT_MS,
  );
});

// The frames of the filmstrip are the first viewport of the load, or with --section the section scrolled into view. The
// sections are one viewport each, red, green and blue; the blue one holds the tabs, which the focus order reaches last,
// so the probe has scrolled to the end of the page before the frames are taken.
const FILMSTRIP_PAGE = `<!doctype html><html><head><style>
  body { margin: 0; font: 16px sans-serif; background: #fff; color: #111 }
  section { height: 100vh; box-sizing: border-box; padding: 24px }
  #red { background: #f00 }
  #green { background: #0f0 }
  #blue { background: #00f }
</style></head><body>
<section id="red"><a href="#green">First link</a></section>
<section id="green"><p>Second section</p></section>
<section id="blue">
  <div role="tablist"><button role="tab" id="t1" aria-selected="true" aria-controls="p1">One</button><button role="tab" id="t2" aria-selected="false" aria-controls="p2">Two</button></div>
  <div role="tabpanel" id="p1" aria-labelledby="t1">Panel one</div>
  <div role="tabpanel" id="p2" aria-labelledby="t2" hidden>Panel two</div>
</section>
</body></html>`;

// The grid of a strip at 1440 pixels (stripHtml in filmstrip.ts): four frames a row, each 476 pixels wide and 4 apart, and
// a frame of 1440x900 is 297.5 pixels high. A frame is read at a point of its middle, clear of its caption at the top left.
const STRIP_COLUMNS = 4;
const FRAME_PITCH_X = 480;
const FRAME_PITCH_Y = 301.5;
const FRAME_POINT = { x: 240, y: 150 };

// The file of the probe's look folder that is named.
function lookFile(name: string): string {
  if (project === null) throw new Error('the probe ran on no project');
  return join(project.dir, '.udixio', 'look', name);
}

// The colour of a frame of a strip, as the browser decodes the strip: the PNG is drawn on a canvas and one pixel is read.
async function frameColour(
  browser: Browser,
  file: string,
  index: number,
): Promise<number[]> {
  const png = await readFile(file);
  const point = {
    x: (index % STRIP_COLUMNS) * FRAME_PITCH_X + FRAME_POINT.x,
    y: Math.round(
      Math.floor(index / STRIP_COLUMNS) * FRAME_PITCH_Y + FRAME_POINT.y,
    ),
  };
  const page = await browser.newPage();
  try {
    await page.setContent('<canvas></canvas>');
    return await page.evaluate(
      async ({ src, x, y }) => {
        const image = new Image();
        image.src = src;
        await image.decode();
        const canvas = document.querySelector('canvas') as HTMLCanvasElement;
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const context = canvas.getContext('2d');
        if (!context) throw new Error('no 2D canvas context');
        context.drawImage(image, 0, 0);
        return [...context.getImageData(x, y, 1, 1).data];
      },
      {
        src: 'data:image/png;base64,' + png.toString('base64'),
        ...point,
      },
    );
  } finally {
    await page.close();
  }
}

// The name of the section colour a frame shows, or what it shows when it is none of the three.
function colourName([r, g, b]: number[]): string {
  if (r > 200 && g < 60 && b < 60) return 'red';
  if (g > 200 && r < 60 && b < 60) return 'green';
  if (b > 200 && r < 60 && g < 60) return 'blue';
  return 'none of the three: ' + [r, g, b].join(',');
}

describe('probe --filmstrip takes its frames from the right place', () => {
  let browser: Browser;
  beforeAll(async () => {
    browser = await launchBrowser();
  });
  afterAll(async () => {
    await browser.close();
  });

  it(
    'takes the first viewport of the load when no section is named, though the probe has scrolled the page',
    async () => {
      await probe(FILMSTRIP_PAGE, [
        '--motion',
        '--filmstrip',
        '--width',
        '1440',
      ]);
      expect(
        colourName(await frameColour(browser, lookFile('filmstrip.png'), 0)),
      ).toBe('red');
    },
    TIMEOUT_MS,
  );

  it(
    'takes the section named by --section, scrolled into view, from the moment it is in view',
    async () => {
      await probe(FILMSTRIP_PAGE, [
        '--filmstrip',
        '--width',
        '1440',
        '--section',
        '2',
      ]);
      expect(
        colourName(await frameColour(browser, lookFile('filmstrip.png'), 0)),
      ).toBe('green');
    },
    TIMEOUT_MS,
  );
});

// A page that fits in its first viewport: it does not scroll.
const SHORT_PAGE =
  '<!doctype html><html><body><main><section><h1>Short page</h1><p>One screen, no scroll.</p></section></main></body></html>';

describe('stripNames: the names of the strips in the look folder', () => {
  it('names the load strip and the scroll strip beside it, with the width when the probe reads several widths', () => {
    expect(stripNames(null)).toEqual({
      load: 'filmstrip.png',
      scroll: 'filmstrip-scroll.png',
    });
    expect(stripNames(390)).toEqual({
      load: 'filmstrip-390.png',
      scroll: 'filmstrip-scroll-390.png',
    });
  });
});

// The scroll filmstrip of FILMSTRIP_PAGE at 1440 (a viewport of 900 pixels): the page is three viewports tall, so it is
// scrolled from 0 to 1800 in steps of a quarter of the viewport, 225 pixels, and its nine frames end on the blue section.
// Its section 3, the blue one, is scrolled from 900, where the green section is in view above its top edge, to 1800.
describe('probe --motion --filmstrip writes a scroll filmstrip beside the load one', () => {
  let browser: Browser;
  beforeAll(async () => {
    browser = await launchBrowser();
  });
  afterAll(async () => {
    await browser.close();
  });

  it(
    'frames the page from its top to its bottom, and names its file beside the load filmstrip',
    async () => {
      const { stdout } = await probe(FILMSTRIP_PAGE, [
        '--motion',
        '--filmstrip',
        '--width',
        '1440',
      ]);
      const lines = stdout.split('\n');
      expect(lines).toContain('filmstrip: ' + lookFile('filmstrip.png'));
      expect(lines).toContain(
        'scroll filmstrip: ' + lookFile('filmstrip-scroll.png'),
      );
      const scroll = lookFile('filmstrip-scroll.png');
      expect(colourName(await frameColour(browser, scroll, 0))).toBe('red');
      expect(colourName(await frameColour(browser, scroll, 8))).toBe('blue');
    },
    TIMEOUT_MS,
  );

  it(
    'frames the section named by --section, from the position where its top edge is at the bottom of the viewport',
    async () => {
      await probe(FILMSTRIP_PAGE, [
        '--motion',
        '--filmstrip',
        '--width',
        '1440',
        '--section',
        '3',
      ]);
      const scroll = lookFile('filmstrip-scroll.png');
      expect(colourName(await frameColour(browser, scroll, 0))).toBe('green');
      expect(colourName(await frameColour(browser, scroll, 4))).toBe('blue');
    },
    TIMEOUT_MS,
  );

  it(
    'writes no scroll filmstrip for a page that does not scroll, and says so in one line',
    async () => {
      const { stdout } = await probe(SHORT_PAGE, [
        '--motion',
        '--filmstrip',
        '--width',
        '1440',
      ]);
      expect(stdout.split('\n')).toContain(
        'scroll filmstrip: none, the page does not scroll',
      );
      await expect(stat(lookFile('filmstrip-scroll.png'))).rejects.toThrow();
    },
    TIMEOUT_MS,
  );

  it(
    'says the page does not scroll when a section is named on a page that fits its viewport',
    async () => {
      const { stdout } = await probe(SHORT_PAGE, [
        '--motion',
        '--filmstrip',
        '--width',
        '1440',
        '--section',
        '1',
      ]);
      expect(stdout.split('\n')).toContain(
        'scroll filmstrip: none, the page does not scroll',
      );
    },
    TIMEOUT_MS,
  );

  it(
    'says a --section that names no element has no scroll filmstrip',
    async () => {
      const { stdout } = await probe(FILMSTRIP_PAGE, [
        '--motion',
        '--filmstrip',
        '--width',
        '1440',
        '--section',
        '9',
      ]);
      expect(stdout.split('\n')).toContain(
        'scroll filmstrip: none, no section 9',
      );
      await expect(stat(lookFile('filmstrip-scroll.png'))).rejects.toThrow();
    },
    TIMEOUT_MS,
  );
});

// FILMSTRIP_PAGE with a hidden section after its last one: a --section that names it finds no box.
const HIDDEN_SECTION_PAGE = FILMSTRIP_PAGE.replace(
  '</body>',
  '<section id="hidden" style="display:none">Hidden</section></body>',
);

// The gradient page of the contrast test, on a page three viewports tall: its section is scrolled through, so the scroll
// strip is taken, and the contrast finding of the section stays in the report.
const TALL_GRADIENT_PAGE = GRADIENT_SECTION_PAGE.replace(
  '</body>',
  '<section id="tall" style="height:2000px"></section></body>',
);

// Three viewports tall, its middle section changes colour as it is scrolled (a scroll-linked animation, on its view
// timeline): red, then the section that goes from red to blue while it passes through the viewport, then blue.
const SCROLL_LINKED_PAGE = `<!doctype html><html><head><style>
  body { margin: 0; font: 16px sans-serif; background: #fff; color: #111 }
  section { height: 100vh; box-sizing: border-box }
  #red { background: #f00 }
  #ramp { animation: ramp linear both; animation-timeline: view() }
  @keyframes ramp { from { background: #f00 } to { background: #00f } }
  #blue { background: #00f }
</style></head><body>
<section id="red"></section>
<section id="ramp"></section>
<section id="blue"></section>
</body></html>`;

describe('probe --filmstrip and --motion: the strips that cannot be taken, and the motion they frame', () => {
  let browser: Browser;
  beforeAll(async () => {
    browser = await launchBrowser();
  });
  afterAll(async () => {
    await browser.close();
  });

  it(
    'writes the load filmstrip alone without --motion: no scroll filmstrip, and no line for it',
    async () => {
      const { stdout } = await probe(FILMSTRIP_PAGE, [
        '--filmstrip',
        '--width',
        '1440',
      ]);
      const lines = stdout.split('\n');
      expect(lines).toContain('filmstrip: ' + lookFile('filmstrip.png'));
      expect(lines.some((line) => line.startsWith('scroll filmstrip'))).toBe(
        false,
      );
      await expect(stat(lookFile('filmstrip-scroll.png'))).rejects.toThrow();
    },
    TIMEOUT_MS,
  );

  it(
    'says a --section that names an element with no box has no scroll filmstrip',
    async () => {
      const { stdout } = await probe(HIDDEN_SECTION_PAGE, [
        '--motion',
        '--filmstrip',
        '--width',
        '1440',
        '--section',
        '#hidden',
      ]);
      expect(stdout.split('\n')).toContain(
        'scroll filmstrip: none, the section has no box',
      );
      await expect(stat(lookFile('filmstrip-scroll.png'))).rejects.toThrow();
    },
    TIMEOUT_MS,
  );

  it(
    'removes the scroll filmstrip an earlier run left, when this run writes none',
    async () => {
      const { stdout } = await probe(
        SHORT_PAGE,
        ['--motion', '--filmstrip', '--width', '1440'],
        { '.udixio/look/filmstrip-scroll.png': 'an earlier run' },
      );
      expect(stdout.split('\n')).toContain(
        'scroll filmstrip: none, the page does not scroll',
      );
      await expect(stat(lookFile('filmstrip-scroll.png'))).rejects.toThrow();
    },
    TIMEOUT_MS,
  );

  it(
    'keeps the findings and the exit code when a strip cannot be written, and says why in its line',
    async () => {
      const { code, io, stdout } = await probe(
        TALL_GRADIENT_PAGE,
        ['--motion', '--filmstrip', '--width', '1440', '--section', '2'],
        {
          // A directory where each strip goes: nothing can be written there.
          '.udixio/look/filmstrip.png/kept': 'a directory',
          '.udixio/look/filmstrip-scroll.png/kept': 'a directory',
        },
      );
      expect(code, io.err.join('\n')).toBe(EXIT_FINDINGS);
      expect(stdout).toMatch(
        /FAIL pixel-contrast page \(section 2\): .*"Lost in the grey" in h2#lost/,
      );
      const lines = stdout.split('\n');
      expect(
        lines.some((line) =>
          line.startsWith('filmstrip: none, could not be taken: '),
        ),
      ).toBe(true);
      expect(
        lines.some((line) =>
          line.startsWith('scroll filmstrip: none, could not be taken: '),
        ),
      ).toBe(true);
    },
    TIMEOUT_MS,
  );

  it(
    'frames the scroll-linked animation at the positions it plays: its intermediate frames differ',
    async () => {
      await probe(SCROLL_LINKED_PAGE, [
        '--motion',
        '--filmstrip',
        '--width',
        '1440',
      ]);
      const scroll = lookFile('filmstrip-scroll.png');
      // The nine frames are at 0, 225, ... 1800 px. A frame is read about 454 px down its viewport, so the animated section
      // is under the point from 446 px to 1346 px: the frames at 450, 675, 900 and 1125 px show it, each in another colour.
      const colours: number[][] = [];
      for (let index = 0; index < 9; index++)
        colours.push(await frameColour(browser, scroll, index));
      expect(colourName(colours[0])).toBe('red');
      expect(colourName(colours[8])).toBe('blue');
      const playing = new Set(
        colours.slice(2, 6).map((colour) => colour.join(',')),
      );
      expect(playing.size).toBe(4);
    },
    TIMEOUT_MS,
  );
});

// Three sections, each 1000 pixels tall: the first holds a loop (the dot pulses, its keyframes come back to where they
// started) and an appear (the title fades in at the load); the second a reveal (its card rises when the section comes
// into view); the third a scrub (a bar grows with the scroll of its view timeline).
const PLAN_PAGE = `<!doctype html><html><head><style>
  body { margin: 0; font: 16px sans-serif; background: #fff; color: #111 }
  section { height: 1000px; box-sizing: border-box; padding: 24px }
  @keyframes fade { from { opacity: 0 } to { opacity: 1 } }
  @keyframes pulse { 0%, 100% { opacity: 1 } 50% { opacity: 0.3 } }
  @keyframes rise { from { opacity: 0; transform: translateY(40px) } to { opacity: 1; transform: none } }
  @keyframes grow { from { transform: scaleX(0) } to { transform: scaleX(1) } }
  @keyframes hold { from { opacity: 1 } to { opacity: 1 } }
  h1 { font-size: 40px; animation: fade 500ms ease both }
  .dot { display: block; width: 20px; height: 20px; background: #333; animation: pulse 1200ms ease-in-out infinite }
  .card { opacity: 0 }
  .in .card { animation: rise 600ms ease-out both }
  .bar { height: 8px; background: #333; transform-origin: left; animation: grow linear both; animation-timeline: view() }
  .tick { opacity: 0 }
  .in .tick { animation: rise 600ms ease-out both }
  .in .still { animation: hold 600ms linear }
</style></head><body>
<section><h1>Title</h1><span class="dot"></span></section>
<section><div class="card">Card</div></section>
<section><div class="bar"></div><div class="tick">Tick</div><span class="still">Still</span></section>
<script>
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) if (entry.isIntersecting) entry.target.classList.add('in');
  }, { threshold: 0.2 });
  for (const section of document.querySelectorAll('section')) observer.observe(section);
</script></body></html>`;

// Ten sections of which the second to the tenth reveal a card when they come into view. The scroll pass takes longer
// than the sampler's window after the load: the sampler must stay on through it for the last cards to be seen.
const LONG_PAGE = `<!doctype html><html><head><style>
  body { margin: 0; font: 16px sans-serif; background: #fff; color: #111 }
  section { height: 1000px; box-sizing: border-box; padding: 24px }
  @keyframes rise { from { opacity: 0; transform: translateY(40px) } to { opacity: 1; transform: none } }
  .card { opacity: 0 }
  .in .card { animation: rise 600ms ease-out both }
</style></head><body>
<section><h1>Title</h1></section>
${Array.from({ length: 9 }, (_, index) => '<section><div class="card">Card ' + (index + 2) + '</div></section>').join('\n')}
<script>
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) if (entry.isIntersecting) entry.target.classList.add('in');
  }, { threshold: 0.2 });
  for (const section of document.querySelectorAll('section')) observer.observe(section);
</script></body></html>`;

// A loop in section 1 that rests paused once its section is out of view, as an IntersectionObserver pauses it.
const PAUSED_LOOP_PAGE = `<!doctype html><html><head><style>
  body { margin: 0; font: 16px sans-serif; background: #fff }
  section { height: 1000px; box-sizing: border-box; padding: 24px }
  @keyframes pulse { 0%, 100% { opacity: 1 } 50% { opacity: 0.3 } }
  .dot { display: block; width: 20px; height: 20px; background: #333; animation: pulse 1200ms ease-in-out infinite }
</style></head><body>
<section><span class="dot"></span></section>
<section><p>Second</p></section>
<section><p>Third</p></section>
<script>
  const dot = document.querySelector('.dot');
  new IntersectionObserver(([entry]) => {
    dot.style.animationPlayState = entry.isIntersecting ? 'running' : 'paused';
  }).observe(dot);
</script></body></html>`;

// A bar that grows as it scrolls through the viewport: an animation on a view timeline, which is a scrub and nothing else.
const VIEW_TIMELINE_PAGE = `<!doctype html><html><head><style>
  body { margin: 0; font: 16px sans-serif; background: #fff }
  section { height: 1000px; box-sizing: border-box; padding: 24px }
  @keyframes grow { from { transform: scaleX(0) } to { transform: scaleX(1) } }
  .bar { height: 8px; width: 300px; background: #333; transform-origin: left; animation: grow linear both; animation-timeline: view() }
  @media (prefers-reduced-motion: reduce) { .bar { animation: none } }
</style></head><body>
<section><div class="bar"></div></section>
<section><p>Second</p></section>
</body></html>`;

// A card at the bottom of a section three viewports tall: it rises when it comes into view, and only a scroll through the
// section reaches it.
const TALL_SECTION_PAGE = `<!doctype html><html><head><style>
  body { margin: 0; font: 16px sans-serif; background: #fff }
  section { position: relative; height: 1000px; box-sizing: border-box; padding: 24px }
  section.tall { height: 2700px }
  @keyframes rise { from { opacity: 0; transform: translateY(40px) } to { opacity: 1; transform: none } }
  .card { position: absolute; left: 24px; top: 2400px; width: 200px; height: 40px; background: #333; color: #fff; opacity: 0 }
  .card.in { animation: rise 600ms ease-out both }
</style></head><body>
<section><p>First</p></section>
<section class="tall"><p>Second</p><div class="card">Card</div></section>
<script>
  const card = document.querySelector('.card');
  new IntersectionObserver((entries) => {
    for (const entry of entries) if (entry.isIntersecting) entry.target.classList.add('in');
  }, { threshold: 0.5 }).observe(card);
</script></body></html>`;

// A section that starts inside the first viewport and runs on below it: its card sits in the lower part of it.
const LOWER_PART_PAGE = `<!doctype html><html><head><style>
  body { margin: 0; font: 16px sans-serif; background: #fff }
  section { position: relative; height: 2000px; box-sizing: border-box; padding: 24px }
  @keyframes rise { from { opacity: 0; transform: translateY(40px) } to { opacity: 1; transform: none } }
  .card { position: absolute; left: 24px; top: 1500px; width: 200px; height: 40px; background: #333; color: #fff; opacity: 0 }
  .card.in { animation: rise 600ms ease-out both }
</style></head><body>
<section><p>First</p><div class="card">Card</div></section>
<script>
  const card = document.querySelector('.card');
  new IntersectionObserver((entries) => {
    for (const entry of entries) if (entry.isIntersecting) entry.target.classList.add('in');
  }, { threshold: 0.5 }).observe(card);
</script></body></html>`;

// A spinner that turns for a second, then stops: its class is removed, which cancels its animation while the element stays
// in its section (a removed element is in no section, so the probe does not judge it).
const SPINNER_PAGE = `<!doctype html><html><head><style>
  body { margin: 0; font: 16px sans-serif; background: #fff }
  section { height: 1000px; box-sizing: border-box; padding: 24px }
  @keyframes spin { to { transform: rotate(360deg) } }
  .spinner { display: block; width: 32px; height: 32px; border: 4px solid #888; border-top-color: #333; border-radius: 50% }
  .spinning { animation: spin 1s linear infinite }
</style></head><body>
<section><span class="spinner spinning"></span></section>
<section><p>Second</p></section>
<script>
  setTimeout(() => document.querySelector('.spinner').classList.remove('spinning'), 1000);
</script></body></html>`;

describe('probe --motion against the motion plan of plan.md', () => {
  it(
    'reads each section line against what the section moves by: a planned verb that is not seen, and a seen verb that is not planned',
    async () => {
      const { stdout, io } = await probe(
        PLAN_PAGE,
        ['--motion', '--width', '1440'],
        {
          'plan.md': [
            'Motion 1: loop, appear: the dot pulses; the title fades in.',
            'Motion 2: reveal, scrub: the card rises as it comes into view.',
            'Motion 3: none',
          ].join('\n'),
        },
      );
      expect(stdout, io.err.join('\n')).toMatch(
        /\(width 1440, light, motion\)/,
      );
      expect(stdout).toMatch(
        /^WARN motion-planned-missing section 2: the plan says scrub, none seen$/m,
      );
      expect(stdout).toMatch(
        /^WARN motion-unplanned section 3: grow \S+ on div\.bar \(1 animation\) is not in the plan: it counts as a scrub, it follows the scroll \(Motion 3: none\)$/m,
      );
      // The loop, the appear and the reveal are seen where the plan puts them.
      expect(stdout).not.toMatch(/motion-planned-missing section 1/);
      expect(stdout).not.toMatch(
        /motion-planned-missing section \d+: the plan says reveal/,
      );
      // The seen lines name each verb with its own count, and the scroll only for the verb the scroll showed.
      expect(stdout).toMatch(
        /^INFO motion-planned-seen section 1: the plan says loop, appear: loop seen on 1 element; appear seen on 1 element$/m,
      );
      expect(stdout).toMatch(
        /^INFO motion-planned-seen section 2: the plan says reveal: seen on 1 element, with the scroll$/m,
      );
      expect(stdout).toMatch(
        /^WARN motion-planned-missing section 2: the plan says scrub, none seen$/m,
      );
      expect(stdout).toMatch(
        /^WARN motion-unplanned section 3: rise 600ms on div\.tick \(1 animation\) is not in the plan: it counts as an appear or a reveal, it started when the page was scrolled \(Motion 3: none\)$/m,
      );
      // Keyframes that never change are not an animation of the plan's verbs: the same reveal, unchanging, is ignored.
      expect(stdout).not.toMatch(/motion-unplanned section 3: hold/);
      expect(stdout).not.toMatch(/motion-unplanned section [12]/);
    },
    TIMEOUT_MS,
  );

  it(
    'sees a loop paused out of view as the loop it is: the sampler keeps that it ran',
    async () => {
      const { stdout, io } = await probe(
        PAUSED_LOOP_PAGE,
        ['--motion', '--width', '1440'],
        {
          'plan.md':
            'Motion 1: loop: the dot pulses.\nMotion 2: none\nMotion 3: none',
        },
      );
      expect(stdout, io.err.join('\n')).toMatch(
        /\(width 1440, light, motion\)/,
      );
      // The plan is read: an unreadable or missing Motion line would leave section 1 unjudged, and pass.
      expect(stdout).not.toMatch(/motion-plan-(unreadable|missing)/);
      expect(stdout).not.toMatch(
        /motion-(planned-missing|unplanned) section 1/,
      );
    },
    TIMEOUT_MS,
  );

  it(
    'a scroll-driven animation is a scrub and nothing else: the plan that says scrub has no finding, the plan that says appear misses it',
    async () => {
      const scrub = await probe(
        VIEW_TIMELINE_PAGE,
        ['--motion', '--width', '1440'],
        {
          'plan.md': 'Motion 1: scrub: the bar grows.\nMotion 2: none',
        },
      );
      expect(scrub.stdout, scrub.io.err.join('\n')).toMatch(
        /\(width 1440, light, motion\)/,
      );
      expect(scrub.stdout).not.toMatch(/motion-plan-(unreadable|missing)/);
      expect(scrub.stdout).not.toMatch(
        /motion-(planned-missing|unplanned) section 1/,
      );
      const appear = await probe(
        VIEW_TIMELINE_PAGE,
        ['--motion', '--width', '1440'],
        {
          'plan.md': 'Motion 1: appear: the bar grows.\nMotion 2: none',
        },
      );
      expect(appear.stdout).not.toMatch(/motion-plan-(unreadable|missing)/);
      expect(appear.stdout).toMatch(
        /^WARN motion-planned-missing section 1: the plan says appear, none seen$/m,
      );
      expect(appear.stdout).toMatch(
        /^WARN motion-unplanned section 1: grow auto on div\.bar \(1 animation\) is not in the plan: it counts as a scrub, it follows the scroll \(Motion 1: appear\)$/m,
      );
    },
    TIMEOUT_MS,
  );

  it(
    'does not count a loop that has stopped: a spinner whose animation is cancelled after a second gives no unplanned loop',
    async () => {
      const { stdout, io } = await probe(
        SPINNER_PAGE,
        ['--motion', '--width', '1440'],
        { 'plan.md': 'Motion 1: none\nMotion 2: none' },
      );
      expect(stdout, io.err.join('\n')).toMatch(
        /\(width 1440, light, motion\)/,
      );
      expect(stdout).not.toMatch(/motion-plan-(unreadable|missing)/);
      expect(stdout).not.toMatch(/motion-unplanned/);
    },
    TIMEOUT_MS,
  );

  it(
    'sees a reveal at the bottom of a section three viewports tall: the scroll pass goes through the section',
    async () => {
      const { stdout, io } = await probe(
        TALL_SECTION_PAGE,
        ['--motion', '--width', '1440'],
        { 'plan.md': 'Motion 1: none\nMotion 2: reveal: the card rises.' },
      );
      expect(stdout, io.err.join('\n')).toMatch(
        /\(width 1440, light, motion\)/,
      );
      expect(stdout).not.toMatch(/motion-plan-(unreadable|missing)/);
      expect(stdout).not.toMatch(
        /motion-(planned-missing|unplanned) section 2/,
      );
    },
    TIMEOUT_MS,
  );

  it(
    'sees a reveal in the lower part of a section that starts inside the first viewport',
    async () => {
      const { stdout, io } = await probe(
        LOWER_PART_PAGE,
        ['--motion', '--width', '1440'],
        { 'plan.md': 'Motion 1: reveal: the card rises.' },
      );
      expect(stdout, io.err.join('\n')).toMatch(
        /\(width 1440, light, motion\)/,
      );
      expect(stdout).not.toMatch(/motion-plan-(unreadable|missing)/);
      expect(stdout).not.toMatch(
        /motion-(planned-missing|unplanned) section 1/,
      );
    },
    TIMEOUT_MS,
  );

  it(
    'keeps the sampler on through the scroll pass, so the cards far down the page are seen',
    async () => {
      const plan = Array.from({ length: 10 }, (_, index) =>
        index === 0
          ? 'Motion 1: none'
          : 'Motion ' + (index + 1) + ': reveal: the card rises.',
      ).join('\n');
      const { stdout, io } = await probe(
        LONG_PAGE,
        ['--motion', '--width', '1440'],
        {
          'plan.md': plan,
        },
      );
      expect(stdout, io.err.join('\n')).toMatch(
        /\(width 1440, light, motion\)/,
      );
      expect(stdout).not.toMatch(/motion-planned-missing/);
      expect(stdout).not.toMatch(/motion-unplanned/);
    },
    TIMEOUT_MS,
  );
});

const BALL_PAGE = `<!doctype html><html><head><style>
  body { margin: 0; font: 16px sans-serif; background: #fff }
  section { position: relative; height: 300px }
  @keyframes roll { from { transform: translateX(0) } to { transform: translateX(400px) } }
  @keyframes fade { from { opacity: 0 } to { opacity: 1 } }
  .ball, .fade { position: absolute; left: 100px; width: 40px; height: 40px; background: #333 }
  .ball { top: 40px; border-radius: 50%; animation: roll 1500ms linear both }
  .fade { top: 200px; animation: fade 1500ms linear both }
</style></head><body><section><div class="ball"></div><div class="fade"></div></section></body></html>`;

// The trace lines of the text: "  trace <selector> (section <n>): <t> ms <x>,<y> ...". The animation lines have no trace.
const traceLinesOf = (stdout: string): string[] =>
  stdout.split('\n').filter((line) => /^ {2}trace /.test(line));

// A grey box that grows, next to a neighbour that only fades in 0 ms: the box is traced, the neighbour shifts with the
// layout and changes nothing.
const GROW_PAGE = `<!doctype html><html><head><style>
  body { margin: 0; font: 16px sans-serif; background: #fff }
  section { position: relative; height: 300px; display: flex; align-items: flex-start }
  @keyframes grow { from { width: 40px } to { width: 240px } }
  @keyframes fade { from { opacity: 0 } to { opacity: 1 } }
  .grow { height: 40px; background: #333; animation: grow 1500ms linear both }
  .tip { width: 40px; height: 40px; background: #666; animation: fade 0ms linear both }
</style></head><body><section><div class="grow"></div><div class="tip"></div></section></body></html>`;

describe('probe --motion lists the path of each moving element', () => {
  it('prints a line for the ball, from its top-left corner in page pixels, and one for the fade after it, with its opacity', async () => {
    const { stdout, io } = await probe(BALL_PAGE, [
      '--motion',
      '--width',
      '1440',
    ]);
    expect(stdout, io.err.join('\n')).toMatch(
      /^moving elements in the first 6 s, top-left in page pixels \(2\):$/m,
    );
    const lines = traceLinesOf(stdout);
    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatch(/^ {2}trace div\.ball \(section 1\): /);
    const xs = [...lines[0].matchAll(/ms (\d+),40\b/g)].map((match) =>
      Number(match[1]),
    );
    expect(xs.length).toBeGreaterThan(1);
    expect(xs.length).toBeLessThanOrEqual(8);
    expect(xs).toEqual([...xs].sort((a, b) => a - b));
    expect(xs[xs.length - 1]).toBe(500);
    // The fade does not travel: its corner stays at 100,200, and its opacity is printed, from its start to 1.
    expect(lines[1]).toMatch(
      /^ {2}trace div\.fade \(section 1\): \d+ ms 100,200 opacity \S+ -> .*opacity 1$/,
    );
  });

  it('has the traces in --json', async () => {
    const { stdout, io } = await probe(BALL_PAGE, [
      '--motion',
      '--width',
      '1440',
      '--json',
    ]);
    const json = JSON.parse(stdout) as {
      traces: { traces: { selector: string }[]; more: number };
    };
    expect(
      json.traces.traces.map((trace) => trace.selector),
      io.err.join('\n'),
    ).toEqual(['div.ball', 'div.fade']);
    expect(json.traces.more).toBe(0);
  });

  it('lists no element that only shifts with the layout: its animation changes nothing', async () => {
    const { stdout, io } = await probe(GROW_PAGE, [
      '--motion',
      '--width',
      '1440',
    ]);
    expect(stdout, io.err.join('\n')).toMatch(
      /^moving elements in the first 6 s, top-left in page pixels \(1\):$/m,
    );
    const lines = traceLinesOf(stdout);
    expect(lines).toHaveLength(1);
    // The box grows from 40 to 240 pixels at its corner, which does not move: the size is printed, the opacity is not.
    expect(lines[0]).toMatch(
      /^ {2}trace div\.grow \(section 1\): \d+ ms 0,0 \d+x40 -> .* \d+ ms 0,0 240x40$/,
    );
  });
});

// A loop at the top of a long page: the scroll pass moves it out of view, and nothing pauses it.
const RIBBON_PAGE = `<!doctype html><html><head><style>
  body { margin: 0; font: 16px sans-serif; background: #fff }
  section { height: 1000px; box-sizing: border-box; padding: 24px }
  @keyframes drift { from { transform: translateX(0) } to { transform: translateX(300px) } }
  .ribbons { width: 200px; height: 40px; background: #333; animation: drift 26000ms linear infinite alternate }
${'`'}</style></head><body>
<section><div class="ribbons"></div></section>
<section><p>Second</p></section>
<section><p>Third</p></section>
<section><p>Fourth</p></section>
</body></html>`;

describe('probe --motion finds the loops that keep running out of view', () => {
  it(
    'warns about a loop at the top of a long page that nothing pauses once the page has scrolled away from it',
    async () => {
      const { stdout, io } = await probe(RIBBON_PAGE, [
        '--motion',
        '--width',
        '1440',
      ]);
      expect(stdout, io.err.join('\n')).toMatch(
        /\(width 1440, light, motion\)/,
      );
      expect(stdout).toMatch(
        /^WARN loop-offscreen div\.ribbons \(section 1\): drift 26000ms runs out of view \(\d+ ms seen\): pause it out of view$/m,
      );
    },
    TIMEOUT_MS,
  );

  it(
    'gives nothing for the same loop when an IntersectionObserver pauses it out of view',
    async () => {
      const paused = RIBBON_PAGE.replace(
        '</body>',
        `<script>
          const ribbons = document.querySelector('.ribbons');
          new IntersectionObserver(([entry]) => {
            ribbons.style.animationPlayState = entry.isIntersecting ? 'running' : 'paused';
          }).observe(ribbons);
        </script></body>`,
      );
      const { stdout, io } = await probe(paused, [
        '--motion',
        '--width',
        '1440',
      ]);
      expect(stdout, io.err.join('\n')).toMatch(
        /\(width 1440, light, motion\)/,
      );
      expect(stdout).not.toMatch(/loop-offscreen/);
    },
    TIMEOUT_MS,
  );

  it(
    'gives nothing for a loop fixed in the view, which never leaves it',
    async () => {
      const fixed = RIBBON_PAGE.replace(
        '.ribbons { width',
        '.ribbons { position: fixed; top: 0; left: 0; width',
      );
      const { stdout, io } = await probe(fixed, [
        '--motion',
        '--width',
        '1440',
      ]);
      expect(stdout, io.err.join('\n')).toMatch(
        /\(width 1440, light, motion\)/,
      );
      expect(stdout).not.toMatch(/loop-offscreen/);
    },
    TIMEOUT_MS,
  );

  it(
    'gives nothing on a page that does not scroll, whatever runs outside its view',
    async () => {
      const short = `<!doctype html><html><head><style>
        body { margin: 0; font: 16px sans-serif }
        @keyframes drift { from { transform: translateX(0) } to { transform: translateX(300px) } }
        .ribbons { position: absolute; left: -2000px; top: 0; width: 200px; height: 40px; background: #333; animation: drift 26000ms linear infinite alternate }
      </style></head><body><section style="height:300px"><div class="ribbons"></div></section></body></html>`;
      const { stdout, io } = await probe(short, [
        '--motion',
        '--width',
        '1440',
      ]);
      expect(stdout, io.err.join('\n')).toMatch(
        /\(width 1440, light, motion\)/,
      );
      expect(stdout).not.toMatch(/loop-offscreen/);
    },
    TIMEOUT_MS,
  );
});

// Loops in one screen: the ribbons (one group), the logo band and the pulse (one group each).
const CROWD_STYLE =
  '<style>body { margin: 0; font: 16px sans-serif; background: #fff } section { height: 800px; box-sizing: border-box; padding: 24px } @keyframes drift { from { transform: translateX(0) } to { transform: translateX(300px) } } @keyframes pulse { from { opacity: 0.2 } to { opacity: 1 } } .ribbons { width: 200px; height: 40px; background: #333; animation: drift 26000ms linear infinite alternate } .logos { margin: 0; padding: 0; list-style: none; animation: pulse 2000ms linear infinite alternate } .logos li { width: 80px; height: 20px; background: #888 } .pulse { display: inline-block; width: 40px; height: 40px; background: #c33; animation: pulse 1500ms linear infinite alternate }</style>';
const CROWD_ROWS = {
  ribbons: '<div class="row"><div class="ribbons"></div></div>',
  logos:
    '<div class="row"><ul class="logos"><li>Acme</li><li>Globex</li></ul></div>',
  pulse: '<div class="row"><span class="pulse"></span></div>',
};
const crowdPage = (rows: string): string =>
  '<!doctype html><html><head>' +
  CROWD_STYLE +
  '</head><body><section>' +
  rows +
  '</section><section><p>Second</p></section></body></html>';

describe('probe --motion warns when more than two groups of loops run in one screen', () => {
  it(
    'warns once, at the first place, when a third group of loops runs in the same screen',
    async () => {
      const { stdout, io } = await probe(
        crowdPage(CROWD_ROWS.ribbons + CROWD_ROWS.logos + CROWD_ROWS.pulse),
        ['--motion', '--width', '1440'],
      );
      expect(stdout, io.err.join(' ')).toContain('(width 1440, light, motion)');
      expect(stdout).toContain(
        'WARN motion-crowded section 1: 3 loops run in one screen (div.ribbons, ul.logos, span.pulse): the signature and one other at most',
      );
      expect(
        stdout
          .split('\n')
          .filter((line) => line.startsWith('WARN motion-crowded')),
      ).toEqual([
        'WARN motion-crowded section 1: 3 loops run in one screen (div.ribbons, ul.logos, span.pulse): the signature and one other at most',
      ]);
    },
    TIMEOUT_MS,
  );

  it(
    'gives nothing for two groups of loops, the signature and one other',
    async () => {
      const { stdout, io } = await probe(
        crowdPage(CROWD_ROWS.ribbons + CROWD_ROWS.logos),
        ['--motion', '--width', '1440'],
      );
      expect(stdout, io.err.join(' ')).toContain('(width 1440, light, motion)');
      expect(stdout).not.toContain('motion-crowded');
    },
    TIMEOUT_MS,
  );

  it(
    'counts the three ribbons of one signature, which are siblings, as one group',
    async () => {
      const signature =
        '<div class="signature"><div class="ribbons"></div><div class="ribbons"></div><div class="ribbons"></div></div>';
      const { stdout, io } = await probe(
        crowdPage(signature + CROWD_ROWS.logos),
        ['--motion', '--width', '1440'],
      );
      expect(stdout, io.err.join(' ')).toContain('(width 1440, light, motion)');
      expect(stdout).not.toContain('motion-crowded');
    },
    TIMEOUT_MS,
  );
});

// The banner grows over 600 ms and pushes the text under it, which is in its own section.
const BANNER_BASE =
  'body { margin: 0; font: 16px sans-serif } section { padding: 24px; box-sizing: border-box }';
const BANNER_HEIGHT_STYLE =
  '<style>' +
  BANNER_BASE +
  ' .banner { background: #333; height: 0px; animation: grow 600ms ease-out 300ms both } @keyframes grow { from { height: 0px } to { height: 120px } }</style>';
const BANNER_TRANSFORM_STYLE =
  '<style>' +
  BANNER_BASE +
  ' .banner { background: #333; height: 120px; transform-origin: top; animation: grow 600ms ease-out 300ms both } @keyframes grow { from { transform: scaleY(0) } to { transform: scaleY(1) } }</style>';
const BANNER_STILL_STYLE =
  '<style>' +
  BANNER_BASE +
  ' .banner { background: #333; height: 0px }</style>';
const bannerPage = (style: string, banner: string): string =>
  '<!doctype html><html><head>' +
  style +
  '</head><body><section>' +
  banner +
  '<p>Text under the banner</p></section><section><p>Second</p></section></body></html>';

describe('probe --motion warns about a motion that moves the layout', () => {
  it(
    'warns about an animation of the height that pushes the text under it, in its section',
    async () => {
      const { stdout, io } = await probe(
        bannerPage(BANNER_HEIGHT_STYLE, '<div class="banner"></div>'),
        ['--motion', '--width', '1440'],
      );
      expect(stdout, io.err.join(' ')).toContain('(width 1440, light, motion)');
      expect(stdout).toContain(
        'WARN motion-layout-shift div.banner (section 1): height 0px -> 120px pushes 1 element by up to 120px: animate a transform, or reserve the space',
      );
    },
    TIMEOUT_MS,
  );

  it(
    'gives nothing for the same banner growing with a transform, which moves nothing in the layout',
    async () => {
      const { stdout, io } = await probe(
        bannerPage(BANNER_TRANSFORM_STYLE, '<div class="banner"></div>'),
        ['--motion', '--width', '1440'],
      );
      expect(stdout, io.err.join(' ')).toContain('(width 1440, light, motion)');
      expect(stdout).not.toContain('motion-layout-shift');
    },
    TIMEOUT_MS,
  );

  it(
    'gives nothing for a height that changes without any animation',
    async () => {
      const late =
        '<div class="banner"></div><script>setTimeout(function () { document.querySelector(".banner").style.height = "120px"; }, 1500);</script>';
      const { stdout, io } = await probe(bannerPage(BANNER_STILL_STYLE, late), [
        '--motion',
        '--width',
        '1440',
      ]);
      expect(stdout, io.err.join(' ')).toContain('(width 1440, light, motion)');
      expect(stdout).not.toContain('motion-layout-shift');
    },
    TIMEOUT_MS,
  );

  it(
    'gives nothing for a late block that moves the text, beside a banner that is out of the flow',
    async () => {
      // The banner grows out of the flow for 3 s. At 1 s a timer, not an animation, makes the block above the text taller:
      // only the text moves, and the banner that is out of the flow moves nothing by its size.
      const html =
        '<!doctype html><html><head><style>body { margin: 0; font: 16px sans-serif } section { position: relative; padding: 24px; box-sizing: border-box; height: 400px } .late { height: 0px } .banner { position: absolute; top: 0; left: 0; right: 0; background: #333; height: 0px; animation: grow 3000ms ease-out both } @keyframes grow { from { height: 0px } to { height: 120px } }</style></head><body>' +
        '<section><div class="late"></div><div class="banner"></div><p>Text under the late block</p></section>' +
        '<script>setTimeout(function () { document.querySelector(".late").style.height = "80px"; }, 1000);</script></body></html>';
      const { stdout, io } = await probe(html, ['--motion', '--width', '1440']);
      expect(stdout, io.err.join(' ')).toContain('(width 1440, light, motion)');
      expect(stdout).not.toContain('motion-layout-shift');
    },
    TIMEOUT_MS,
  );

  it(
    'gives nothing for a late block that moves the text while a banner below it waits out its delay',
    async () => {
      // The banner starts to grow only after 10 s: at 1 s, when the block above it moves the banner and the text, it has
      // not started to move anything.
      const html =
        '<!doctype html><html><head><style>body { margin: 0; font: 16px sans-serif } section { padding: 24px; box-sizing: border-box; height: 400px } .late { height: 0px } .banner { background: #333; height: 0px; animation: grow 600ms ease-out 10s both } @keyframes grow { from { height: 0px } to { height: 120px } }</style></head><body>' +
        '<section><div class="late"></div><div class="banner"></div><p>Text under the late block</p></section>' +
        '<script>setTimeout(function () { document.querySelector(".late").style.height = "80px"; }, 1000);</script></body></html>';
      const { stdout, io } = await probe(html, ['--motion', '--width', '1440']);
      expect(stdout, io.err.join(' ')).toContain('(width 1440, light, motion)');
      expect(stdout).not.toContain('motion-layout-shift');
    },
    TIMEOUT_MS,
  );

  it(
    'warns about a height that is the sixth of the changed properties of its animation',
    async () => {
      // The properties of the keyframes come in the order the browser keeps them: the height is past the fourth, and the sampler keeps it.
      const SIX_STYLE =
        '<style>' +
        BANNER_BASE +
        ' .banner { background: #333; height: 0px; animation: grow 600ms ease-out 300ms both } @keyframes grow { from { background-color: #000; border-radius: 0px; box-shadow: none; color: #000; filter: none; height: 0px } to { background-color: #fff; border-radius: 8px; box-shadow: 0 0 2px #000; color: #fff; filter: blur(1px); height: 120px } }</style>';
      const { stdout, io } = await probe(
        bannerPage(SIX_STYLE, '<div class="banner"></div>'),
        ['--motion', '--width', '1440'],
      );
      expect(stdout, io.err.join(' ')).toContain('(width 1440, light, motion)');
      expect(stdout).toContain(
        'WARN motion-layout-shift div.banner (section 1): height 0px -> 120px pushes 1 element by up to 120px: animate a transform, or reserve the space',
      );
    },
    TIMEOUT_MS,
  );

  it(
    'gives no loop-offscreen for a loop on an element with no box: it is neither in the viewport nor out of it',
    async () => {
      // A loop that Web Animations runs on an element with display none: the element has no box, so it is not out of view.
      const html =
        '<!doctype html><html><head><style>body { margin: 0; font: 16px sans-serif } section { padding: 24px; box-sizing: border-box; height: 1200px } .hidden { display: none }</style></head><body><section><p>Text</p><div class="hidden"></div></section><section><p>Second</p></section>' +
        '<script>document.querySelector(".hidden").animate([{ transform: "translateX(0px)" }, { transform: "translateX(300px)" }], { duration: 1000, iterations: Infinity });</script></body></html>';
      const { stdout, io } = await probe(html, ['--motion', '--width', '1440']);
      expect(stdout, io.err.join(' ')).toContain('(width 1440, light, motion)');
      expect(stdout).not.toContain('loop-offscreen');
    },
    TIMEOUT_MS,
  );
});

// A card that fades up in the normal pass; under reduced motion the author removes the animation and forgets the reveal.
const CARD_FADE_STYLE =
  '.card { background: #333; color: #fff; padding: 12px } @keyframes fadeUp { from { opacity: 0; transform: translateY(20px) } to { opacity: 1; transform: translateY(0) } }';
const cardPage = (style: string, body: string): string =>
  '<!doctype html><html><head><style>body { margin: 0; font: 16px sans-serif } section { padding: 24px; box-sizing: border-box; height: 300px } ' +
  CARD_FADE_STYLE +
  ' ' +
  style +
  '</style></head><body>' +
  body +
  '<section><p>Second</p></section></body></html>';
const FADING_CARD = '<section><div class="card">Card</div></section>';

describe('probe --motion checks what the reduced motion pass shows', () => {
  it(
    'fails an element that is visible at the end of the normal pass and hidden at the end of the reduced one',
    async () => {
      const { stdout, io } = await probe(
        cardPage(
          '.card { animation: fadeUp 600ms ease-out both } @media (prefers-reduced-motion: reduce) { .card { animation: none; opacity: 0 } }',
          FADING_CARD,
        ),
        ['--motion', '--width', '1440'],
      );
      expect(stdout, io.err.join(' ')).toContain('(width 1440, light, motion)');
      expect(stdout).toContain(
        'FAIL reduced-motion-hidden div.card (section 1): invisible with prefers-reduced-motion: reduce (opacity 0), visible without',
      );
    },
    TIMEOUT_MS,
  );

  it(
    'gives nothing for an element that ends visible under reduced motion',
    async () => {
      const { stdout, io } = await probe(
        cardPage(
          '.card { animation: fadeUp 600ms ease-out both } @media (prefers-reduced-motion: reduce) { .card { animation-duration: 1ms } }',
          FADING_CARD,
        ),
        ['--motion', '--width', '1440'],
      );
      expect(stdout, io.err.join(' ')).toContain('(width 1440, light, motion)');
      expect(stdout).not.toContain('reduced-motion-hidden');
      expect(stdout).not.toMatch(/^(FAIL|WARN) reduced-motion/m);
    },
    TIMEOUT_MS,
  );

  it(
    'fails a motion that still plays under reduced motion and has finished when the report is read',
    async () => {
      const { stdout, io } = await probe(
        cardPage(
          '.card { animation: fadeUp 600ms ease-out both }',
          FADING_CARD,
        ),
        ['--motion', '--width', '1440'],
      );
      expect(stdout, io.err.join(' ')).toContain('(width 1440, light, motion)');
      expect(stdout).toContain(
        'FAIL reduced-motion div.card (section 1): fadeUp 600ms played with prefers-reduced-motion: reduce',
      );
    },
    TIMEOUT_MS,
  );

  it(
    'scrolls the reduced pass, so a reveal below the first screen plays and ends visible',
    async () => {
      const page =
        '<!doctype html><html><head><style>body { margin: 0; font: 16px sans-serif } section { padding: 24px; box-sizing: border-box } .spacer { height: 1200px } .reveal { opacity: 0 } .reveal.in { opacity: 1; animation: fade 600ms ease-out both } @keyframes fade { from { opacity: 0 } to { opacity: 1 } }</style></head><body>' +
        '<section class="spacer"><p>Top</p></section><section><div class="reveal">Revealed text</div></section>' +
        '<script>const io = new IntersectionObserver((entries) => { for (const entry of entries) if (entry.isIntersecting) entry.target.classList.add("in"); }); document.querySelectorAll(".reveal").forEach((el) => io.observe(el));</script>' +
        '</body></html>';
      const { stdout, io } = await probe(page, ['--motion', '--width', '1440']);
      expect(stdout, io.err.join(' ')).toContain('(width 1440, light, motion)');
      expect(stdout).toContain(
        'WARN reduced-motion div.reveal.in (section 2): fade 600ms played with prefers-reduced-motion: reduce',
      );
      expect(stdout).not.toContain('reduced-motion-hidden');
    },
    TIMEOUT_MS,
  );

  it(
    'gives nothing for an appear delayed by 2 s that ends visible in both passes',
    async () => {
      // The appear holds its first value (opacity 0) until its steps end at 3 s of the load. The reduced pass reads the
      // card at about 2.3 s, inside that hold; the normal pass reads it after the window, once it has ended.
      const { stdout, io } = await probe(
        cardPage(
          '.appear { opacity: 0; animation: appear 1000ms steps(1, end) 2s both } @keyframes appear { from { opacity: 0 } to { opacity: 1 } }',
          '<section><div class="appear">Appears late</div></section>',
        ),
        ['--motion', '--width', '1440'],
      );
      expect(stdout, io.err.join(' ')).toContain('(width 1440, light, motion)');
      expect(stdout).not.toContain('reduced-motion-hidden');
    },
    TIMEOUT_MS,
  );

  it(
    'gives nothing for a path that holds another element in the reduced pass, when the second load inserts one before the target',
    async () => {
      // Only the reduced load gets the note, before the card: the path of the card then finds the note, which is hidden.
      const html =
        '<!doctype html><html><head><style>body { margin: 0; font: 16px sans-serif } section { padding: 24px; box-sizing: border-box } .card { background: #333; color: #fff; padding: 12px; animation: fadeUp 600ms ease-out both } .note { opacity: 0 } @keyframes fadeUp { from { opacity: 0; transform: translateY(20px) } to { opacity: 1; transform: translateY(0) } }</style></head><body>' +
        '<section><div class="card">Card</div></section><section><p>Second</p></section>' +
        '<script>if (matchMedia("(prefers-reduced-motion: reduce)").matches) { const note = document.createElement("div"); note.className = "note"; note.textContent = "Hidden note"; document.querySelector("section").prepend(note); }</script>' +
        '</body></html>';
      const { stdout, io } = await probe(html, ['--motion', '--width', '1440']);
      expect(stdout, io.err.join(' ')).toContain('(width 1440, light, motion)');
      expect(stdout).not.toContain('reduced-motion-hidden');
    },
    TIMEOUT_MS,
  );

  it(
    'fails a reveal that a page script skips under the preference: the class it adds does not make another element',
    async () => {
      // The script adds "in" when the card enters the view, and does nothing under the preference: the reduced pass reads
      // the same card, hidden, with another class list. A class is what a reveal changes, so it does not tell elements apart.
      const html =
        '<!doctype html><html><head><style>body { margin: 0; font: 16px sans-serif } section { padding: 24px; box-sizing: border-box; height: 300px } .card { opacity: 0 } .card.in { animation: fadeUp 600ms ease-out both } @keyframes fadeUp { from { opacity: 0; transform: translateY(20px) } to { opacity: 1; transform: translateY(0) } }</style></head><body>' +
        '<section><div class="card">Card</div></section><section><p>Second</p></section>' +
        '<script>if (!matchMedia("(prefers-reduced-motion: reduce)").matches) { const io = new IntersectionObserver((entries) => { for (const entry of entries) if (entry.isIntersecting) entry.target.classList.add("in"); }); document.querySelectorAll(".card").forEach((el) => io.observe(el)); }</script>' +
        '</body></html>';
      const { stdout, io } = await probe(html, ['--motion', '--width', '1440']);
      expect(stdout, io.err.join(' ')).toContain('(width 1440, light, motion)');
      expect(stdout).toContain(
        'FAIL reduced-motion-hidden div.card.in (section 1): invisible with prefers-reduced-motion: reduce (opacity 0), visible without',
      );
    },
    TIMEOUT_MS,
  );

  it(
    'fails a textless image block whose class a page script adds in the normal pass only: with no text, the image tells it apart',
    async () => {
      // The script adds "in" when the block enters the view, and does nothing under the preference: the reduced pass reads the
      // same block, hidden, with another class list. Its image is in both passes, so it is the same element.
      const html =
        '<!doctype html><html><head><style>body { margin: 0; font: 16px sans-serif } section { padding: 24px; box-sizing: border-box; height: 300px } .shot { opacity: 0 } .shot.in { animation: fadeUp 600ms ease-out both } img { display: block; width: 160px; height: 90px } @keyframes fadeUp { from { opacity: 0; transform: translateY(20px) } to { opacity: 1; transform: translateY(0) } }</style></head><body>' +
        '<section><div class="shot"><img alt="Product screenshot" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"></div></section><section><p>Second</p></section>' +
        '<script>if (!matchMedia("(prefers-reduced-motion: reduce)").matches) { const io = new IntersectionObserver((entries) => { for (const entry of entries) if (entry.isIntersecting) entry.target.classList.add("in"); }); document.querySelectorAll(".shot").forEach((el) => io.observe(el)); }</script>' +
        '</body></html>';
      const { stdout, io } = await probe(html, ['--motion', '--width', '1440']);
      expect(stdout, io.err.join(' ')).toContain('(width 1440, light, motion)');
      expect(stdout).toContain(
        'FAIL reduced-motion-hidden div.shot.in (section 1): invisible with prefers-reduced-motion: reduce (opacity 0), visible without',
      );
    },
    TIMEOUT_MS,
  );

  it(
    'fails an image that an animation reveals, left at opacity 0 under reduced motion: a picture is content, with no text',
    async () => {
      const { stdout, io } = await probe(
        cardPage(
          '.shot { animation: fadeUp 600ms ease-out both } @media (prefers-reduced-motion: reduce) { .shot { animation: none; opacity: 0 } } img { display: block; width: 160px; height: 90px }',
          '<section><div class="shot"><img alt="Product screenshot" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"></div></section>',
        ),
        ['--motion', '--width', '1440'],
      );
      expect(stdout, io.err.join(' ')).toContain('(width 1440, light, motion)');
      expect(stdout).toContain(
        'FAIL reduced-motion-hidden div.shot (section 1): invisible with prefers-reduced-motion: reduce (opacity 0), visible without',
      );
    },
    TIMEOUT_MS,
  );

  it(
    'fails an icon button with no text, revealed by an animation and left at opacity 0 under reduced motion: a control is content',
    async () => {
      const { stdout, io } = await probe(
        cardPage(
          '.icon { width: 32px; height: 32px; animation: fadeUp 600ms ease-out both } @media (prefers-reduced-motion: reduce) { .icon { animation: none; opacity: 0 } }',
          '<section><button class="icon" aria-label="Close"></button></section>',
        ),
        ['--motion', '--width', '1440'],
      );
      expect(stdout, io.err.join(' ')).toContain('(width 1440, light, motion)');
      expect(stdout).toContain(
        'FAIL reduced-motion-hidden button.icon (section 1): invisible with prefers-reduced-motion: reduce (opacity 0), visible without',
      );
    },
    TIMEOUT_MS,
  );

  it(
    'gives nothing for a block of text in an aria-hidden element: it is decoration, so its loss is no content lost',
    async () => {
      const { stdout, io } = await probe(
        cardPage(
          '.deco { animation: fadeUp 600ms ease-out both } @media (prefers-reduced-motion: reduce) { .deco { animation: none; opacity: 0 } }',
          '<section><div class="deco" aria-hidden="true">Big decorative word</div></section>',
        ),
        ['--motion', '--width', '1440'],
      );
      expect(stdout, io.err.join(' ')).toContain('(width 1440, light, motion)');
      expect(stdout).not.toContain('reduced-motion-hidden');
    },
    TIMEOUT_MS,
  );

  it(
    'gives nothing for a block that a script reveals late in the window, when the reduced pass reads it at the same time',
    async () => {
      // The script adds "in" at 5 s of the load, in both passes. The reduced pass reads at the end of the same window, so it
      // sees the reveal too: a reduced window that ends before 5 s finds the block still hidden.
      const { stdout, io } = await probe(
        cardPage(
          '.late { opacity: 0 } .late.in { animation: fadeUp 300ms ease-out both }',
          '<section><div class="late">Late text</div></section><script>setTimeout(() => document.querySelector(".late").classList.add("in"), 5000);</script>',
        ),
        ['--motion', '--width', '1440'],
      );
      expect(stdout, io.err.join(' ')).toContain('(width 1440, light, motion)');
      expect(stdout).not.toContain('reduced-motion-hidden');
    },
    TIMEOUT_MS,
  );

  // The two settle pins start their appear half way from the window to the end of the settle's cap (see probe-measure.ts), and
  // let it last a second. A pass that does not settle reads at the window plus its scroll pass, about a second on this page: the
  // appear is still ahead of that read by a couple of seconds, which a slower machine does not eat, and it ends inside the cap.
  const APPEAR_START_MS = MOTION_WINDOW_MS + VISIBILITY_SETTLE_MS / 2;
  const APPEAR_MS = 1000;

  it(
    'fails an appear that ends after the window and that the reduced form leaves hidden: the normal pass waits for it to end',
    async () => {
      // The appear starts after the window. Read at the window, the normal pass finds the block at opacity 0; once the appear has
      // ended it is visible, and the reduced form, with no animation, leaves it hidden.
      const { stdout, io } = await probe(
        cardPage(
          `.appear { opacity: 0; animation: appear ${APPEAR_MS}ms linear ${APPEAR_START_MS}ms both } @keyframes appear { from { opacity: 0 } to { opacity: 1 } } @media (prefers-reduced-motion: reduce) { .appear { animation: none } }`,
          '<section><div class="appear">Appears late</div></section>',
        ),
        ['--motion', '--width', '1440'],
      );
      expect(stdout, io.err.join(' ')).toContain('(width 1440, light, motion)');
      expect(stdout).toContain(
        'FAIL reduced-motion-hidden div.appear (section 1): invisible with prefers-reduced-motion: reduce (opacity 0), visible without',
      );
    },
    TIMEOUT_MS,
  );

  it(
    'gives nothing for an appear that ends after the window in both passes: the reduced pass waits for it too',
    async () => {
      // The same appear in both passes, ending after the window. A reduced pass that read at the window would find the block hidden.
      const { stdout, io } = await probe(
        cardPage(
          `.appear { opacity: 0; animation: appear ${APPEAR_MS}ms linear ${APPEAR_START_MS}ms both } @keyframes appear { from { opacity: 0 } to { opacity: 1 } }`,
          '<section><div class="appear">Appears late</div></section>',
        ),
        ['--motion', '--width', '1440'],
      );
      expect(stdout, io.err.join(' ')).toContain('(width 1440, light, motion)');
      expect(stdout).not.toContain('reduced-motion-hidden');
    },
    TIMEOUT_MS,
  );

  it(
    'gives nothing for a decorative loop that a reduced motion rule hides',
    async () => {
      const html =
        '<!doctype html><html><head><style>body { margin: 0; font: 16px sans-serif } section { padding: 24px; box-sizing: border-box; height: 300px } .dot { width: 40px; height: 40px; background: #c33; animation: pulse 1500ms linear infinite alternate } @keyframes pulse { from { opacity: 1 } to { opacity: 0.4 } } @media (prefers-reduced-motion: reduce) { .dot { animation: none; opacity: 0 } }</style></head><body><section><div class="dot"></div></section><section><p>Second</p></section></body></html>';
      const { stdout, io } = await probe(html, ['--motion', '--width', '1440']);
      expect(stdout, io.err.join(' ')).toContain('(width 1440, light, motion)');
      expect(stdout).not.toContain('reduced-motion-hidden');
    },
    TIMEOUT_MS,
  );

  it(
    'gives nothing for a text loop that passes through opacity 0 and that a reduced motion rule hides',
    async () => {
      const html =
        '<!doctype html><html><head><style>body { margin: 0; font: 16px sans-serif } section { padding: 24px; box-sizing: border-box; height: 300px } .blink { animation: fade 2000ms linear infinite } @keyframes fade { from { opacity: 1 } to { opacity: 0 } } @media (prefers-reduced-motion: reduce) { .blink { animation: none; opacity: 0 } }</style></head><body><section><div class="blink">Blink</div></section><section><p>Second</p></section></body></html>';
      const { stdout, io } = await probe(html, ['--motion', '--width', '1440']);
      expect(stdout, io.err.join(' ')).toContain('(width 1440, light, motion)');
      expect(stdout).not.toContain('reduced-motion-hidden');
    },
    TIMEOUT_MS,
  );

  it(
    'reads a page whose element has a tag that is not a valid selector (o:p), and does not fail on it',
    async () => {
      // The tag o:p (as Word writes it) makes its path an invalid selector: the lookup of the path must not fail the probe.
      const html =
        '<!doctype html><html><head><style>body { margin: 0; font: 16px sans-serif } section { padding: 24px; box-sizing: border-box; height: 300px } .note { animation: fadeUp 600ms ease-out both } @keyframes fadeUp { from { opacity: 0 } to { opacity: 1 } }</style></head><body><section><o:p class="note">Word note</o:p></section><section><p>Second</p></section></body></html>';
      const { stdout, io } = await probe(html, ['--motion', '--width', '1440']);
      expect(stdout, io.err.join(' ')).toContain('(width 1440, light, motion)');
      expect(stdout).toContain(
        'WARN reduced-motion o:p.note (section 1): fadeUp 600ms played with prefers-reduced-motion: reduce',
      );
    },
    TIMEOUT_MS,
  );
});

// A block that a fade reveals when it enters the view (an IntersectionObserver adds the class that starts it).
const REVEAL_FOCUS_STYLE =
  '<style>body { margin: 0; font: 16px sans-serif } section { padding: 24px; box-sizing: border-box } .spacer { height: 1200px } .reveal { opacity: 0 } .plays.in { animation: fade 300ms ease-out both } @keyframes fade { from { opacity: 0 } to { opacity: 1 } } button { width: 96px; height: 32px }</style>';
const REVEAL_FOCUS_SCRIPT =
  '<script>const io = new IntersectionObserver((entries) => { for (const entry of entries) if (entry.isIntersecting) entry.target.classList.add("in"); }); document.querySelectorAll(".reveal").forEach((el) => io.observe(el));</script>';
const revealFocusPage = (block: string): string =>
  '<!doctype html><html><head>' +
  REVEAL_FOCUS_STYLE +
  '</head><body><section class="spacer"><p>Top</p></section><section><div class="' +
  block +
  '"><button>Go</button></div></section>' +
  REVEAL_FOCUS_SCRIPT +
  '</body></html>';

describe('probe focus order on a page that reveals on scroll', () => {
  it(
    'gives no focus-hidden for a control in a block that a fade reveals when it enters the view',
    async () => {
      const { stdout, io } = await probe(revealFocusPage('reveal plays'), [
        '--width',
        '1440',
      ]);
      expect(stdout, io.err.join(' ')).toContain('(width 1440, light)');
      expect(stdout).not.toContain('focus-hidden');
    },
    TIMEOUT_MS,
  );

  it(
    'still gives focus-hidden for the same block when it never plays',
    async () => {
      const { stdout, io } = await probe(revealFocusPage('reveal'), [
        '--width',
        '1440',
      ]);
      expect(stdout, io.err.join(' ')).toContain('(width 1440, light)');
      expect(stdout).toMatch(
        /^WARN focus-hidden .*Tab 1 lands on an element that is not visible$/m,
      );
    },
    TIMEOUT_MS,
  );
});

describe('probe --motion says what the scroll pass saw', () => {
  it(
    'lists the animations the scroll pass first saw, and the planned verb they show',
    async () => {
      const { stdout, io } = await probe(
        REVEAL_BELOW_PAGE,
        ['--motion', '--width', '1440'],
        {
          'plan.md': 'Motion 1: none\nMotion 2: reveal: the card rises.',
        },
      );
      expect(stdout, io.err.join('\n')).toMatch(
        /\(width 1440, light, motion\)/,
      );
      expect(stdout).toMatch(
        /^animations seen while the page scrolled \(1\), the earliest first seen at \d+ ms:$/m,
      );
      expect(stdout).toMatch(
        /^ {2}div\.card\.in \(section 2\) \| CSSAnimation rise \| 600ms \| ease-out \| x1 \| normal \| fill:both \| (finished|running)$/m,
      );
      expect(stdout).toMatch(
        /^INFO motion-planned-seen section 2: the plan says reveal: seen on 1 element, with the scroll$/m,
      );
      expect(stdout).not.toMatch(/motion-planned-missing section 2/);
    },
    TIMEOUT_MS,
  );

  it(
    'says a loop listed as paused ran in view when the scroll pass saw it in view',
    async () => {
      const { stdout, io } = await probe(LOOP_RESTING_PAGE, [
        '--motion',
        '--width',
        '1440',
      ]);
      expect(stdout, io.err.join('\n')).toMatch(
        /\(width 1440, light, motion\)/,
      );
      expect(stdout).toMatch(
        /^ {2}span\.dot \(section 2\) \| CSSAnimation pulse \| 1200ms \| linear \| xinfinite \| normal \| fill:none \| paused \| ran in view$/m,
      );
    },
    TIMEOUT_MS,
  );

  it(
    'prints no block of the scroll pass when nothing lies below the first screen',
    async () => {
      const { stdout, io } = await probe(FIRST_SCREEN_ONLY_PAGE, [
        '--motion',
        '--width',
        '1440',
      ]);
      expect(stdout, io.err.join('\n')).toMatch(
        /\(width 1440, light, motion\)/,
      );
      expect(stdout).not.toMatch(/animations seen while the page scrolled/);
    },
    TIMEOUT_MS,
  );
});

// A card below the first screen that rises when it comes into view: the scroll pass brings it in view and the reveal starts.
const REVEAL_BELOW_PAGE = `<!doctype html><html><head><style>
  body { margin: 0; font: 16px sans-serif; background: #fff }
  section { position: relative; height: 1000px }
  section.tall { height: 1200px }
  .card { width: 200px; height: 80px; background: #333; opacity: 0 }
  .card.in { animation: rise 600ms ease-out both }
  @keyframes rise { from { opacity: 0; transform: translateY(40px) } to { opacity: 1; transform: none } }
</style></head><body><section></section><section class="tall"><div class="card"></div></section>
<script>
  new IntersectionObserver((entries) => {
    for (const entry of entries) if (entry.isIntersecting) entry.target.classList.add('in');
  }).observe(document.querySelector('.card'));
</script></body></html>`;

// A dot that loops below the first screen and rests paused out of view, as an IntersectionObserver of a page does: the
// scroll pass brings it into view, where it runs, then it rests again.
const LOOP_RESTING_PAGE = `<!doctype html><html><head><style>
  body { margin: 0; font: 16px sans-serif; background: #fff }
  section { position: relative; height: 1000px }
  section.tall { height: 1200px }
  .dot { display: block; width: 40px; height: 40px; background: #333; border-radius: 50%; animation: pulse 1200ms linear infinite }
  @keyframes pulse { from { transform: translateX(0) } to { transform: translateX(200px) } }
</style></head><body><section></section><section class="tall"><span class="dot"></span></section>
<script>
  new IntersectionObserver((entries) => {
    for (const entry of entries)
      for (const animation of entry.target.getAnimations())
        entry.isIntersecting ? animation.play() : animation.pause();
  }).observe(document.querySelector('.dot'));
</script></body></html>`;

// A fade in the first screen only: nothing lies below it, so the scroll pass has nothing to show.
const FIRST_SCREEN_ONLY_PAGE = `<!doctype html><html><head><style>
  body { margin: 0; font: 16px sans-serif; background: #fff }
  section { height: 300px }
  .fade { width: 100px; height: 40px; background: #333; animation: fade 500ms linear both }
  @keyframes fade { from { opacity: 0 } to { opacity: 1 } }
</style></head><body><section><div class="fade"></div></section></body></html>`;

// Six pieces of a bar, each on a view timeline, in a stage that the case names. The stage clips with overflow hidden (the
// browser takes it for the timeline's scroller, and it does not scroll with the page), clips with overflow clip (the page
// is the scroller), or scrolls on its own (overflow auto, with content to scroll).
const STAGE_PIECES = `<div class="product-piece"></div><div class="product-piece"></div><div class="product-piece"></div><div class="product-piece"></div><div class="product-piece"></div><div class="product-piece"></div>`;
const STAGE_PAGE = (
  stage: string,
  content = '',
) => `<!doctype html><html><head><style>
  body { margin: 0; font: 16px sans-serif; background: #fff }
  section { height: 1000px; box-sizing: border-box; padding: 24px }
  @keyframes grow { from { transform: scaleX(0) } to { transform: scaleX(1) } }
  .stage { height: 240px; background: #eee; ${stage} }
  .product-piece { height: 8px; width: 300px; margin: 16px 0; background: #333; transform-origin: left; animation: grow linear both; animation-timeline: view() }
</style></head><body>
<section><div class="stage">${STAGE_PIECES}${content}</div></section>
<section><p>Second</p></section>
</body></html>`;
// A bar on the document's own scroll timeline, which the window's scroll drives.
const DOCUMENT_TIMELINE_PAGE = `<!doctype html><html><head><style>
  body { margin: 0; font: 16px sans-serif; background: #fff }
  section { height: 1000px; box-sizing: border-box; padding: 24px }
  @keyframes grow { from { transform: scaleX(0) } to { transform: scaleX(1) } }
  .progress { height: 8px; width: 300px; background: #333; transform-origin: left; animation: grow linear both; animation-timeline: scroll(root block) }
</style></head><body>
<section><div class="progress"></div></section>
<section><p>Second</p></section>
</body></html>`;

// Scroll-driven pieces the probe must not judge: a stage whose pieces are cancelled, one whose stage is removed, and one whose
// piece is an animation on a box that is display: none. The control stage stays and clips: only its pieces are judged.
const CANCEL_PAGE = `<!doctype html><html><head><style>
  body { margin: 0; font: 16px sans-serif; background: #fff }
  section { height: 1200px; box-sizing: border-box; padding: 24px }
  @keyframes grow { from { transform: scaleX(0) } to { transform: scaleX(1) } }
  .stage { height: 240px; margin: 0 0 24px; background: #eee; overflow: hidden }
  .product-piece { height: 8px; width: 300px; margin: 16px 0; background: #333; transform-origin: left; animation: grow linear both; animation-timeline: view() }
  .plain { height: 8px; width: 300px; margin: 16px 0; background: #333 }
</style></head><body>
<section>
<div class="stage" id="cancelled">${STAGE_PIECES}</div>
<div class="stage" id="removed">${STAGE_PIECES}</div>
<div class="stage" id="hidden"><div class="plain"></div></div>
<div class="stage" id="control">${STAGE_PIECES}</div>
</section>
<script>
  setTimeout(() => {
    for (const animation of document.getAnimations())
      if (animation.effect?.target?.closest('#cancelled')) animation.cancel();
    document.getElementById('removed').remove();
    const stage = document.getElementById('hidden');
    const plain = stage.querySelector('.plain');
    plain.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { timeline: new ScrollTimeline({ source: stage, axis: 'block' }), fill: 'both' });
    plain.style.display = 'none';
  }, 1000);
</script>
</body></html>`;
// Three pieces of a bar on a view timeline, in a rail that scrolls on its own (overflow-x auto) and whose content fits it.
const RAIL_PAGE = `<!doctype html><html><head><style>
  body { margin: 0; font: 16px sans-serif; background: #fff }
  section { height: 1000px; box-sizing: border-box; padding: 24px }
  @keyframes grow { from { transform: scaleX(0) } to { transform: scaleX(1) } }
  .rail { width: 1000px; overflow-x: auto }
  .product-piece { height: 8px; width: 200px; display: inline-block; background: #333; transform-origin: left; animation: grow linear both; animation-timeline: view() }
</style></head><body>
<section><div class="rail"><div class="product-piece"></div><div class="product-piece"></div><div class="product-piece"></div></div></section>
<section><p>Second</p></section>
</body></html>`;
// A bar on the document's own scroll timeline, in a page shorter than the window: the window has nothing to scroll.
const SHORT_DOCUMENT_PAGE = `<!doctype html><html><head><style>
  body { margin: 0; font: 16px sans-serif; background: #fff }
  @keyframes grow { from { transform: scaleX(0) } to { transform: scaleX(1) } }
  .progress { height: 8px; width: 300px; background: #333; transform-origin: left; animation: grow linear both; animation-timeline: scroll(root block) }
</style></head><body>
<section><div class="progress"></div></section>
</body></html>`;
// A bar that follows a stage through a named scroll timeline. The stage clips with overflow hidden only from 1 s on, and its
// content overflows it: the progress is null until then, and a number after it, with no scroll of the window in between.
const NULL_THEN_NUMBER_PAGE = `<!doctype html><html><head><style>
  body { margin: 0; font: 16px sans-serif; background: #fff }
  section { height: 1000px; box-sizing: border-box; padding: 24px }
  @keyframes grow { from { transform: scaleX(0) } to { transform: scaleX(1) } }
  .stage { height: 240px; background: #eee; scroll-timeline: --stage block }
  .bar { height: 8px; width: 300px; background: #333; transform-origin: left; animation: grow linear both; animation-timeline: --stage }
  .tall { height: 600px }
</style></head><body>
<section><div class="stage" id="stage"><div class="bar"></div><div class="tall"></div></div></section>
<section><p>Second</p></section>
<script>setTimeout(() => { document.getElementById('stage').style.overflow = 'hidden'; }, 1000);</script>
</body></html>`;

describe('probe --motion judges a scroll-driven animation by what it follows', () => {
  it(
    'fails a stage that clips with overflow hidden: its animations never advance, so a planned scrub is missing, not seen',
    async () => {
      const { code, stdout, io } = await probe(
        STAGE_PAGE('overflow: hidden'),
        ['--motion', '--width', '1440'],
        { 'plan.md': 'Motion 1: scrub: the pieces grow.\nMotion 2: none' },
      );
      expect(stdout, io.err.join('\n')).toMatch(
        /\(width 1440, light, motion\)/,
      );
      expect(stdout).toMatch(
        /^FAIL scrub-still section 1: 6 scroll-driven animations \(the first: grow auto on div\.product-piece\) follow div\.stage, which does not scroll: they never advance\. An ancestor that clips with overflow hidden or auto becomes the timeline's scroller; overflow: clip does not$/m,
      );
      expect(stdout).toMatch(
        /^WARN motion-planned-missing section 1: the plan says scrub, none seen: 6 scroll-driven animations, none advanced while the page scrolled$/m,
      );
      expect(stdout).not.toMatch(/motion-planned-seen section 1/);
      expect(code).toBe(EXIT_FINDINGS);
    },
    TIMEOUT_MS,
  );

  it(
    'fails a stage that clips with overflow hidden though its content is larger than it: a box that clips is not scrolled by the visitor',
    async () => {
      const { stdout, io } = await probe(
        STAGE_PAGE('overflow: hidden', '<div style="height: 600px"></div>'),
        ['--motion', '--width', '1440'],
        { 'plan.md': 'Motion 1: scrub: the pieces grow.\nMotion 2: none' },
      );
      expect(stdout, io.err.join('\n')).toMatch(
        /^FAIL scrub-still section 1: 6 scroll-driven animations \(the first: grow auto on div\.product-piece\) follow div\.stage, which does not scroll: they never advance\./m,
      );
      expect(stdout).toMatch(
        /^WARN motion-planned-missing section 1: the plan says scrub, none seen: 6 scroll-driven animations, none advanced while the page scrolled$/m,
      );
      expect(stdout).not.toMatch(/motion-planned-seen section 1/);
    },
    TIMEOUT_MS,
  );

  it(
    'reads the same stage in one section with --section: the finding is raised without a plan too',
    async () => {
      const { stdout } = await probe(STAGE_PAGE('overflow: hidden'), [
        '--motion',
        '--width',
        '1440',
        '--section',
        '1',
      ]);
      expect(stdout).toMatch(
        /^FAIL scrub-still section 1: 6 scroll-driven animations \(the first: grow auto on div\.product-piece\) follow div\.stage, which does not scroll: they never advance\./m,
      );
    },
    TIMEOUT_MS,
  );

  it(
    'sees the same pieces when their stage clips with overflow clip: the page is the scroller, and the scrub is seen with the scroll',
    async () => {
      const { stdout } = await probe(
        STAGE_PAGE('overflow: clip'),
        ['--motion', '--width', '1440'],
        { 'plan.md': 'Motion 1: scrub: the pieces grow.\nMotion 2: none' },
      );
      expect(stdout).not.toMatch(/scrub-still/);
      expect(stdout).not.toMatch(/motion-planned-missing section 1/);
      expect(stdout).toMatch(
        /^INFO motion-planned-seen section 1: the plan says scrub: seen on 6 elements, with the scroll$/m,
      );
    },
    TIMEOUT_MS,
  );

  it(
    'does not judge the pieces of a stage that scrolls on its own: no finding, a seen or a missing line, and a not-checked note',
    async () => {
      const { stdout } = await probe(
        STAGE_PAGE('overflow: auto', '<div style="height: 600px"></div>'),
        ['--motion', '--width', '1440', '--json'],
        { 'plan.md': 'Motion 1: scrub: the pieces grow.\nMotion 2: none' },
      );
      const findings = (
        JSON.parse(stdout) as { findings: { kind: string; message: string }[] }
      ).findings;
      expect(findings.map((finding) => finding.kind)).not.toContain(
        'scrub-still',
      );
      expect(
        findings
          .filter((finding) => finding.message.startsWith('section 1:'))
          .map((finding) => finding.kind),
      ).not.toContain('motion-planned-missing');
      expect(findings.map((finding) => finding.kind)).not.toContain(
        'motion-planned-seen',
      );
      expect(findings).toContainEqual({
        level: 'INFO',
        kind: 'scrub-not-checked',
        message:
          'section 1: the plan says scrub: 6 scroll-driven animations follow div.stage, which the probe does not scroll: not checked',
      });
    },
    TIMEOUT_MS,
  );

  it(
    "sees a scrub on the document's own scroll timeline: it advances as the page scrolls",
    async () => {
      const { stdout } = await probe(
        DOCUMENT_TIMELINE_PAGE,
        ['--motion', '--width', '1440'],
        { 'plan.md': 'Motion 1: scrub: the bar grows.\nMotion 2: none' },
      );
      expect(stdout).not.toMatch(/scrub-still/);
      expect(stdout).toMatch(
        /^INFO motion-planned-seen section 1: the plan says scrub: seen on 1 element, with the scroll$/m,
      );
    },
    TIMEOUT_MS,
  );
  it(
    'sees no scrub that the page no longer shows: a cancelled or removed one, and one on a box that is display: none, raise no scrub-still',
    async () => {
      const { stdout } = await probe(CANCEL_PAGE, [
        '--motion',
        '--width',
        '1440',
      ]);
      expect(stdout.match(/^FAIL scrub-still/gm)).toHaveLength(1);
      expect(stdout).toMatch(
        /^FAIL scrub-still section 1: 6 scroll-driven animations \(the first: grow auto on div\.product-piece\) follow div#control\.stage, which does not scroll: they never advance\./m,
      );
    },
    TIMEOUT_MS,
  );

  it(
    'sees no FAIL for a scroll-driven animation in a box that scrolls on its own, though its content fits: the planned scrub there is noted as not checked',
    async () => {
      const { stdout } = await probe(
        RAIL_PAGE,
        ['--motion', '--width', '1440'],
        {
          'plan.md': 'Motion 1: scrub: the pieces grow.\nMotion 2: none',
        },
      );
      expect(stdout).not.toMatch(/scrub-still/);
      expect(stdout).not.toMatch(/motion-planned-missing section 1/);
      expect(stdout).toMatch(
        /^INFO scrub-not-checked section 1: the plan says scrub: 3 scroll-driven animations follow div\.rail, which the probe does not scroll: not checked$/m,
      );
    },
    TIMEOUT_MS,
  );

  it(
    'does not fail a scroll timeline of the document on a page shorter than the window: the page cannot scroll, so the scrub is noted as not checked',
    async () => {
      const { stdout } = await probe(
        SHORT_DOCUMENT_PAGE,
        ['--motion', '--width', '1440'],
        {
          'plan.md': 'Motion 1: scrub: the bar grows.\nMotion 2: none',
        },
      );
      expect(stdout).not.toMatch(/scrub-still/);
      expect(stdout).toMatch(
        /^INFO scrub-not-checked section 1: the plan says scrub: 1 scroll-driven animation follows html, which the probe does not scroll: not checked$/m,
      );
    },
    TIMEOUT_MS,
  );

  it(
    'does not see a scrub whose progress goes from null to a number with no scroll: it did not advance, and the plan says it is missing',
    async () => {
      const { stdout } = await probe(
        NULL_THEN_NUMBER_PAGE,
        ['--motion', '--width', '1440'],
        {
          'plan.md': 'Motion 1: scrub: the bar grows.\nMotion 2: none',
        },
      );
      expect(stdout).toMatch(
        /^WARN motion-planned-missing section 1: the plan says scrub, none seen: 1 scroll-driven animation, none advanced while the page scrolled$/m,
      );
      expect(stdout).not.toMatch(/motion-planned-seen section 1/);
      expect(stdout).toMatch(
        /^FAIL scrub-still section 1: 1 scroll-driven animation \(grow auto on div\.bar\) follows div#stage\.stage, which does not scroll: it never advances\./m,
      );
    },
    TIMEOUT_MS,
  );
});

describe('probe reads the largest view or picture of the first screen at a desktop width', () => {
  const PARAGRAPH = 'A paragraph of the first screen. '.repeat(6);
  // A first screen of text, with one small card at its foot: the card is its largest view.
  const TEXT_FIRST_SCREEN =
    '<!doctype html><html><head><style>' +
    'body { margin: 0; font: 16px/24px sans-serif } ' +
    '.card { box-sizing: border-box; width: 240px; padding: 12px; border: 1px solid #888; border-radius: 16px }' +
    '</style></head><body><main>' +
    '<section><h1>Our service</h1><p>' +
    PARAGRAPH +
    '</p>' +
    '<div class="card"><h2>Plan</h2><p>One</p><p>Two</p><p>Three</p></div></section>' +
    '<section><h2>Second</h2><p>Text.</p></section>' +
    '</main></body></html>';

  it(
    'raises first-screen-view-small at a desktop width with a usual height, naming the card',
    async () => {
      const { stdout } = await probe(TEXT_FIRST_SCREEN, ['--width', '1440']);
      expect(stdout).toMatch(
        /^WARN first-screen-view-small first screen: the largest view or picture \(div\.card(, section \d+)?\) takes \d+% of it, under 15%$/m,
      );
    },
    TIMEOUT_MS,
  );

  it(
    'names the card under an aria-hidden band at a desktop width: the decoration is no picture of the first screen',
    async () => {
      const { stdout } = await probe(
        TEXT_FIRST_SCREEN.replace(
          '<main>',
          '<main><div aria-hidden="true" style="height:320px"><svg width="100%" height="320" viewBox="0 0 10 10" preserveAspectRatio="none"><rect width="10" height="10" fill="#dde"/></svg></div>',
        ),
        ['--width', '1440'],
      );
      expect(stdout).toMatch(
        /^WARN first-screen-view-small first screen: the largest view or picture \(div\.card, section 1\) takes \d+% of it, under 15%$/m,
      );
    },
    TIMEOUT_MS,
  );

  it(
    'raises no first-screen-view-small for a --section, nor at a phone width',
    async () => {
      const section = await probe(TEXT_FIRST_SCREEN, [
        '--width',
        '1440',
        '--section',
        '1',
      ]);
      expect(section.stdout).not.toMatch(/first-screen-view-small/);
      const phone = await probe(TEXT_FIRST_SCREEN, ['--width', '390']);
      expect(phone.stdout).not.toMatch(/first-screen-view-small/);
    },
    TIMEOUT_MS,
  );
});
