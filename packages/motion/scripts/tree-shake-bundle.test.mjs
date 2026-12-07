import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BUNDLERS,
  SCENARIOS,
  bundleScenario,
  plainPageLoad,
} from './tree-shake-bundle.mjs';

const packageDir = fileURLToPath(new URL('..', import.meta.url));
const distDir = join(packageDir, 'dist');
const TIMEOUT = 300_000;
const PACKAGE_NAME = '@udixio/motion';

test(
  'each bundler bundles the attach scenario and reports what it kept',
  { timeout: TIMEOUT },
  async () => {
    assert.ok(
      existsSync(join(packageDir, 'dist', 'index.js')),
      'no dist/: build the package first (npx vite build in packages/motion)',
    );
    for (const bundler of BUNDLERS) {
      const bundle = await bundleScenario(bundler, SCENARIOS.attach);
      try {
        assert.ok(bundle.files.length > 0, `${bundler}: no file`);
        assert.ok(
          bundle.files.some((file) => file.initial),
          `${bundler}: no initial file`,
        );
        assert.ok(bundle.keptAtOnce.length > 0, `${bundler}: nothing kept`);
        for (const name of bundle.keptAtOnce)
          assert.ok(
            bundle.kept.includes(name),
            `${bundler}: ${name} is kept at once but not kept`,
          );
        for (const name of bundle.keptAtOnce)
          assert.ok(
            bundle.keptLoadable.includes(name),
            `${bundler}: ${name} is kept at once but not by a file the entry can load`,
          );
        for (const name of bundle.keptLoadable)
          assert.ok(
            bundle.kept.includes(name),
            `${bundler}: ${name} is kept by a file the entry can load, but not kept`,
          );
        assert.ok(
          bundle.files.some((file) => file.loadable && !file.initial),
          `${bundler}: no file the entry can load later`,
        );
        assert.ok(bundle.gzip > 0, `${bundler}: gzip ${bundle.gzip}`);
        for (const name of bundle.kept) {
          assert.ok(
            !name.startsWith('./'),
            `${bundler}: ${name} starts with ./`,
          );
          assert.doesNotMatch(
            name,
            /\.(c|m)?js$/,
            `${bundler}: ${name} keeps the extension of its file`,
          );
        }
        const { dir } = bundle;
        await bundle.dispose();
        assert.equal(existsSync(dir), false, `${bundler}: ${dir} is left`);
      } finally {
        await bundle.dispose();
      }
    }
  },
);

test(
  'the development condition bundles the development build',
  { timeout: TIMEOUT },
  async () => {
    for (const bundler of BUNDLERS) {
      const production = await bundleScenario(bundler, SCENARIOS.defineMotion);
      try {
        const development = await bundleScenario(
          bundler,
          SCENARIOS.defineMotion,
          { development: true },
        );
        try {
          const code = (bundle) =>
            bundle.files
              .filter((file) => file.initial)
              .map((file) => file.code)
              .join('\n');
          assert.match(code(production), /typeof process/, bundler);
          assert.doesNotMatch(code(development), /typeof process/, bundler);
        } finally {
          await development.dispose();
        }
      } finally {
        await production.dispose();
      }
    }
  },
);

test('the plain page loads the closure of its three mapped files', () => {
  const page = plainPageLoad();
  assert.ok(page.requests >= 3, `${page.requests} requests`);
  assert.ok(page.bytes > page.gzipBytes, 'the gzip is not smaller');
  assert.ok(page.gzipBytes > 0, 'no gzip bytes');
});

test(
  'the bare scenario: each bundler keeps at once the floor of ruling 23, and webpack reads the modules it concatenates',
  { timeout: TIMEOUT },
  async () => {
    // Spec §7.6 S1: a bare import keeps the main entry's listener (ruling 23), so index, definition-store and axis-split-request are
    // kept at once in every bundler.
    const RULING_23_FLOOR = ['index', 'definition-store', 'axis-split-request'];
    for (const bundler of BUNDLERS) {
      const bundle = await bundleScenario(bundler, SCENARIOS.bare);
      try {
        const missing = RULING_23_FLOOR.filter(
          (name) => !bundle.keptAtOnce.includes(name),
        );
        assert.deepEqual(
          missing,
          [],
          `${bundler} does not keep at once ${missing.join(', ')}`,
        );
      } finally {
        await bundle.dispose();
      }
    }
    // webpack concatenates some modules into another, and its stats list those under the module they are concatenated into
    // (dependentModules). Which modules it concatenates is webpack's choice and can change with its version, so the check names none:
    // it only requires that the harness reads at least one of them as kept at once.
    const webpackBundle = await bundleScenario('webpack', SCENARIOS.bare);
    try {
      assert.ok(
        webpackBundle.concatenatedAtOnce.length > 0,
        'webpack keeps no concatenated module at once: the modules nested under a concatenation are not read',
      );
    } finally {
      await webpackBundle.dispose();
    }
  },
);

test(
  'the development build names each module by its path under dist/, without the development folder',
  { timeout: TIMEOUT },
  async () => {
    for (const bundler of BUNDLERS) {
      const bundle = await bundleScenario(bundler, SCENARIOS.attach, {
        development: true,
      });
      try {
        assert.ok(bundle.kept.length > 0, `${bundler}: nothing kept`);
        for (const name of bundle.kept) {
          assert.ok(
            !name.startsWith('development/'),
            `${bundler}: ${name} keeps the development folder`,
          );
          assert.ok(
            existsSync(join(distDir, `${name}.js`)) ||
              existsSync(join(distDir, 'development', `${name}.js`)),
            `${bundler}: ${name} is named but is in neither dist/ nor dist/development/`,
          );
        }
      } finally {
        await bundle.dispose();
      }
    }
  },
);

test(
  'a bundler that cannot resolve an import or find an export fails, instead of measuring without it',
  { timeout: TIMEOUT },
  async () => {
    const cases = [
      {
        source: `import 'no-such-package-for-the-measure';\n`,
        reason: /no-such-package-for-the-measure/,
      },
      {
        source: `import { noSuchExport } from '${PACKAGE_NAME}';\nglobalThis.kept = noSuchExport;\n`,
        reason: /noSuchExport/,
      },
    ];
    for (const bundler of BUNDLERS)
      for (const { source, reason } of cases)
        await assert.rejects(
          bundleScenario(bundler, source).then((bundle) => bundle.dispose()),
          reason,
          `${bundler} measured a bundle with the import of ${JSON.stringify(source)} left out`,
        );
  },
);
