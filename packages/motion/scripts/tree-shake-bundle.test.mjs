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
const TIMEOUT = 300_000;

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
        assert.ok(bundle.gzip > 0, `${bundler}: gzip ${bundle.gzip}`);
        for (const name of bundle.kept) {
          assert.ok(
            !name.startsWith('./'),
            `${bundler}: ${name} starts with ./`,
          );
          assert.doesNotMatch(
            name,
            /\.c?m?js$/,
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
