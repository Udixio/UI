// look against a real dev server and browser, on runs made from step 0's template in a temporary root.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { readFile, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { createRun } from '../../design-agent-step0/scripts/new-run.mjs';
import { ROOT } from './experiment.mjs';
import { BRAND, makeRoot, runOptions } from './test-root.mjs';

const execFileAsync = promisify(execFile);
const LOOK = join(ROOT, 'scripts', 'look.mjs');
const TIMEOUT_MS = 300000;
const PNGS = [
  'desktop-light.png',
  'desktop-dark.png',
  'laptop-light.png',
  'tablet-light.png',
  'laptop-small-light.png',
  'mobile-light.png',
  'mobile-dark.png',
];
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
const CONSOLE_MESSAGE = 'look test: console error';
const HOVER_MESSAGE = 'look test: hovered';

function makeRun(root, screen) {
  return createRun({
    brand: BRAND,
    variant: 'A',
    screen,
    ...runOptions(root),
  });
}

// Runs look on a run; resolves its exit code and output whatever the exit code is.
async function runLook(runDir, flags = []) {
  try {
    const { stdout, stderr } = await execFileAsync(
      process.execPath,
      [LOOK, runDir, ...flags],
      {
        timeout: TIMEOUT_MS,
      },
    );
    return { code: 0, stdout, stderr };
  } catch (error) {
    return { code: error.code, stdout: error.stdout, stderr: error.stderr };
  }
}

async function assertPngs(runDir, stdout, names = PNGS) {
  const lookDir = join(runDir, '.look');
  assert.deepEqual(
    stdout.trim().split('\n'),
    names.map((name) => join(lookDir, name)),
  );
  for (const name of names) {
    const bytes = await readFile(join(lookDir, name));
    assert.deepEqual(bytes.subarray(0, 4), PNG_SIGNATURE, name);
  }
}

test('look on a template run writes the seven PNGs, prints their paths and exits 0', async (t) => {
  const root = await makeRoot(t);
  const runDir = makeRun(root, 'one');
  const { code, stdout, stderr } = await runLook(runDir);
  assert.equal(code, 0, stderr);
  await assertPngs(runDir, stdout);
  // No reduced-motion capture and no report: a look only shows.
  await assert.rejects(
    stat(join(runDir, '.look', 'desktop-light-reduced.png')),
  );
});

test(
  'two looks at the same time on two runs both succeed',
  { timeout: TIMEOUT_MS },
  async (t) => {
    const root = await makeRoot(t);
    const first = makeRun(root, 'first');
    const second = makeRun(root, 'second');
    const [a, b] = await Promise.all([runLook(first), runLook(second)]);
    assert.equal(a.code, 0, a.stderr);
    assert.equal(b.code, 0, b.stderr);
    await assertPngs(first, a.stdout);
    await assertPngs(second, b.stdout);
  },
);

// An App that imports several components of the shared install, as a builder's screen does: the
// dependencies vite optimises are the ones two servers would fight over in a shared cache.
async function useComponents(runDir) {
  await writeFile(
    join(runDir, 'src', 'App.tsx'),
    `import { Button, TextField, ThemeProvider } from '@udixio/ui-react';
import themeConfig from '../theme.config';

export default function App() {
  return (
    <div className="dynamic">
      <ThemeProvider config={themeConfig} />
      <Button label="Send" variant="filled" />
      <TextField label="Name" supportingText="Your name" />
    </div>
  );
}
`,
  );
}

test(
  'two looks at the same time on runs that import components both succeed',
  { timeout: TIMEOUT_MS },
  async (t) => {
    const root = await makeRoot(t);
    const first = makeRun(root, 'first');
    const second = makeRun(root, 'second');
    await Promise.all([useComponents(first), useComponents(second)]);
    const [a, b] = await Promise.all([runLook(first), runLook(second)]);
    assert.equal(a.code, 0, a.stderr);
    assert.equal(b.code, 0, b.stderr);
    await assertPngs(first, a.stdout);
    await assertPngs(second, b.stdout);
    // Each run kept its own cache, none went to the shared install.
    await stat(join(first, '.vite-cache', 'deps'));
    await stat(join(second, '.vite-cache', 'deps'));
  },
);

test('look exits 3 when the run has no dev server to start', async (t) => {
  const root = await makeRoot(t);
  const runDir = makeRun(root, 'noserver');
  await rm(join(runDir, 'node_modules'));
  const { code, stdout, stderr } = await runLook(runDir);
  assert.equal(code, 3);
  assert.equal(stdout, '');
  assert.match(stderr, /look error:/);
});

test('look exits 1 with a line per failure and still prints the PNGs', async (t) => {
  const root = await makeRoot(t);
  const runDir = makeRun(root, 'broken');
  const app = join(runDir, 'src', 'App.tsx');
  await writeFile(
    app,
    `console.error('${CONSOLE_MESSAGE}');\n${await readFile(app, 'utf8')}`,
  );
  const { code, stdout, stderr } = await runLook(runDir);
  assert.equal(code, 1);
  await assertPngs(runDir, stdout);
  assert.match(
    stderr,
    /look failed: console error: .*look test: console error/,
  );
});

// A screen with a menu button that opens a panel, and a link that fails when hovered.
const MENU_APP = `import { useState } from 'react';

export default function App() {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <header>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          Menu
        </button>
        <a href="#top" onMouseEnter={() => console.error('${HOVER_MESSAGE}')}>
          Home
        </a>
      </header>
      {open && <nav style={{ position: 'fixed', top: 60, left: 0 }}>Panel</nav>}
      <main>Content</main>
    </div>
  );
}
`;

test(
  'look --interact hovers the links, opens the mobile menu and writes mobile-menu.png',
  { timeout: TIMEOUT_MS },
  async (t) => {
    const root = await makeRoot(t);
    const runDir = makeRun(root, 'menu');
    await writeFile(join(runDir, 'src', 'App.tsx'), MENU_APP);
    // The menu capture follows the one it was taken from.
    const withMenu = [...PNGS];
    withMenu.splice(
      withMenu.indexOf('mobile-light.png') + 1,
      0,
      'mobile-menu.png',
    );
    const { code, stdout, stderr } = await runLook(runDir, ['--interact']);
    // The hover handler of the link logged a console error: the look reports it.
    assert.equal(code, 1, stderr);
    assert.match(stderr, /look failed: console error: .*look test: hovered/);
    await assertPngs(runDir, stdout, withMenu);
    // Without --interact the same screen is not hovered nor clicked.
    const plain = await runLook(runDir);
    assert.equal(plain.code, 0, plain.stderr);
    await assertPngs(runDir, plain.stdout);
    await assert.rejects(stat(join(runDir, '.look', 'mobile-menu.png')));
  },
);

// A screen that is too wide below 800px, has a header whose links wrap below 900px, and a pale text.
const BROKEN_APP = `export default function App() {
  return (
    <div>
      <style>{'@media (max-width: 800px) { .wide { width: 1200px; } } @media (max-width: 900px) { .nav a { width: 50px; } }'}</style>
      <header className="nav" style={{ display: 'flex', gap: 8, padding: 16 }}>
        <a href="#top">Places de marche</a>
        <a href="#top">Se connecter</a>
      </header>
      <section className="wide" style={{ height: 20, background: '#ccc' }}>Wide</section>
      <p style={{ color: '#999', background: '#fff' }}>Pale grey text</p>
    </div>
  );
}
`;

test(
  'look checks overflow, header wrapping and contrast at every width and merges the captures of a failure',
  { timeout: TIMEOUT_MS },
  async (t) => {
    const root = await makeRoot(t);
    const runDir = makeRun(root, 'checks');
    await writeFile(join(runDir, 'src', 'App.tsx'), BROKEN_APP);
    const { code, stdout, stderr } = await runLook(runDir);
    assert.equal(code, 1, stderr);
    await assertPngs(runDir, stdout);
    assert.match(
      stderr,
      /look failed: overflow \(tablet-light\): the page is 1200px wide in a 768px viewport \(section\.wide by 432px\)/,
    );
    assert.match(
      stderr,
      /look failed: overflow \(mobile-light, mobile-dark\): the page is 1200px wide in a 390px viewport/,
    );
    // Not at 1280 or 1024, where the media queries do not apply.
    assert.doesNotMatch(stderr, /overflow \([^)]*(laptop|desktop)/);
    assert.match(
      stderr,
      /look failed: header wraps \(tablet-light, mobile-light, mobile-dark\): .*text wraps in "Places de marche"/,
    );
    assert.match(
      stderr,
      /look failed: contrast \(desktop-light, desktop-dark, laptop-light, tablet-light, laptop-small-light, mobile-light, mobile-dark\): 2\.85:1 \(needs 4\.5\) #999999 on #ffffff, "Pale grey text"/,
    );
  },
);

test(
  'look --tabs writes one PNG per tab panel of the desktop light page, after the page and its sections',
  { timeout: TIMEOUT_MS },
  async (t) => {
    const root = await makeRoot(t);
    const runDir = makeRun(root, 'tabs');
    await writeFile(
      join(runDir, 'src', 'App.tsx'),
      `import { useState } from 'react';

export default function App() {
  const [tab, setTab] = useState(0);
  return (
    <main>
      <div role="tablist">
        {['Plans', 'Usage'].map((name, index) => (
          <button key={name} role="tab" aria-selected={tab === index} onClick={() => setTab(index)}>{name}</button>
        ))}
      </div>
      <div role="tabpanel" style={{ height: 120 }}>Panel {tab}</div>
    </main>
  );
}
`,
    );
    const names = [...PNGS];
    names.splice(1, 0, 'tabs/01-plans.png', 'tabs/02-usage.png');
    const { code, stdout, stderr } = await runLook(runDir, ['--tabs']);
    assert.equal(code, 0, stderr);
    await assertPngs(runDir, stdout, names);
    // A look without --tabs leaves no panel of an earlier one behind.
    const plain = await runLook(runDir);
    assert.equal(plain.code, 0, plain.stderr);
    await assertPngs(runDir, plain.stdout);
    await assert.rejects(stat(join(runDir, '.look', 'tabs')));
  },
);

test(
  'look --sections writes one PNG per top-level header, section and footer of the desktop light page',
  { timeout: TIMEOUT_MS },
  async (t) => {
    const root = await makeRoot(t);
    const runDir = makeRun(root, 'sections');
    await writeFile(
      join(runDir, 'src', 'App.tsx'),
      `export default function App() {
  return (
    <div>
      <header><a href="#top">Home</a></header>
      <main>
        <section id="hero"><h1>Hello</h1></section>
        <section><h2>Second</h2><section>Nested</section></section>
      </main>
      <footer>Bye</footer>
    </div>
  );
}
`,
    );
    const names = [...PNGS];
    names.splice(
      1,
      0,
      'sections/01-header.png',
      'sections/02-hero.png',
      'sections/03-section.png',
      'sections/04-footer.png',
    );
    const { code, stdout, stderr } = await runLook(runDir, ['--sections']);
    assert.equal(code, 0, stderr);
    await assertPngs(runDir, stdout, names);
    // Without --sections no section is written.
    const plain = await runLook(runDir);
    assert.equal(plain.code, 0, plain.stderr);
    await assertPngs(runDir, plain.stdout);
    await assert.rejects(stat(join(runDir, '.look', 'sections')));
  },
);
