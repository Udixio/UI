import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { test } from 'node:test';
import { chromium, firefox, webkit } from 'playwright';
import {
  BUNDLERS,
  RULING_23_FLOOR,
  SCENARIOS,
  bundleScenario,
} from './tree-shake-bundle.mjs';

// The built package, bundled by four bundlers (spec §7.6, group T). S1 to S4 and RF3 read what each bundler keeps of a module that
// imports from the package. S5 bundles a page that attaches and defines motions, serves it, and runs it in each engine of
// MOTION_BROWSERS, as plain-page.test.mjs does. Run after the builds of dist/ and dist/development/.

const TIMEOUT = 300_000;
const PAGE_TIMEOUT = 180_000;
const PAGE_URL = new URL('./tree-shake/page.js', import.meta.url);
const engines = { chromium, firefox, webkit };
const browsers = (process.env.MOTION_BROWSERS ?? 'chromium,firefox,webkit')
  .split(',')
  .map((name) => name.trim());

/** The modules of the engine: what `attach` reaches by its static imports (spec §3.1.1). */
const ENGINE = [
  'attach',
  'attachment',
  'triggers/presence',
  'binders/change',
  'binders/in-view',
  'binders/layout',
];
/** The lazy entries and the modules they load: `attach` loads none of them at once. */
const LAZY = [
  'state-entry',
  'driver-entry',
  'attributes-entry',
  'axis-split-entry',
  'layout',
  'text-entry',
];
/** The bundlers whose `kept` is read on every file of the bundle (spec §7.6): rollup and webpack. Rolldown is read on the files the entry can load. */
const READ_ON_EVERY_FILE = ['rollup', 'webpack'];
/** Why esbuild's reading of what must not be kept is a to-do, not a failure (spec §7.6, 2026-12-07). */
const ESBUILD_LIMIT =
  "esbuild's code splitting loads at once the modules that the lazy entries share with the main entry (spec §7.6, 2026-12-07)";
/** The bundlers of S5. */
const PAGE_BUNDLERS = ['rolldown', 'webpack', 'esbuild'];
/** The builds: the default one, and the development one (S6). */
const BUILDS = [
  ['default', false],
  ['development', true],
];
/** What a bare import keeps of none of its files: no module of the engine, no connect, no bind, no lazy entry's loader, no definition. */
const NOT_BY_A_BARE_IMPORT = [
  ...ENGINE,
  'connect',
  'bind',
  'feature-loader',
  'define-motion',
];
/** What `defineMotion` keeps of none of its files: the same, without `define-motion`, which it is. */
const NOT_BY_DEFINE_MOTION = [...ENGINE, 'connect', 'bind', 'feature-loader'];
/** The page a browser loads: its only script is the entry of the bundle, as a module. */
const PAGE_SHELL = [
  '<!doctype html>',
  '<meta charset="utf-8">',
  '<title>Tree-shaking page</title>',
  '<script type="module" src="/entry.js"></script>',
  '',
].join('\n');

/** Asserts that every module of `names` is among the modules `kept` names. */
function assertKept(kept, names, reading) {
  const missing = names.filter((name) => !kept.includes(name));
  assert.equal(
    missing.length,
    0,
    'not kept ' + reading + ': ' + missing.join(', '),
  );
}

/** Asserts that no module of `names` is among the modules `kept` names. */
function assertNotKept(kept, names, reading) {
  const found = names.filter((name) => kept.includes(name));
  assert.equal(found.length, 0, 'kept ' + reading + ': ' + found.join(', '));
}

/** Bundles `source` with `bundler`, passes the bundle to `check`, and disposes of the bundle after it. */
async function withBundle(bundler, source, development, check) {
  const bundle = await bundleScenario(bundler, source, { development });
  try {
    check(bundle);
  } finally {
    await bundle.dispose();
  }
}

/**
 * Declares one test per bundler and per build. Its title ends with the bundler and the build, and its body gets both.
 * @param {string} title
 * @param {(bundler: string, development: boolean) => unknown} body
 */
function declarePerBundle(title, body) {
  for (const bundler of BUNDLERS)
    for (const [build, development] of BUILDS)
      test(
        title + ' (' + bundler + ', ' + build + ')',
        { timeout: TIMEOUT },
        () => body(bundler, development),
      );
}

/**
 * Reads what each scenario of `scenarios` keeps, in each bundler and build (spec §7.6, S1 to S3). What must be kept is read on the
 * files the entry loads at once, in every bundler. What must not be kept is read on every file of the bundle in rollup and webpack, and
 * on the files the entry can load in rolldown. In esbuild, the reading of what must not be kept is a test of its own, marked as a to-do
 * (ESBUILD_LIMIT): it runs, and its failure is reported as a to-do, so that the limit is seen at each run.
 * @param {string} title - The start of the title, the scenario: the bundler and the build are added to it.
 * @param {{ keeps: string, scenarios: string[], mustKeep: string[], mustNotKeep: string[] }} reading - `keeps` completes the title
 *   with what must be kept, read at once; the scenarios of SCENARIOS; the modules that must be kept, and those that must not.
 */
function declareReading(title, { keeps, scenarios, mustKeep, mustNotKeep }) {
  const readAll = async (bundler, development, read) => {
    for (const scenario of scenarios)
      await withBundle(bundler, SCENARIOS[scenario], development, (bundle) =>
        read(bundle, scenario),
      );
  };
  for (const bundler of BUNDLERS)
    for (const [build, development] of BUILDS) {
      const where = ' (' + bundler + ', ' + build + ')';
      const reads = READ_ON_EVERY_FILE.includes(bundler)
        ? 'any file of the bundle'
        : 'any file the entry can load';
      if (bundler === 'esbuild') {
        test(title + ' ' + keeps + where, { timeout: TIMEOUT }, () =>
          readAll(bundler, development, (bundle, scenario) =>
            assertKept(bundle.keptAtOnce, mustKeep, 'at once by ' + scenario),
          ),
        );
        test(
          title + ' keeps nothing of the engine in ' + reads + where,
          { timeout: TIMEOUT, todo: ESBUILD_LIMIT },
          () =>
            readAll(bundler, development, (bundle, scenario) => {
              assertNotKept(
                bundle.keptAtOnce,
                mustNotKeep,
                'at once by ' + scenario,
              );
              assertNotKept(
                bundle.keptLoadable,
                mustNotKeep,
                'in a file the entry can load, by ' + scenario,
              );
            }),
        );
      } else {
        test(
          title +
            ' ' +
            keeps +
            ', and keeps nothing of the engine in ' +
            reads +
            where,
          { timeout: TIMEOUT },
          () =>
            readAll(bundler, development, (bundle, scenario) => {
              assertKept(bundle.keptAtOnce, mustKeep, 'at once by ' + scenario);
              assertNotKept(
                bundle.keptAtOnce,
                mustNotKeep,
                'at once by ' + scenario,
              );
              if (READ_ON_EVERY_FILE.includes(bundler))
                assertNotKept(
                  bundle.kept,
                  mustNotKeep,
                  'in a file of the bundle, by ' + scenario,
                );
              else
                assertNotKept(
                  bundle.keptLoadable,
                  mustNotKeep,
                  'in a file the entry can load, by ' + scenario,
                );
            }),
        );
      }
    }
}

declareReading('S1: a bare import', {
  keeps: 'keeps the floor of ruling 23 at once',
  scenarios: ['bare'],
  mustKeep: RULING_23_FLOOR,
  mustNotKeep: NOT_BY_A_BARE_IMPORT,
});

declareReading('S2: one constant or one resolver', {
  keeps: 'keeps what a bare import keeps at once',
  scenarios: ['RUNTIME_KEY', 'resolveCurve', 'isMotionDevelopment'],
  mustKeep: RULING_23_FLOOR,
  mustNotKeep: NOT_BY_A_BARE_IMPORT,
});

declareReading('S3: defineMotion', {
  keeps: 'keeps the definition and the floor of ruling 23 at once',
  scenarios: ['defineMotion'],
  mustKeep: [...RULING_23_FLOOR, 'define-motion'],
  mustNotKeep: NOT_BY_DEFINE_MOTION,
});

declarePerBundle(
  'S4: attach keeps the six modules of the engine, and loads no lazy entry at once',
  (bundler, development) =>
    withBundle(bundler, SCENARIOS.attach, development, (bundle) => {
      assertKept(bundle.keptAtOnce, ENGINE, 'at once');
      assertNotKept(bundle.keptAtOnce, LAZY, 'at once');
    }),
);

declarePerBundle(
  'a bare import of the presets entry keeps the presets',
  (bundler, development) =>
    withBundle(bundler, SCENARIOS.presets, development, (bundle) => {
      assertKept(bundle.kept, ['presets', 'definition-store'], 'in the bundle');
    }),
);

/**
 * Serves the page and the files of one bundle, and records each path asked, in the order the server gets the requests.
 * @param {string} folder - The folder the bundle writes its files in, served at the root.
 * @param {string[]} asked - Receives each path asked.
 */
function serve(folder, asked) {
  return new Promise((resolve) => {
    const server = createServer(async (request, response) => {
      const { pathname } = new URL(request.url, 'http://127.0.0.1');
      asked.push(pathname);
      if (pathname === '/') {
        response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
        response.end(PAGE_SHELL);
        return;
      }
      try {
        const body = await readFile(join(folder, pathname));
        response.writeHead(200, {
          'content-type': 'text/javascript; charset=utf-8',
        });
        response.end(body);
      } catch {
        response.writeHead(404).end();
      }
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

/**
 * Runs the page on a bundle of it in one engine, and checks what it binds, in which statement, and when it asks for the axis-split chunk.
 * @param {string} engine - One of MOTION_BROWSERS.
 * @param {{ dir: string, files: { name: string, modules: string[] }[] }} bundle
 * @param {string} scenario - The scenario, as its test titles it: the messages name it.
 */
async function runPage(engine, bundle, scenario) {
  const asked = [];
  const server = await serve(join(bundle.dir, 'out'), asked);
  const browser = await engines[engine].launch();
  try {
    const tab = await browser.newPage();
    const errors = [];
    tab.on('pageerror', (error) => errors.push(error.message));
    tab.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    await tab.goto('http://127.0.0.1:' + server.address().port + '/');
    await tab
      .waitForFunction(
        () => window.done === true || window.failure !== undefined,
        null,
        { timeout: 15_000 },
      )
      .catch(() => {});
    assert.equal(
      await tab.evaluate(() => window.failure ?? null),
      null,
      'the page runs to its end',
    );
    assert.deepEqual(errors, [], 'no page error and no console error');
    assert.equal(
      await tab.evaluate(() => window.done === true),
      true,
      scenario + ': the page did not finish, so it has no result',
    );
    const result = await tab.evaluate(() => window.result);
    assert.deepEqual(
      result.t1,
      ['presence', 'change', 'in-view', 'layout'],
      'T1: the four bindings are defined in the statement after attach',
    );
    assert.deepEqual(
      result.t3,
      { before: false, after: true },
      'T3: the change binds in the statement after its motion is defined',
    );
    assert.equal(
      result.t5,
      true,
      'T5: the waiting change is bound when a listener of onMotionDefined is told',
    );
    assert.equal(
      result.presetDefined,
      true,
      'RF3: a preset is defined once the presets entry is imported',
    );
    await tab
      .waitForFunction(
        () =>
          window.getBinding(window.hoverEl, 'hover') !== undefined &&
          window.getBinding(window.loopEl, 'loop') !== undefined,
        null,
        { timeout: 15_000 },
      )
      .catch(() => {});
    assert.equal(
      await tab.evaluate(
        () => window.getBinding(window.hoverEl, 'hover') !== undefined,
      ),
      true,
      'RF2: hover binds once its state entry is loaded',
    );
    assert.equal(
      await tab.evaluate(
        () => window.getBinding(window.loopEl, 'loop') !== undefined,
      ),
      true,
      'RF2: loop binds once its drivers entry is loaded',
    );
    // The entry is listed among the resource entries once its load ends: the page waits for it to land, as RF2 waits for its bindings.
    await tab
      .waitForFunction(() => window.axisSplitModule?.() !== undefined, null, {
        timeout: 15_000,
      })
      .catch(() => {});
    const afterMark = await tab.evaluate(() => {
      const [mark] = performance.getEntriesByName('beforeAxis', 'mark');
      if (mark === undefined) return null;
      return performance
        .getEntriesByType('resource')
        .filter((entry) => entry.startTime > mark.startTime)
        .map((entry) => new URL(entry.name).pathname);
    });
    assert.notEqual(
      afterMark,
      null,
      'the page marks the point before it defines the axes',
    );
    const holdsAxis = (path) =>
      bundle.files
        .find((file) => '/' + file.name === path)
        ?.modules.includes('axis-split-entry') === true;
    const axisFiles = afterMark.filter(holdsAxis);
    assert.equal(
      axisFiles.length,
      1,
      'one file asked after the mark holds the axis-split entry: ' +
        axisFiles.join(', '),
    );
    assert.equal(
      asked.filter((path) => path === axisFiles[0]).length,
      1,
      axisFiles[0] + ' is asked once',
    );
  } finally {
    await browser.close();
    server.close();
  }
}

for (const bundler of PAGE_BUNDLERS)
  for (const [build, development] of BUILDS)
    for (const engine of browsers)
      test(
        'S5 (' +
          engine +
          '): the bundle of a page that attaches and defines binds in the call, in order, and asks once for the axis-split chunk (' +
          bundler +
          ', ' +
          build +
          ')',
        { timeout: PAGE_TIMEOUT },
        async () => {
          const source = readFileSync(PAGE_URL, 'utf8');
          const bundle = await bundleScenario(bundler, source, { development });
          try {
            assert.ok(
              bundle.files.some(
                (file) => file.name === 'entry.js' && file.initial,
              ),
              'the bundle has its entry, loaded at once',
            );
            await runPage(
              engine,
              bundle,
              'S5 (' + engine + ', ' + bundler + ', ' + build + ')',
            );
          } finally {
            await bundle.dispose();
          }
        },
      );
