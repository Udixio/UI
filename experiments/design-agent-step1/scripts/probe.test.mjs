// probe: the command line and the judgement of the page's measures without a browser, then the command
// against a real dev server and browser on a run made from step 0's template in a temporary root.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { createRun } from '../../design-agent-step0/scripts/new-run.mjs';
import { ROOT } from './experiment.mjs';
import {
  analyzePage,
  analyzeStates,
  findingLines,
  formatFinding,
  minTarget,
  parseArgs,
} from './probe.mjs';
import { BRAND, makeRoot, runOptions } from './test-root.mjs';

const execFileAsync = promisify(execFile);
const PROBE = join(ROOT, 'scripts', 'probe.mjs');
const TIMEOUT_MS = 300000;

test('parseArgs reads the project and the options', () => {
  assert.deepEqual(
    parseArgs([
      'proj',
      '--width',
      '390',
      '--dark',
      '--section',
      '3',
      '--motion',
      '--filmstrip',
      '--json',
    ]),
    {
      projectDir: 'proj',
      widths: [390],
      breakpoints: false,
      dark: true,
      section: 3,
      motion: true,
      filmstrip: true,
      json: true,
    },
  );
  assert.equal(
    parseArgs(['proj', '--section', 'main > .hero']).section,
    'main > .hero',
  );
  const defaults = parseArgs(['proj']);
  assert.deepEqual(
    [defaults.widths, defaults.dark, defaults.section, defaults.motion],
    [[390, 1024, 1440], false, null, false],
  );
  // Without --width the breakpoints of the project are probed too; with it, that width only.
  assert.equal(defaults.breakpoints, true);
  assert.equal(parseArgs(['proj', '--width', '768']).breakpoints, false);
});

test('parseArgs refuses a missing project, an unknown option and a bad width', () => {
  assert.throws(() => parseArgs([]), /usage: node scripts\/probe.mjs/);
  assert.throws(() => parseArgs(['proj', '--nope']), /unknown option --nope/);
  assert.throws(
    () => parseArgs(['proj', '--width', 'wide']),
    /--width needs a width/,
  );
  assert.throws(() => parseArgs(['proj', '--width']), /--width needs a value/);
  assert.throws(() => parseArgs(['a', 'b']), /one project only/);
});

test('the minimum target is 24 pixels, 48 on a phone', () => {
  assert.equal(minTarget(1440), 24);
  assert.equal(minTarget(390), 48);
});

const measures = {
  session: ['console error: desktop-light-reduced: boom'],
  pageChecks: {
    failures: [{ kind: 'header wraps', detail: 'the header is 120px tall' }],
    warnings: [
      {
        kind: 'focus trap: maybe',
        detail: '"Hi" in h1',
      },
    ],
  },
  controls: {
    covered: [
      { selector: 'a.cta', label: 'Start', section: 2, by: 'div.overlay' },
    ],
    sizes: [
      {
        selector: 'button.x',
        label: 'Close',
        section: 3,
        width: 16,
        height: 16,
      },
      {
        selector: 'button.ok',
        label: 'Fine',
        section: 3,
        width: 40,
        height: 40,
      },
    ],
  },
  coveredText: {
    checked: 40,
    covered: [
      {
        selector: 'td',
        text: 'Refunds',
        section: 4,
        by: 'div.phone-frame',
      },
    ],
  },
  focus: [
    {
      order: 1,
      selector: 'a.skip',
      label: 'Skip',
      section: 1,
      visible: true,
      indicator: true,
    },
    {
      order: 2,
      selector: 'a.nav',
      label: 'Docs',
      section: 1,
      visible: true,
      indicator: false,
    },
    {
      order: 3,
      selector: 'a.gone',
      label: '',
      section: null,
      visible: false,
      indicator: true,
    },
  ],
};

test('analyzePage turns the measures into findings with their level, kind and place', () => {
  const lines = analyzePage({ ...measures, width: 1440 }).map(formatFinding);
  assert.deepEqual(lines, [
    'FAIL console-error page: boom',
    'FAIL header-wraps page: the header is 120px tall',
    'WARN focus-trap-maybe page: "Hi" in h1',
    'FAIL covered-control a.cta "Start" (section 2): covered by div.overlay',
    'FAIL covered-text "Refunds" (section 4): covered by div.phone-frame',
    'FAIL small-control button.x "Close" (section 3): 16x16 (needs 24x24)',
    'WARN focus-indicator a.nav "Docs" (section 1): Tab 2: the focused element looks the same as when not focused',
    'WARN focus-hidden a.gone: Tab 3 lands on an element that is not visible',
  ]);
});

test('analyzePage turns the layout measures and the pixel contrast into FAIL findings', () => {
  const layout = {
    innerScroll: [
      { selector: 'div.rail', section: 2, scrollWidth: 900, clientWidth: 400 },
    ],
    wrappedChips: [
      { selector: 'span.chip', text: 'Marketplaces', section: 3, lines: 2 },
    ],
    shortTokens: [{ selector: 'time', text: '14 nov.', section: 3 }],
    touching: [{ first: '$12', second: '/mo', gap: 0, section: 4 }],
  };
  const pageChecks = {
    failures: [{ kind: 'pixel contrast', detail: '2.1:1 (needs 3) #fff' }],
    warnings: [],
  };
  assert.deepEqual(
    analyzePage({ session: [], layout, pageChecks, width: 1440 }).map(
      formatFinding,
    ),
    [
      'FAIL pixel-contrast page: 2.1:1 (needs 3) #fff',
      'FAIL inner-scroll div.rail (section 2): content hidden in a horizontal scroll area (900px of content in 400px)',
      'FAIL wrapped-chip "Marketplaces" (section 3): span.chip wraps its text over 2 lines',
      'FAIL short-token-break "14 nov." (section 3): a short text broken over two lines in time',
      'FAIL text-touching "$12" / "/mo" (section 4): texts touch (gap 0px)',
    ],
  );
});

test('analyzePage turns the tab heights and the composition into WARN findings', () => {
  const findings = analyzePage({
    session: [],
    tabHeights: [
      { section: 4, height: 900, tab: 'One' },
      { section: 4, height: 1100, tab: 'Two' },
    ],
    composition: {
      emptyZones: [
        { section: 2, width: 560, height: 280, x: 80, y: 420, nearest: '"Go"' },
      ],
      compressedViews: [
        {
          selector: 'div.dashboard',
          section: 2,
          labels: 10,
          wrapped: 4,
          examples: ['Revenue today'],
        },
      ],
    },
    width: 1440,
  }).map(formatFinding);
  assert.deepEqual(findings, [
    'WARN tab-height-jump section 4: section 4 height changes by 200px between tabs (One 900px, Two 1100px): the page jumps',
    'WARN empty-zone section 2: empty zone 560x280 at 80,420 beside "Go"',
    'WARN compressed-view div.dashboard (section 2): view div.dashboard is too narrow: 4 of 10 labels wrap ("Revenue today")',
  ]);
});

test('analyzePage turns clipped content, truncated texts and offscreen tabs into findings', () => {
  const layout = {
    clipped: [
      {
        excerpt: 'Revenue',
        section: 3,
        selector: 'div.dashboard',
        by: 120,
        side: 'right',
      },
    ],
    truncated: [
      {
        excerpt: 'A long title',
        section: 2,
        selector: 'p.truncate',
        by: 40,
        side: 'right',
      },
    ],
    offscreenTabs: [
      {
        text: 'Partenaires',
        section: 4,
        outside: 'viewport',
        side: 'right',
        by: 80,
      },
      { text: 'Beta', section: 4, outside: 'tablist', side: 'right', by: 20 },
    ],
  };
  assert.deepEqual(
    analyzePage({ session: [], layout, width: 390 }).map(formatFinding),
    [
      'FAIL clipped-content "Revenue" (section 3): clipped by div.dashboard by 120px (right)',
      'WARN truncated-text "A long title" (section 2): cut off by p.truncate by 40px (right)',
      'FAIL offscreen-tab "Partenaires" (section 4): outside the viewport by 80px (right)',
      'FAIL offscreen-tab "Beta" (section 4): outside the tablist by 20px (right), and the tablist does not scroll',
    ],
  );
});

test('analyzePage turns the clip touches, the empty column zones and the first screen into WARN findings', () => {
  const findings = analyzePage({
    session: [],
    layout: {
      clipTouching: [
        { text: 'Title', clipper: 'div.field', section: 1, gap: 0 },
      ],
    },
    composition: {
      columnZones: [
        {
          section: 3,
          column: 'div.text',
          width: 355,
          height: 285,
          x: 140,
          y: 1660,
          nearest: '"Trois moyens."',
        },
      ],
    },
    firstScreen: {
      section: 1,
      actions: [
        { selector: 'a.button', label: 'Ouvrir un compte', bottom: 850 },
        { selector: 'a.link', label: 'Voir', bottom: 700 },
      ],
    },
    width: 1024,
  }).map(formatFinding);
  assert.deepEqual(findings, [
    'WARN text-touching-clip "Title" (section 1): gap 0px to the cut edge of div.field (clip-path)',
    'WARN empty-zone section 3: empty zone 355x285 at 140,1660 beside "Trois moyens.": the other column of its two-column row ends 285px lower',
    'WARN first-screen-action "Ouvrir un compte" (section 1): ends at y 850, below the first screen (768px high)',
  ]);
  // At 1440 the same action ends inside the 900px first screen; a width with no usual height has none to judge.
  const firstScreen = {
    section: 1,
    actions: [{ selector: 'a.button', label: 'Ouvrir un compte', bottom: 850 }],
  };
  assert.deepEqual(
    analyzePage({ session: [], firstScreen, width: 1440 }).map(formatFinding),
    [],
  );
  assert.deepEqual(
    analyzePage({ session: [], firstScreen, width: 1023 }).map(formatFinding),
    [],
  );
});

test('analyzeStates labels the findings of each state, drops those the page already has and warns about the unreachable', () => {
  const smallControl = {
    covered: [],
    sizes: [
      {
        selector: 'button.x',
        label: 'Close',
        section: 3,
        width: 16,
        height: 16,
      },
    ],
  };
  const lines = analyzeStates(
    {
      controls: smallControl,
      states: [
        {
          label: 'tab Pricing',
          controls: smallControl,
          layout: {
            innerScroll: [
              {
                selector: 'div.rail',
                section: 2,
                scrollWidth: 900,
                clientWidth: 400,
              },
            ],
          },
          pageChecks: {
            failures: [{ kind: 'overflow', detail: 'the page is 900px wide' }],
            warnings: [],
          },
        },
        {
          label: 'expanded Billing',
          pageChecks: {
            failures: [{ kind: 'overflow', detail: 'the page is 900px wide' }],
            warnings: [],
          },
        },
      ],
      stateSkips: [
        {
          kind: 'tab',
          name: 'Hidden',
          unreachable: true,
          reason: 'element is covered',
        },
        {
          kind: 'expanded',
          name: 'Link',
          unreachable: false,
          reason: 'did not expand',
        },
      ],
    },
    1440,
  ).map(formatFinding);
  assert.deepEqual(lines, [
    'FAIL overflow page (tab Pricing): the page is 900px wide',
    'FAIL inner-scroll div.rail (section 2) (tab Pricing): content hidden in a horizontal scroll area (900px of content in 400px)',
    'WARN state-unreachable "Hidden" (tab): could not be activated: element is covered',
  ]);
});

test('analyzePage flags the controls under the minimum target of the width', () => {
  const small = (width) =>
    analyzePage({ session: [], controls: measures.controls, width })
      .filter((finding) => finding.kind === 'small-control')
      .map((finding) => finding.where);
  // 16x16 fails at both widths, 40x40 only on a phone.
  assert.deepEqual(small(1440), ['button.x "Close" (section 3)']);
  assert.deepEqual(small(390), [
    'button.x "Close" (section 3)',
    'button.ok "Fine" (section 3)',
  ]);
});

test('findingLines lists FAIL before WARN and counts the lines past eight of a kind', () => {
  const findings = [
    { level: 'WARN', kind: 'fast-motion', where: 'a', detail: 'x' },
    ...Array.from({ length: 10 }, (_, index) => ({
      level: 'FAIL',
      kind: 'small-control',
      where: 'b' + index,
      detail: 'y',
    })),
  ];
  const lines = findingLines(findings);
  assert.equal(lines.length, 10);
  assert.equal(lines[8], 'FAIL small-control 2 more');
  assert.equal(lines[9], 'WARN fast-motion a: x');
});

test('findingLines caps the lines of a kind separately for each width', () => {
  const findings = [390, 1024].flatMap((width) =>
    Array.from({ length: 9 }, (_, index) => ({
      level: 'FAIL',
      kind: 'clipped-content',
      where: 'c' + index + ' [' + width + 'px]',
      detail: 'z',
      width,
    })),
  );
  const lines = findingLines(findings);
  assert.equal(lines.length, 18);
  assert.equal(lines[8], 'FAIL clipped-content 1 more [390px]');
  assert.equal(lines[17], 'FAIL clipped-content 1 more [1024px]');
});

// A page with a covered button, a small control, a heading and a linear bounce that ignores reduced motion.
async function problemRun(t) {
  const root = await makeRoot(t);
  const runDir = createRun({
    brand: BRAND,
    variant: 'A',
    screen: 'probe',
    ...runOptions(root),
  });
  await writeFile(
    join(runDir, 'src', 'App.tsx'),
    `import { ThemeProvider } from '@udixio/ui-react';
import themeConfig from '../theme.config';

export default function App() {
  return (
    <div className="dynamic">
      <ThemeProvider config={themeConfig} />
      <style>{'@keyframes probe-bounce { from { transform: translateX(0) } to { transform: translateX(300px) } }'}</style>
      <header style={{ height: 60 }}>
        <a href="#top">Home</a>
      </header>
      <section id="hero" style={{ padding: 24 }}>
        <h1 style={{ fontSize: 48, fontWeight: 700 }}>Probe title</h1>
        <button style={{ width: 120, height: 40 }}>Covered</button>
        <div
          style={{ width: 40, height: 40, background: '#333', animation: 'probe-bounce 1000ms linear infinite alternate' }}
        />
      </section>
      <section style={{ padding: 24 }}>
        <h2>Second</h2>
        <button aria-label="Close" style={{ width: 12, height: 12 }} />
      </section>
      <div style={{ position: 'absolute', top: 60, left: 0, width: 400, height: 200, background: 'rgba(0,0,0,.1)' }} />
    </div>
  );
}
`,
  );
  return runDir;
}

async function runProbe(runDir, flags = []) {
  try {
    const { stdout, stderr } = await execFileAsync(
      process.execPath,
      [PROBE, runDir, ...flags],
      {
        timeout: TIMEOUT_MS,
      },
    );
    return { code: 0, stdout, stderr };
  } catch (error) {
    return { code: error.code, stdout: error.stdout, stderr: error.stderr };
  }
}

test(
  'probe prints the sections, the covered and small controls and the focus order, and exits 1 on a FAIL',
  { timeout: TIMEOUT_MS },
  async (t) => {
    const runDir = await problemRun(t);
    const { code, stdout, stderr } = await runProbe(runDir, [
      '--width',
      '1440',
    ]);
    assert.equal(code, 1, stderr);
    assert.match(stdout, /^probe .* \(width 1440, light\)/);
    assert.match(stdout, /sections \(3\):/);
    assert.match(stdout, /2 section#hero {2}y=60 /);
    assert.match(stdout, /h1 "Probe title" 48px\/700/);
    assert.match(
      stdout,
      /FAIL covered-control button "Covered" \(section 2\): covered by div/,
    );
    assert.match(
      stdout,
      /FAIL small-control button "Close" \(section 3\): 12x12 \(needs 24x24\)/,
    );
    assert.match(
      stdout,
      /focus order \(first 15 Tab stops\):\n {2}1 a "Home" \(section 1\)/,
    );
    // No --motion: no animation section.
    assert.doesNotMatch(stdout, /animations seen/);
  },
);

test(
  'probe without --width reads 390, 1024 and 1440 and labels each finding with its width',
  { timeout: TIMEOUT_MS },
  async (t) => {
    const runDir = await problemRun(t);
    const { code, stdout, stderr } = await runProbe(runDir);
    assert.equal(code, 1, stderr);
    for (const width of [390, 1024, 1440])
      assert.match(stdout, new RegExp('\\(width ' + width + ', light\\)'));
    assert.match(
      stdout,
      /FAIL small-control button "Close" \(section 3\) \[390px\]: 12x12 \(needs 48x48\)/,
    );
    assert.match(
      stdout,
      /FAIL small-control button "Close" \(section 3\) \[1440px\]: 12x12 \(needs 24x24\)/,
    );
  },
);

test(
  'probe --section --json limits the report to one section and skips the page-wide checks',
  { timeout: TIMEOUT_MS },
  async (t) => {
    const runDir = await problemRun(t);
    const { code, stdout, stderr } = await runProbe(runDir, [
      '--width',
      '1440',
      '--section',
      '3',
      '--json',
    ]);
    assert.equal(code, 1, stderr);
    const report = JSON.parse(stdout);
    assert.deepEqual(
      report.measures.sections.map((section) => section.index),
      [3],
    );
    assert.equal(report.measures.focus, undefined);
    assert.ok(
      report.findings.every((finding) => finding.kind !== 'covered-control'),
    );
    assert.ok(
      report.findings.some((finding) => finding.kind === 'small-control'),
    );
  },
);

test(
  'probe --motion finds the linear bounce and the motion that ignores reduced motion, at a phone width in dark',
  { timeout: TIMEOUT_MS },
  async (t) => {
    const runDir = await problemRun(t);
    const { code, stdout, stderr } = await runProbe(runDir, [
      '--motion',
      '--width',
      '390',
      '--dark',
    ]);
    assert.equal(code, 1, stderr);
    assert.match(stdout, /\(width 390, dark, motion\)/);
    assert.match(stdout, /animations seen in the first 6 s \(1\):/);
    assert.match(
      stdout,
      /CSSAnimation probe-bounce \| 1000ms \| linear \| xinfinite \| alternate/,
    );
    assert.match(
      stdout,
      /keyframes: transform translateX\(0px\) -> translateX\(300px\)/,
    );
    assert.match(stdout, /FAIL abrupt-reversal div/);
    assert.match(stdout, /FAIL reduced-motion div/);
    assert.match(
      stdout,
      /under prefers-reduced-motion: reduce, 1 animation still running/,
    );
    // On a phone the minimum target is 48 pixels.
    assert.match(
      stdout,
      /FAIL small-control button "Covered" \(section 2\): 120x40 \(needs 48x48\)/,
    );
  },
);

// A page whose second tab holds a horizontal scroll area and a heading lost in a gradient, with a collapsed
// disclosure that shows a chip whose text wraps. The first load shows none of them.
async function statesRun(t) {
  const root = await makeRoot(t);
  const runDir = createRun({
    brand: BRAND,
    variant: 'A',
    screen: 'probe-states',
    ...runOptions(root),
  });
  await writeFile(
    join(runDir, 'src', 'App.tsx'),
    `import { useState } from 'react';
import { ThemeProvider } from '@udixio/ui-react';
import themeConfig from '../theme.config';

export default function App() {
  const [tab, setTab] = useState(0);
  const [open, setOpen] = useState(false);
  return (
    <div className="dynamic">
      <ThemeProvider config={themeConfig} />
      <main style={{ padding: 24 }}>
        <h1 style={{ fontSize: 40 }}>States</h1>
        <div role="tablist" style={{ display: 'flex', gap: 8 }}>
          {['One', 'Two'].map((name, index) => (
            <button
              key={name}
              role="tab"
              id={'tab-' + index}
              aria-selected={tab === index}
              aria-controls={'panel-' + index}
              style={{ width: 120, height: 48 }}
              onClick={() => setTab(index)}
            >
              {name}
            </button>
          ))}
        </div>
        {tab === 0 ? (
          <div role="tabpanel" id="panel-0" aria-labelledby="tab-0">
            <p>First panel, fine.</p>
          </div>
        ) : (
          <div role="tabpanel" id="panel-1" aria-labelledby="tab-1">
            <div style={{ width: 300, overflowX: 'auto' }}>
              <div style={{ width: 900 }}>A wide table</div>
            </div>
            <div style={{ background: 'linear-gradient(180deg,#000,#fff)', padding: '60px 0' }}>
              <h2 style={{ color: '#808080', fontSize: 32, margin: 0 }}>Lost in the grey</h2>
            </div>
          </div>
        )}
        <button
          aria-expanded={open}
          aria-controls="more"
          style={{ width: 160, height: 48 }}
          onClick={() => setOpen(!open)}
        >
          More
        </button>
        {open && (
          <div id="more">
            <span style={{ display: 'inline-block', width: 60, borderRadius: 12, background: '#ddd', padding: '4px 8px' }}>
              Place de marche
            </span>
          </div>
        )}
      </main>
    </div>
  );
}
`,
  );
  return runDir;
}

test(
  'probe activates each tab and disclosure and labels what their regions show',
  { timeout: TIMEOUT_MS },
  async (t) => {
    const runDir = await statesRun(t);
    const { code, stdout, stderr } = await runProbe(runDir, [
      '--width',
      '1440',
    ]);
    assert.equal(code, 1, stderr);
    assert.match(
      stdout,
      /states: 2 explored \(tab Two, expanded More\), 0 skipped/,
    );
    assert.match(
      stdout,
      /FAIL inner-scroll div \(section \d+\) \(tab Two\): content hidden in a horizontal scroll area \(900px of content in 300px\)/,
    );
    assert.match(
      stdout,
      /FAIL pixel-contrast page \(tab Two\): .*"Lost in the grey" in h2/,
    );
    assert.match(
      stdout,
      /FAIL wrapped-chip "Place de marche".* \(expanded More\)/,
    );
    // Nothing of the first load's panel is reported.
    assert.doesNotMatch(stdout, /First panel/);
  },
);

// A page with a breakpoint in its source (md:), tabs whose panels differ in height, a hero whose text column is
// short beside a tall figure, and a narrow view whose labels wrap.
async function compositionRun(t) {
  const root = await makeRoot(t);
  const runDir = createRun({
    brand: BRAND,
    variant: 'A',
    screen: 'probe-composition',
    ...runOptions(root),
  });
  await writeFile(
    join(runDir, 'src', 'App.tsx'),
    `import { useState } from 'react';
import { ThemeProvider } from '@udixio/ui-react';
import themeConfig from '../theme.config';

const labels = ['Net revenue today', 'Gross sales total', 'Unique visitors', 'Refunds', 'Chargebacks'];

export default function App() {
  const [tab, setTab] = useState(0);
  return (
    <div className="dynamic">
      <ThemeProvider config={themeConfig} />
      <section style={{ display: 'flex', alignItems: 'flex-start' }} className="md:flex">
        <div style={{ width: '40%' }}>
          <h1 style={{ fontSize: 40 }}>Title</h1>
          <button style={{ width: 160, height: 56 }}>Start</button>
        </div>
        <svg width={600} height={800} role="img" aria-label="Figure">
          <rect width={600} height={800} fill="#99f" />
        </svg>
      </section>
      <section>
        <div role="tablist">
          {['Short', 'Tall'].map((name, index) => (
            <button
              key={name}
              role="tab"
              id={'tab-' + index}
              aria-selected={tab === index}
              aria-controls={'panel-' + index}
              style={{ width: 120, height: 56 }}
              onClick={() => setTab(index)}
            >
              {name}
            </button>
          ))}
        </div>
        <div role="tabpanel" id={'panel-' + tab} aria-labelledby={'tab-' + tab} style={{ height: tab === 0 ? 100 : 400 }}>
          Panel
        </div>
      </section>
      <section>
        <div style={{ width: 90, padding: 8, border: '1px solid #888', borderRadius: 16 }}>
          {labels.map((label) => (
            <div key={label}>{label}</div>
          ))}
        </div>
      </section>
    </div>
  );
}
`,
  );
  return runDir;
}

test(
  'probe reads the breakpoints of the source, and reports the tab height jump, the empty zone and the compressed view',
  { timeout: TIMEOUT_MS },
  async (t) => {
    const runDir = await compositionRun(t);
    const { stdout, stderr } = await runProbe(runDir);
    // md: is 768: the widths are the default ones and 767 and 768.
    for (const width of [390, 767, 768, 1024, 1440])
      assert.match(
        stdout,
        new RegExp('\\(width ' + width + ', light\\)'),
        stderr,
      );
    assert.doesNotMatch(stdout, /\(width 1023, light\)/);
    assert.match(
      stdout,
      /WARN tab-height-jump section 2 \[1440px\]: section 2 height changes by 300px between tabs \(Short \d+px, Tall \d+px\): the page jumps/,
    );
    assert.match(
      stdout,
      /WARN empty-zone section 1 \[1440px\]: empty zone \d+x\d+ at \d+,\d+ beside /,
    );
    // The empty zone is looked for at a desktop width only.
    assert.doesNotMatch(stdout, /empty-zone section \d+ \[(390|767|768)px\]/);
    assert.match(
      stdout,
      /WARN compressed-view div \(section 3\) \[390px\]: view div is too narrow: 3 of 5 labels wrap/,
    );
    // With --width the breakpoints are not read.
    const single = await runProbe(runDir, ['--width', '1440']);
    assert.match(single.stdout, /\(width 1440, light\)/);
    assert.doesNotMatch(single.stdout, /\(width 768, light\)/);
  },
);

// A page whose title touches the cut edge of a clipped field, and whose one action ends at 840px: below the first screen
// of a 1024x768 desktop, inside the 900px one of a 1440x900 desktop.
async function firstScreenRun(t) {
  const root = await makeRoot(t);
  const runDir = createRun({
    brand: BRAND,
    variant: 'A',
    screen: 'probe-first-screen',
    ...runOptions(root),
  });
  await writeFile(
    join(runDir, 'src', 'App.tsx'),
    `import { ThemeProvider } from '@udixio/ui-react';
import themeConfig from '../theme.config';

export default function App() {
  return (
    <div className="dynamic">
      <ThemeProvider config={themeConfig} />
      <header style={{ height: 60 }}>
        <a href="#top" style={{ display: 'inline-block', padding: '8px 12px', background: '#222', color: '#fff' }}>Home</a>
      </header>
      <section style={{ position: 'relative', height: 1000 }}>
        <div
          className="field"
          style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: 300, background: '#99f', clipPath: 'polygon(0 0, 100% 0, 100% 100%, 0 60%)' }}
        />
        <h1 style={{ position: 'absolute', left: 40, top: 150, margin: 0, fontSize: 40 }}>Probe title</h1>
        <button style={{ position: 'absolute', left: 40, top: 740, height: 40, padding: '0 16px', background: '#333', color: '#fff' }}>Go</button>
      </section>
    </div>
  );
}
`,
  );
  return runDir;
}

test(
  'probe reads the first screen at the widths with a usual height, and a title that touches a clip-path edge',
  { timeout: TIMEOUT_MS },
  async (t) => {
    const runDir = await firstScreenRun(t);
    const narrow = await runProbe(runDir, ['--width', '1024']);
    assert.equal(narrow.code, 0, narrow.stderr);
    assert.match(narrow.stdout, /page: height \d+px, viewport 1024x768/);
    assert.match(
      narrow.stdout,
      /first screen 768px: 1 primary action ending at y 840/,
    );
    assert.match(
      narrow.stdout,
      /WARN first-screen-action "Go" \(section 2\): ends at y 840, below the first screen \(768px high\)/,
    );
    assert.match(
      narrow.stdout,
      /WARN text-touching-clip "Probe title" \(section 2\): gap \d+px to the cut edge of div\.field \(clip-path\)/,
    );
    const desktop = await runProbe(runDir, ['--width', '1440']);
    assert.match(desktop.stdout, /page: height \d+px, viewport 1440x900/);
    assert.match(
      desktop.stdout,
      /first screen 900px: 1 primary action ending at y 840/,
    );
    assert.doesNotMatch(desktop.stdout, /first-screen-action/);
  },
);

test('probe exits 2 on a usage mistake and 3 when the page cannot be served', async () => {
  const usage = await runProbe('x', ['--nope']);
  assert.equal(usage.code, 2);
  assert.match(usage.stderr, /unknown option/);
  const none = await runProbe(join(ROOT, 'does-not-exist'));
  assert.equal(none.code, 3);
  assert.match(none.stderr, /probe error:/);
});
