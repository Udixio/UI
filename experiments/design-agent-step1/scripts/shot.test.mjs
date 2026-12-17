// shot: the command line, then a capture against a real dev server and browser on a run made from step 0's template.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { createRun } from '../../design-agent-step0/scripts/new-run.mjs';
import { ROOT } from './experiment.mjs';
import { defaultOutFile, parseArgs, tabsTarget } from './shot.mjs';
import { BRAND, makeRoot, runOptions } from './test-root.mjs';

const execFileAsync = promisify(execFile);
const SHOT = join(ROOT, 'scripts', 'shot.mjs');
const TIMEOUT_MS = 300000;
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47]);

test('parseArgs reads the project and the options', () => {
  assert.deepEqual(
    parseArgs([
      'p',
      '--width',
      '390',
      '--dark',
      '--section',
      '2',
      '--tabs',
      '--out',
      'a.png',
      '--port',
      '4400',
      '--scale',
      '2',
    ]),
    {
      projectDir: 'p',
      width: 390,
      dark: true,
      section: 2,
      tabs: true,
      out: resolve('a.png'),
      port: 4400,
      scale: 2,
    },
  );
  assert.deepEqual(parseArgs(['p']), {
    projectDir: 'p',
    width: 1440,
    dark: false,
    section: null,
    tabs: false,
    out: null,
    port: null,
    scale: 1,
  });
  for (const scale of ['1', '2', '3'])
    assert.equal(parseArgs(['p', '--scale', scale]).scale, Number(scale));
});

test('parseArgs refuses what it does not know', () => {
  assert.throws(() => parseArgs([]), /usage: node scripts\/shot.mjs/);
  assert.throws(
    () => parseArgs(['p', '--port', 'x']),
    /--port needs a whole number/,
  );
  assert.throws(() => parseArgs(['p', '--out']), /--out needs a value/);
  for (const scale of ['0', '4', '1.5', 'x'])
    assert.throws(
      () => parseArgs(['p', '--scale', scale]),
      /--scale needs a whole number from 1 to 3/,
    );
  assert.throws(() => parseArgs(['p', '--scale']), /--scale needs a value/);
  assert.throws(() => parseArgs(['p', '--what']), /unknown option --what/);
});

test('the default file is in the project, named after the width, the scheme and the section', () => {
  assert.equal(
    defaultOutFile(parseArgs(['p'])),
    join(resolve('p'), '.look', 'shot-1440-light.png'),
  );
  assert.equal(
    defaultOutFile(
      parseArgs(['p', '--width', '390', '--dark', '--section', '3']),
    ),
    join(resolve('p'), '.look', 'shot-390-dark-section-3.png'),
  );
  assert.match(
    defaultOutFile(parseArgs(['p', '--section', '.a > b'])),
    /shot-1440-light-section-_a_b\.png$/,
  );
  assert.equal(
    defaultOutFile(parseArgs(['p', '--section', '1', '--scale', '2'])),
    join(resolve('p'), '.look', 'shot-1440-light-2x-section-1.png'),
  );
});

test('the tab panels are written in the project, named after the width, the scheme, their number and their tab', () => {
  assert.deepEqual(tabsTarget(parseArgs(['p', '--tabs'])), {
    directory: join(resolve('p'), '.look'),
    prefix: 'shot-1440-light-tab-',
  });
  assert.deepEqual(
    tabsTarget(
      parseArgs(['p', '--tabs', '--dark', '--width', '900', '--out', 'panels']),
    ),
    { directory: resolve('panels'), prefix: 'shot-900-dark-tab-' },
  );
  assert.equal(
    tabsTarget(parseArgs(['p', '--tabs', '--scale', '2'])).prefix,
    'shot-1440-light-2x-tab-',
  );
});

async function runShot(args) {
  try {
    const { stdout, stderr } = await execFileAsync(
      process.execPath,
      [SHOT, ...args],
      { timeout: TIMEOUT_MS },
    );
    return { code: 0, stdout, stderr };
  } catch (error) {
    return { code: error.code, stdout: error.stdout, stderr: error.stderr };
  }
}

const height = (png) => png.readUInt32BE(20);

test(
  'shot writes the page, or one section, as a PNG and prints its path',
  { timeout: TIMEOUT_MS },
  async (t) => {
    const root = await makeRoot(t);
    const runDir = createRun({
      brand: BRAND,
      variant: 'A',
      screen: 'shot',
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
      <section style={{ height: 300, background: '#ffcc00' }}>One</section>
      <section style={{ height: 500, background: '#00ccff' }}>Two</section>
    </div>
  );
}
`,
    );
    const page = await runShot([runDir, '--width', '600']);
    assert.equal(page.code, 0, page.stderr);
    const pagePath = join(runDir, '.look', 'shot-600-light.png');
    assert.equal(page.stdout.trim(), pagePath);
    const pageBytes = await readFile(pagePath);
    assert.deepEqual(pageBytes.subarray(0, 4), PNG_SIGNATURE);
    assert.equal(pageBytes.readUInt32BE(16), 600);
    assert.ok(height(pageBytes) >= 800);

    const out = join(runDir, 'two.png');
    // The same section at two device pixels per CSS pixel: twice as wide and as high.
    const section = await runShot([
      runDir,
      '--width',
      '600',
      '--section',
      '2',
      '--dark',
      '--out',
      out,
      '--port',
      '45123',
    ]);
    assert.equal(section.code, 0, section.stderr);
    assert.equal(section.stdout.trim(), out);
    const sectionBytes = await readFile(out);
    assert.equal(sectionBytes.readUInt32BE(16), 600);
    assert.equal(height(sectionBytes), 500);

    const retina = join(runDir, 'two-2x.png');
    const scaled = await runShot([
      runDir,
      '--width',
      '600',
      '--section',
      '2',
      '--scale',
      '2',
      '--out',
      retina,
    ]);
    assert.equal(scaled.code, 0, scaled.stderr);
    const retinaBytes = await readFile(retina);
    assert.equal(retinaBytes.readUInt32BE(16), 1200);
    assert.equal(height(retinaBytes), 1000);

    const missing = await runShot([runDir, '--section', '9']);
    assert.equal(missing.code, 2);
    assert.match(missing.stderr, /no section 9/);
  },
);

test(
  'shot --tabs writes one PNG per tab panel, the selected tab included, and prints their paths',
  { timeout: TIMEOUT_MS },
  async (t) => {
    const root = await makeRoot(t);
    const runDir = createRun({
      brand: BRAND,
      variant: 'A',
      screen: 'shot-tabs',
      ...runOptions(root),
    });
    await writeFile(
      join(runDir, 'src', 'App.tsx'),
      `import { useState } from 'react';
import { ThemeProvider } from '@udixio/ui-react';
import themeConfig from '../theme.config';

const COLOURS = ['#ffcc00', '#00ccff', '#cc00ff'];

export default function App() {
  const [tab, setTab] = useState(0);
  return (
    <div className="dynamic">
      <ThemeProvider config={themeConfig} />
      <main>
        <div role="tablist">
          {['Plans', 'Usage', 'Billing and invoices'].map((name, index) => (
            <button key={name} role="tab" id={'t' + index} aria-selected={tab === index}
              aria-controls={'p' + index} style={{ height: 48 }} onClick={() => setTab(index)}>{name}</button>
          ))}
        </div>
        <div role="tabpanel" id={'p' + tab} aria-labelledby={'t' + tab}
          style={{ height: 100 + tab * 50, background: COLOURS[tab] }}>Panel {tab}</div>
      </main>
    </div>
  );
}
`,
    );
    const { code, stdout, stderr } = await runShot([runDir, '--tabs']);
    assert.equal(code, 0, stderr);
    const directory = join(runDir, '.look');
    const expected = [
      'shot-1440-light-tab-01-plans.png',
      'shot-1440-light-tab-02-usage.png',
      'shot-1440-light-tab-03-billing-and-invoices.png',
    ].map((name) => join(directory, name));
    assert.deepEqual(stdout.trim().split('\n'), expected);
    for (const [index, path] of expected.entries()) {
      const bytes = await readFile(path);
      assert.deepEqual(bytes.subarray(0, 4), PNG_SIGNATURE);
      // Each panel's own height: the capture is the panel, not the page.
      assert.equal(height(bytes), 100 + index * 50);
    }
    const none = await runShot([runDir, '--tabs', '--section', 'footer']);
    assert.equal(none.code, 2);
    assert.match(none.stderr, /no tab panel/);
  },
);

test('shot exits 2 on a usage mistake and 3 when the page cannot be served', async () => {
  assert.equal((await runShot(['x', '--wat'])).code, 2);
  const none = await runShot([join(ROOT, 'does-not-exist')]);
  assert.equal(none.code, 3);
  assert.match(none.stderr, /shot error:/);
});
