import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, realpathSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { rollup } from 'rollup';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { staticClosure as closureOf } from './dist-closure.mjs';

const root = new URL('../', import.meta.url);
const pkg = JSON.parse(await readFile(new URL('package.json', root), 'utf8'));

/** The default conditions of a published entry: its development condition is tested on its own, below. */
const defaultConditions = (entry) => {
  const { development, ...conditions } = pkg.publishConfig.exports[entry];
  return conditions;
};

/**
 * Whether the static closure of a built entry, as dist-closure follows it, reaches the main entry: an entry that imports only shared
 * chunks must not.
 */
const reachesMainEntry = (entry) =>
  closureOf(fileURLToPath(new URL('dist/', root)), entry).includes('index.js');

test('file URL paths preserve spaces for Rollup', () => {
  const location = join(process.cwd(), 'directory with spaces', 'index.js');
  assert.equal(fileURLToPath(pathToFileURL(location)), location);
});

test('manifest has published and development entry points', () => {
  assert.deepEqual(pkg.exports['./manifest'], {
    development: './src/manifest.ts',
    types: './dist/manifest.d.ts',
    import: './dist/manifest.js',
    require: './dist/manifest.cjs',
    default: './dist/manifest.js',
  });
  assert.deepEqual(defaultConditions('./manifest'), {
    types: './dist/manifest.d.ts',
    import: './dist/manifest.js',
    require: './dist/manifest.cjs',
    default: './dist/manifest.js',
  });
});

test('presets entry point is public in both export maps', () => {
  assert.deepEqual(pkg.exports['./presets'], {
    development: './src/presets.ts',
    types: './dist/presets.d.ts',
    import: './dist/presets.js',
    require: './dist/presets.cjs',
    default: './dist/presets.js',
  });
  assert.deepEqual(defaultConditions('./presets'), {
    types: './dist/presets.d.ts',
    import: './dist/presets.js',
    require: './dist/presets.cjs',
    default: './dist/presets.js',
  });
});

test('the presets entry holds no spec validator: its static closure has no issue code of it', async () => {
  // The presets are valid by construction and register without the validator: the entry must not bundle it. "needs-loop" is an
  // issue code of the validator alone, so a file that holds it holds the validator.
  const loaded = closureOf(fileURLToPath(new URL('dist/', root)), 'presets.js');
  assert.ok(loaded.includes('presets.js'));
  for (const file of loaded) {
    const code = await readFile(new URL(`dist/${file}`, root), 'utf8');
    assert.doesNotMatch(code, /needs-loop/, `${file} holds the spec validator`);
  }
});

test('layout entry point is public in both export maps', () => {
  assert.deepEqual(pkg.exports['./layout'], {
    development: './src/layout.ts',
    types: './dist/layout.d.ts',
    import: './dist/layout.js',
    require: './dist/layout.cjs',
    default: './dist/layout.js',
  });
  assert.deepEqual(defaultConditions('./layout'), {
    types: './dist/layout.d.ts',
    import: './dist/layout.js',
    require: './dist/layout.cjs',
    default: './dist/layout.js',
  });
});

test('value and sequence entry points are public in both export maps', () => {
  for (const name of ['value', 'sequence']) {
    assert.deepEqual(pkg.exports[`./${name}`], {
      development: `./src/${name}-entry.ts`,
      types: `./dist/${name}-entry.d.ts`,
      import: `./dist/${name}-entry.js`,
      require: `./dist/${name}-entry.cjs`,
      default: `./dist/${name}-entry.js`,
    });
    assert.deepEqual(defaultConditions(`./${name}`), {
      types: `./dist/${name}-entry.d.ts`,
      import: `./dist/${name}-entry.js`,
      require: `./dist/${name}-entry.cjs`,
      default: `./dist/${name}-entry.js`,
    });
  }
});

test('the main entry loads the layout engine with a dynamic import only', async () => {
  // The loader may sit in a chunk the main entry imports (the scope entry shares the binding modules with it).
  const sources = await staticClosure('dist/index.js');
  assert.ok(
    sources.some((code) => /import\(["']\.\/layout\.js["']\)/.test(code)),
  );
  for (const code of sources)
    assert.doesNotMatch(code, /^import\b[^;]*["']\.\/layout\.js["']/m);
});

/** The source of each file a built entry loads at once, as dist-closure follows them: its static imports and requires, through its chunks. */
async function staticClosure(entry) {
  const dist = fileURLToPath(new URL('dist/', root));
  return Promise.all(
    closureOf(dist, entry.slice('dist/'.length)).map((file) =>
      readFile(new URL(`dist/${file}`, root), 'utf8'),
    ),
  );
}

test('the main entry reaches values and sequences only through dynamic imports, and holds neither their code', async () => {
  // The loaders may sit in a chunk the main entry imports: the check follows the static imports from the entry.
  for (const [entry, extension] of [
    ['dist/index.js', 'js'],
    ['dist/index.cjs', 'cjs'],
  ]) {
    const sources = await staticClosure(entry);
    for (const name of ['value', 'sequence']) {
      const dynamicImport =
        extension === 'js'
          ? new RegExp(`import\\(["']\\./${name}-entry\\.js["']\\)`)
          : new RegExp(`=>\\s*require\\(["']\\./${name}-entry\\.cjs["']\\)`);
      const staticImport =
        extension === 'js'
          ? new RegExp(`^import\\s[^;]*["']\\./${name}-entry\\.js["']`, 'm')
          : new RegExp(
              `(?:^|[=,;])\\s*require\\(["']\\./${name}-entry\\.cjs["']\\)`,
              'm',
            );
      assert.ok(
        sources.some((code) => dynamicImport.test(code)),
        `${entry} does not load ./${name} dynamically`,
      );
      for (const code of sources) assert.doesNotMatch(code, staticImport);
    }
    for (const code of sources)
      assert.doesNotMatch(
        code,
        /Invalid value spec|Invalid sequence spec|udx-motion-value-/,
      );
  }
});

test('a named runtime key import does not include the manifest', async () => {
  const bundle = await rollup({
    input: 'runtime-key-test',
    plugins: [
      {
        name: 'test-entry',
        resolveId(id) {
          return id === 'runtime-key-test' ? id : null;
        },
        load(id) {
          return id === 'runtime-key-test'
            ? `export { RUNTIME_KEY } from ${JSON.stringify(fileURLToPath(new URL('dist/index.js', root)))};`
            : null;
        },
      },
    ],
    treeshake: true,
  });
  const { output } = await bundle.generate({ format: 'es' });
  await bundle.close();
  // Every chunk of the bundle: the key may sit in a chunk that the entry re-exports from, and a lazy entry it reaches is a chunk too.
  const code = output.map((chunk) => chunk.code).join('\n');
  assert.match(code, /udixio\.motion@1/);
  assert.doesNotMatch(
    code,
    /Motion manifest|validateMotionDocument|motionManifest/,
  );
});

test('public spring resolver import excludes animation providers and engines', async () => {
  const bundleFor = async (name) => {
    const bundle = await rollup({
      input: 'spring-entry',
      plugins: [
        {
          name: 'public-package-entry',
          resolveId(id) {
            if (id === 'spring-entry') return id;
            if (id === '@udixio/motion')
              return fileURLToPath(new URL(pkg.exports['.'].import, root));
            return null;
          },
          load(id) {
            return id === 'spring-entry'
              ? `export { ${name} } from '@udixio/motion';`
              : null;
          },
        },
      ],
      treeshake: true,
    });
    const { output } = await bundle.generate({ format: 'es' });
    await bundle.close();
    return output[0];
  };
  const resolver = await bundleFor('resolveSpring');
  const control = await bundleFor('defineTokens');
  const inputs = Object.keys(resolver.modules);
  assert.match(resolver.code, /resolveSpring/);
  assert.ok(control.code.length > 0);
  assert.ok(resolver.code.length > control.code.length);
  assert.ok(
    inputs.every((id) => !/providers|animejs/.test(id)),
    `unexpected inputs: ${inputs.join(', ')}`,
  );
});

test('public curve resolver import excludes animation providers and engines', async () => {
  const bundle = await rollup({
    input: 'curve-entry',
    plugins: [
      {
        name: 'public-package-entry',
        resolveId(id) {
          if (id === 'curve-entry') return id;
          if (id === '@udixio/motion')
            return fileURLToPath(new URL(pkg.exports['.'].import, root));
          return null;
        },
        load(id) {
          return id === 'curve-entry'
            ? "export { resolveCurve } from '@udixio/motion';"
            : null;
        },
      },
    ],
    treeshake: true,
  });
  try {
    const { output } = await bundle.generate({ format: 'es' });
    const inputs = Object.keys(output[0].modules);
    assert.match(output[0].code, /resolveCurve/);
    assert.ok(
      inputs.every((id) => !/providers|animejs/.test(id)),
      `unexpected inputs: ${inputs.join(', ')}`,
    );
    assert.doesNotMatch(output[0].code, /animejs|MotionProvider/);
  } finally {
    await bundle.close();
  }
});

test('built ESM and CommonJS package entries resolve curves without browser globals', async () => {
  assert.equal(typeof globalThis.window, 'undefined');
  assert.equal(typeof globalThis.document, 'undefined');
  assert.equal(typeof globalThis.matchMedia, 'undefined');
  const esm = await import('@udixio/motion');
  const cjs = createRequire(import.meta.url)('@udixio/motion');
  for (const entry of [esm, cjs]) {
    assert.deepEqual(
      entry.resolveCurve({
        duration: 'duration.medium2',
        easing: 'easing.standard',
      }),
      {
        duration: 300,
        easing: 'cubic-bezier(0.2, 0, 0, 1)',
      },
    );
    assert.throws(() =>
      entry.resolveCurve({
        duration: 'duration.constructor',
        easing: 'easing.linear',
      }),
    );
  }
});

test('the built package refuses an invalid definition when NODE_ENV is production, from ESM and CommonJS', async () => {
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  try {
    const esm = await import('@udixio/motion');
    const cjs = createRequire(import.meta.url)('@udixio/motion');
    for (const [entry, name] of [
      [esm, 'refused-esm'],
      [cjs, 'refused-cjs'],
    ]) {
      assert.throws(
        () => entry.defineMotion(name, { keyframes: [] }),
        (error) =>
          error instanceof TypeError &&
          error.message ===
            `Invalid motion spec "${name}": /spec/keyframes: empty`,
      );
      assert.equal(entry.resolveMotion(name), undefined);
    }
  } finally {
    if (previous === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previous;
  }
});

test('the value and gesture entries load no built-in trigger table: the manifest entry is the one that builds it', async () => {
  // The core loads the built-in triggers, as the markup's attributes and the claims need them: the entries below need neither.
  const dist = fileURLToPath(new URL('dist/', root));
  const builtIn = /"presence",\s*"hover",\s*"press",\s*"scroll"/;
  const holding = async (entry) => {
    const found = [];
    for (const file of closureOf(dist, entry))
      if (builtIn.test(await readFile(new URL(`dist/${file}`, root), 'utf8')))
        found.push(file);
    return found;
  };
  assert.ok(
    (await holding('manifest.js')).length > 0,
    'the manifest entry does not hold the built-in triggers',
  );
  for (const entry of ['value-entry.js', 'gesture-entry.js'])
    assert.deepEqual(
      await holding(entry),
      [],
      `${entry} loads the built-in triggers`,
    );
});

test('the manifest entry loads neither the trigger registry nor the keyframe reader', async () => {
  const loaded = closureOf(
    fileURLToPath(new URL('dist/', root)),
    'manifest.js',
  );
  assert.ok(loaded.length > 0);
  for (const file of loaded) {
    const code = await readFile(new URL(`dist/${file}`, root), 'utf8');
    assert.doesNotMatch(
      code,
      /Trigger name "|is already defined/,
      `${file} holds the trigger registry`,
    );
  }
});

test('the built package reads an invalid inline spec as unread when NODE_ENV is production, from ESM and CommonJS', async () => {
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  try {
    const esm = await import('@udixio/motion/engine');
    const cjs = createRequire(import.meta.url)('@udixio/motion/engine');
    for (const entry of [esm, cjs]) {
      let reading;
      assert.doesNotThrow(() => {
        reading = entry.readMotion({ keyframes: [] });
      });
      assert.equal(reading.frames, null);
      assert.equal(reading.reason, 'invalid');
      assert.deepEqual(reading.issues, ['/spec/keyframes: empty']);
    }
  } finally {
    if (previous === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previous;
  }
});

test('built CSS is the static document stylesheet and the package loads without a DOM', async () => {
  assert.equal(
    await readFile(new URL('dist/motion.css', root), 'utf8'),
    await readFile(new URL('public/motion.css', root), 'utf8'),
  );
  for (const name of [
    'motion-curves.generated.css',
    'motion-springs.generated.css',
  ])
    assert.equal(
      await readFile(new URL(`dist/${name}`, root), 'utf8'),
      await readFile(new URL(`public/${name}`, root), 'utf8'),
    );
  const entry = await import(new URL('dist/index.js', root));
  assert.equal(typeof entry.defineTokens, 'function');
  assert.equal(typeof globalThis.document, 'undefined');
});

test('the motion-css line measures each fragment the stylesheet imports', async () => {
  const { mkdtemp, mkdir, writeFile, symlink, rm } =
    await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { spawnSync } = await import('node:child_process');
  const { randomBytes } = await import('node:crypto');
  const dir = await mkdtemp(join(tmpdir(), 'motion-size-'));
  try {
    const config = (await import(new URL('.size-limit.mjs', root))).default;
    const check = config.find((item) => item.name === 'motion-css');
    assert.ok(check);
    await writeFile(join(dir, '.size-limit.json'), JSON.stringify([check]));
    await writeFile(
      join(dir, 'package.json'),
      JSON.stringify({
        devDependencies: { '@size-limit/preset-small-lib': '*' },
      }),
    );
    await symlink(
      fileURLToPath(new URL('../../node_modules', root)),
      join(dir, 'node_modules'),
      process.platform === 'win32' ? 'junction' : 'dir',
    );
    await mkdir(join(dir, 'dist'));
    const artifact = await readFile(new URL('dist/motion.css', root), 'utf8');
    const path = join(dir, 'dist/motion.css');
    const cli = fileURLToPath(
      new URL('../../node_modules/size-limit/bin.js', root),
    );
    const measure = () => {
      const result = spawnSync(process.execPath, [cli, '--json'], {
        cwd: dir,
        encoding: 'utf8',
      });
      assert.equal(result.status, 0, result.stdout + result.stderr);
      return JSON.parse(result.stdout)[0].size;
    };
    for (const name of [
      'motion-curves.generated.css',
      'motion-springs.generated.css',
    ])
      await writeFile(
        join(dir, 'dist', name),
        await readFile(new URL(`dist/${name}`, root)),
      );
    await writeFile(path, artifact);
    const whole = measure();
    // Each imported fragment is in the figure of the stylesheet: a fragment that grows grows the line.
    for (const name of [
      'motion-curves.generated.css',
      'motion-springs.generated.css',
    ]) {
      const file = join(dir, 'dist', name);
      const original = await readFile(file, 'utf8');
      await writeFile(
        file,
        `${original}\n:root { --oversized: ${randomBytes(4000).toString('hex')}; }\n`,
      );
      assert.ok(
        measure() > whole,
        `${name} is not in the figure of motion-css`,
      );
      await writeFile(file, original);
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('no line of the size configuration has a limit: size-limit measures every entry and fails none', async () => {
  const lines = (await import(new URL('.size-limit.mjs', root))).default;
  assert.ok(lines.length > 0);
  for (const line of lines)
    assert.equal('limit' in line, false, `${line.name} has a limit`);
});

test('no lazy entry is in the static closure of a size line: the ignore of a line cannot hide weight that an entry loads at once', async () => {
  const { default: lines, LAZY_ENTRIES } = await import(
    new URL('.size-limit.mjs', root)
  );
  const dist = fileURLToPath(new URL('dist/', root));
  const lazy = LAZY_ENTRIES.map((entry) => entry.slice('./'.length));
  for (const line of lines) {
    const measured = (
      typeof line.path === 'string' ? [line.path] : line.path
    ).map((path) => path.slice('dist/'.length));
    // Some lines measure a lazy entry of their own (the lazy lines do), so an entry is checked by what it loads, not by its being measured.
    for (const file of measured.filter((path) => path.endsWith('.js'))) {
      const reached = closureOf(dist, file).filter(
        (name) => name !== file && lazy.includes(name),
      );
      assert.deepEqual(
        reached,
        [],
        `${line.name} loads ${reached.join(', ')} at once, through ${file}`,
      );
    }
  }
});

test('policy entry is public in both export maps and internal-policy is gone', () => {
  for (const exportsMap of [pkg.exports, pkg.publishConfig.exports]) {
    assert.equal(exportsMap['./internal-policy'], undefined);
  }
  assert.deepEqual(pkg.exports['./policy'], {
    development: './src/policy.ts',
    types: './dist/policy.d.ts',
    import: './dist/policy.js',
    require: './dist/policy.cjs',
    default: './dist/policy.js',
  });
  assert.deepEqual(defaultConditions('./policy'), {
    types: './dist/policy.d.ts',
    import: './dist/policy.js',
    require: './dist/policy.cjs',
    default: './dist/policy.js',
  });
});

test('policy resolves from built ESM and CommonJS without DOM globals', async () => {
  const esm = await import('@udixio/motion/policy');
  const cjs = createRequire(import.meta.url)('@udixio/motion/policy');
  for (const entry of [esm, cjs]) {
    assert.equal(typeof entry.motionPolicy.retain, 'function');
    entry.motionPolicy.retain();
    assert.equal(entry.motionPolicy.reduced, false);
    entry.motionPolicy.release();
  }
});

test('policy watcher reports a policy that is not reduced from built ESM and CommonJS without DOM globals', async () => {
  const esm = await import('@udixio/motion/policy');
  const cjs = createRequire(import.meta.url)('@udixio/motion/policy');
  for (const entry of [esm, cjs]) {
    const seen = [];
    const stop = entry.watchMotionPolicy((reduced) => seen.push(reduced));
    stop();
    stop();
    assert.deepEqual(seen, [false]);
    assert.equal(typeof entry.createMotionPolicy, 'function');
  }
});

test('active entry point is public in both export maps', () => {
  assert.deepEqual(pkg.exports['./active'], {
    development: './src/active.ts',
    types: './dist/active.d.ts',
    import: './dist/active.js',
    require: './dist/active.cjs',
    default: './dist/active.js',
  });
  assert.deepEqual(defaultConditions('./active'), {
    types: './dist/active.d.ts',
    import: './dist/active.js',
    require: './dist/active.cjs',
    default: './dist/active.js',
  });
  assert.deepEqual(pkg.publishConfig.exports['./active'].development, {
    import: './dist/development/active.js',
    require: './dist/development/active.cjs',
    default: './dist/development/active.js',
  });
});

test('active entry loads from built ESM and CommonJS without DOM globals, shares the policy entry, and the core holds none of it', async () => {
  const esm = await import('@udixio/motion/active');
  const cjs = createRequire(import.meta.url)('@udixio/motion/active');
  for (const entry of [esm, cjs])
    assert.equal(typeof entry.watchActive, 'function');
  const active = await readFile(new URL('dist/active.js', root), 'utf8');
  assert.match(active, /from ["']\.\/policy\.js["']/);
  for (const code of await staticClosure('dist/index.js'))
    assert.doesNotMatch(code, /watchActive|threshold must be between 0 and 1/);
});

test('package index exports the runtime factories from built ESM and CommonJS', async () => {
  const esm = await import('@udixio/motion');
  const cjs = createRequire(import.meta.url)('@udixio/motion');
  for (const entry of [esm, cjs]) {
    assert.equal(typeof entry.getMotionRuntime, 'function');
    assert.equal(typeof entry.retainMotionRuntime, 'function');
  }
});

test('gesture entry point is public in both export maps', () => {
  assert.deepEqual(pkg.exports['./gesture'], {
    development: './src/gesture-entry.ts',
    types: './dist/gesture-entry.d.ts',
    import: './dist/gesture-entry.js',
    require: './dist/gesture-entry.cjs',
    default: './dist/gesture-entry.js',
  });
  assert.deepEqual(defaultConditions('./gesture'), {
    types: './dist/gesture-entry.d.ts',
    import: './dist/gesture-entry.js',
    require: './dist/gesture-entry.cjs',
    default: './dist/gesture-entry.js',
  });
});

test('gesture entry exports the spring that steps its gestures, from built ESM and CommonJS', async () => {
  const esm = await import('@udixio/motion/gesture');
  const cjs = createRequire(import.meta.url)('@udixio/motion/gesture');
  for (const entry of [esm, cjs]) {
    assert.equal(typeof entry.stepSpring, 'function');
  }
});

test('text entry point is public in both export maps', () => {
  assert.deepEqual(pkg.exports['./text'], {
    development: './src/text-entry.ts',
    types: './dist/text-entry.d.ts',
    import: './dist/text-entry.js',
    require: './dist/text-entry.cjs',
    default: './dist/text-entry.js',
  });
  assert.deepEqual(defaultConditions('./text'), {
    types: './dist/text-entry.d.ts',
    import: './dist/text-entry.js',
    require: './dist/text-entry.cjs',
    default: './dist/text-entry.js',
  });
});

test('the main entry reaches gestures only through a dynamic import, and holds none of their code', async () => {
  for (const [entry, extension] of [
    ['dist/index.js', 'js'],
    ['dist/index.cjs', 'cjs'],
  ]) {
    const sources = await staticClosure(entry);
    const dynamicImport =
      extension === 'js'
        ? /import\(["']\.\/gesture-entry\.js["']\)/
        : /=>\s*require\(["']\.\/gesture-entry\.cjs["']\)/;
    const staticImport =
      extension === 'js'
        ? /^import\s[^;]*["']\.\/gesture-entry\.js["']/m
        : /(?:^|[=,;])\s*require\(["']\.\/gesture-entry\.cjs["']\)/m;
    assert.ok(
      sources.some((code) => dynamicImport.test(code)),
      `${entry} does not load ./gesture dynamically`,
    );
    for (const code of sources) {
      assert.doesNotMatch(code, staticImport);
      assert.doesNotMatch(code, /Invalid gesture spec|data-udx-motion-live/);
    }
  }
});

test('the main entry reaches the text module only through a dynamic import, and holds none of its code', async () => {
  for (const [entry, extension] of [
    ['dist/index.js', 'js'],
    ['dist/index.cjs', 'cjs'],
  ]) {
    const sources = await staticClosure(entry);
    const dynamicImport =
      extension === 'js'
        ? /import\(["']\.\/text-entry\.js["']\)/
        : /=>\s*require\(["']\.\/text-entry\.cjs["']\)/;
    const staticImport =
      extension === 'js'
        ? /^import\s[^;]*["']\.\/text-entry\.js["']/m
        : /(?:^|[=,;])\s*require\(["']\.\/text-entry\.cjs["']\)/m;
    assert.ok(
      sources.some((code) => dynamicImport.test(code)),
      `${entry} does not load ./text dynamically`,
    );
    for (const code of sources) {
      assert.doesNotMatch(code, staticImport);
      // The core reads the names of the split's nodes (box.ts skips them in its walk): only the split writes them.
      assert.doesNotMatch(
        code,
        /data-udx-piece|setAttribute\(["`]data-udx-split-source|data-udx-line-word|splitText: /,
      );
    }
  }
});

test('the text entry imports only shared chunks, and the core holds none of the split code', async () => {
  const text = await readFile(new URL('dist/text-entry.js', root), 'utf8');
  const imports = [
    ...text.matchAll(/^import\s[^;]*?from "(\.\/[^"]+)";/gm),
  ].map((match) => match[1]);
  assert.ok(imports.length > 0);
  assert.equal(
    reachesMainEntry('text-entry.js'),
    false,
    'text entry loads the main entry',
  );
  for (const file of imports) {
    assert.notEqual(
      file,
      './index.js',
      'the text entry imports the main entry',
    );
    await readFile(new URL(file, new URL('dist/', root)), 'utf8');
  }
  for (const code of await staticClosure('dist/index.js')) {
    assert.doesNotMatch(
      code,
      /data-udx-piece|setAttribute\(["`]data-udx-split-source|data-udx-line-word|function textRanks|function splitPieces/,
    );
  }
});

test('importing the text entry hands its functions to the main entry', async () => {
  const main = await import('@udixio/motion');
  assert.equal(main.textModule(), undefined);
  await import('@udixio/motion/text');
  assert.equal(typeof main.textModule().playSplit, 'function');
  assert.equal(typeof main.textModule().applySplitFrame, 'function');
  assert.equal(typeof main.textModule().revertSplit, 'function');
});

test('svg entry point is public in both export maps', () => {
  assert.deepEqual(pkg.exports['./svg'], {
    development: './src/svg-entry.ts',
    types: './dist/svg-entry.d.ts',
    import: './dist/svg-entry.js',
    require: './dist/svg-entry.cjs',
    default: './dist/svg-entry.js',
  });
  assert.deepEqual(defaultConditions('./svg'), {
    types: './dist/svg-entry.d.ts',
    import: './dist/svg-entry.js',
    require: './dist/svg-entry.cjs',
    default: './dist/svg-entry.js',
  });
});

test('the svg entry imports anime.js and its svg subpath, and the main entry holds no morph', async () => {
  // The svg entry re-exports the morph module, which holds the import of the subpath: the subpath is in its static closure.
  const loaded = await staticClosure('dist/svg-entry.js');
  assert.ok(
    loaded.some((code) => /from ["']animejs\/svg["']/.test(code)),
    'the svg entry does not import animejs/svg',
  );
  // The morph module holds the error text of the morph: the svg entry reaches it, and the main entry never does.
  assert.ok(
    loaded.some((code) => /morph needs the path/.test(code)),
    'the svg entry does not hold the morph code',
  );
  for (const code of await staticClosure('dist/index.js'))
    assert.doesNotMatch(code, /morph needs the path|morphTo|scratchPath/);
});

test('every types path of both export maps names a declaration file of the build', async () => {
  const { existsSync } = await import('node:fs');
  const { fileURLToPath } = await import('node:url');
  const root = fileURLToPath(new URL('..', import.meta.url));
  for (const map of [pkg.exports, pkg.publishConfig.exports])
    for (const [entry, target] of Object.entries(map))
      if (typeof target === 'object' && target.types)
        assert.ok(
          existsSync(root + target.types.slice(2)),
          `${entry}: ${target.types} is missing`,
        );
});

test('the main entry holds none of the scroll code', async () => {
  for (const code of await staticClosure('dist/index.js'))
    assert.doesNotMatch(
      code,
      /scrollDestination|scrollTo\(|scrollParentOf|startSides|scrollerOf|scroll-padding-/,
    );
});

test('animate entry point is public in both export maps', () => {
  assert.deepEqual(pkg.exports['./animate'], {
    development: './src/animate-entry.ts',
    types: './dist/animate-entry.d.ts',
    import: './dist/animate-entry.js',
    require: './dist/animate-entry.cjs',
    default: './dist/animate-entry.js',
  });
  assert.deepEqual(defaultConditions('./animate'), {
    types: './dist/animate-entry.d.ts',
    import: './dist/animate-entry.js',
    require: './dist/animate-entry.cjs',
    default: './dist/animate-entry.js',
  });
});

test('the animate entry loads from built ESM and CommonJS', async () => {
  const esm = await import('@udixio/motion/animate');
  const cjs = createRequire(import.meta.url)('@udixio/motion/animate');
  for (const entry of [esm, cjs]) {
    assert.equal(typeof entry.animateStyle, 'function');
    assert.equal(typeof entry.createSpring, 'function');
  }
});

test('the main entry holds the manual play of the engine, and neither the owner name nor the spring of the animate entry', async () => {
  const sources = await staticClosure('dist/index.js');
  assert.ok(
    sources.some((code) => /plays nothing with/.test(code)),
    'the main entry does not hold the manual play of the engine',
  );
  for (const code of sources)
    assert.doesNotMatch(code, /"animateStyle"|createSpring/);
});

test('the animate entry imports only shared chunks, never the main entry', async () => {
  const animate = await readFile(
    new URL('dist/animate-entry.js', root),
    'utf8',
  );
  const imports = [
    ...animate.matchAll(/^import\s[^;]*?from "(\.\/[^"]+)";/gm),
  ].map((match) => match[1]);
  assert.ok(imports.length > 0);
  assert.equal(
    reachesMainEntry('animate-entry.js'),
    false,
    'animate entry loads the main entry',
  );
  for (const file of imports) {
    assert.notEqual(
      file,
      './index.js',
      'the animate entry imports the main entry',
    );
    await readFile(new URL(file, new URL('dist/', root)), 'utf8');
  }
});

test('the retired entries are in neither export map', () => {
  for (const entry of ['./scroll', './page', './astro']) {
    assert.equal(pkg.exports[entry], undefined, `${entry} is in exports`);
    assert.equal(
      pkg.publishConfig.exports[entry],
      undefined,
      `${entry} is in publishConfig.exports`,
    );
  }
});

test('the main entry holds none of the page transition code', async () => {
  for (const code of await staticClosure('dist/index.js'))
    assert.doesNotMatch(code, /startViewTransition|udx-forward|udx-back/);
});

test('the main entry holds none of the shared identity registry, which the layout engine creates', async () => {
  for (const code of await staticClosure('dist/index.js'))
    assert.doesNotMatch(
      code,
      /Multiple live shared elements|SHARED_WINDOW|sharedOf/,
    );
  const layout = await staticClosure('dist/layout.js');
  assert.ok(
    layout.some((code) => /Multiple live shared elements/.test(code)),
    'the layout entry does not hold the registry text',
  );
});

test('continuous entry point is public in both export maps', () => {
  assert.deepEqual(pkg.exports['./continuous'], {
    development: './src/continuous-entry.ts',
    types: './dist/continuous-entry.d.ts',
    import: './dist/continuous-entry.js',
    require: './dist/continuous-entry.cjs',
    default: './dist/continuous-entry.js',
  });
  assert.deepEqual(defaultConditions('./continuous'), {
    types: './dist/continuous-entry.d.ts',
    import: './dist/continuous-entry.js',
    require: './dist/continuous-entry.cjs',
    default: './dist/continuous-entry.js',
  });
});

test('the main entry reaches the continuous module only through a dynamic import, and holds none of its code', async () => {
  for (const [entry, extension] of [
    ['dist/index.js', 'js'],
    ['dist/index.cjs', 'cjs'],
  ]) {
    const sources = await staticClosure(entry);
    const dynamicImport =
      extension === 'js'
        ? /import\(["']\.\/continuous-entry\.js["']\)/
        : /=>\s*require\(["']\.\/continuous-entry\.cjs["']\)/;
    const staticImport =
      extension === 'js'
        ? /^import\s[^;]*["']\.\/continuous-entry\.js["']/m
        : /(?:^|[=,;])\s*require\(["']\.\/continuous-entry\.cjs["']\)/m;
    assert.ok(
      sources.some((code) => dynamicImport.test(code)),
      `${entry} does not load ./continuous dynamically`,
    );
    for (const code of sources) {
      assert.doesNotMatch(code, staticImport);
      assert.doesNotMatch(
        code,
        /cover 0%|A scrub could not start|a loop could not animate/,
      );
    }
  }
});

test('the continuous entry imports only shared chunks, and hands its functions to the main entry', async () => {
  const continuous = await readFile(
    new URL('dist/continuous-entry.js', root),
    'utf8',
  );
  const imports = [
    ...continuous.matchAll(/^import\s[^;]*?from "(\.\/[^"]+)";/gm),
  ].map((match) => match[1]);
  assert.ok(imports.length > 0);
  assert.equal(
    reachesMainEntry('continuous-entry.js'),
    false,
    'continuous entry loads the main entry',
  );
  for (const file of imports) {
    assert.notEqual(
      file,
      './index.js',
      'the continuous entry imports the main entry',
    );
    await readFile(new URL(file, new URL('dist/', root)), 'utf8');
  }
  const main = await import('@udixio/motion');
  assert.equal(main.continuousModule(), undefined);
  await import('@udixio/motion/continuous');
  assert.equal(typeof main.continuousModule().createScrubBinding, 'function');
  assert.equal(typeof main.continuousModule().createLoopBinding, 'function');
});

test('scope entry point is public in both export maps', () => {
  assert.deepEqual(pkg.exports['./scope'], {
    development: './src/scope-entry.ts',
    types: './dist/scope-entry.d.ts',
    import: './dist/scope-entry.js',
    require: './dist/scope-entry.cjs',
    default: './dist/scope-entry.js',
  });
  assert.deepEqual(defaultConditions('./scope'), {
    types: './dist/scope-entry.d.ts',
    import: './dist/scope-entry.js',
    require: './dist/scope-entry.cjs',
    default: './dist/scope-entry.js',
  });
});

test('the main entry holds none of the scope code', async () => {
  for (const code of await staticClosure('dist/index.js'))
    assert.doesNotMatch(code, /\bmotion\.inspect\b|"system"|'system'/);
});

test('the scope entry imports only shared chunks, never the main entry', async () => {
  const scope = await readFile(new URL('dist/scope-entry.js', root), 'utf8');
  const imports = [
    ...scope.matchAll(/^import\s[^;]*?from "(\.\/[^"]+)";/gm),
  ].map((match) => match[1]);
  assert.ok(imports.length > 0);
  assert.equal(
    reachesMainEntry('scope-entry.js'),
    false,
    'scope entry loads the main entry',
  );
  for (const file of imports) {
    assert.notEqual(
      file,
      './index.js',
      'the scope entry imports the main entry',
    );
    await readFile(new URL(file, new URL('dist/', root)), 'utf8');
  }
});

test('no built file reads process outside a typeof guard, so a plain page can load every entry', async () => {
  // A bundler replaces `process.env.NODE_ENV` and folds the guarded test away in production; a page without a bundler has no
  // `process` and reads the guard as false.
  const dist = new URL('dist/', root);
  const files = (await readdir(dist)).filter((name) => /\.c?js$/.test(name));
  assert.ok(files.length > 0);
  for (const name of files) {
    const code = await readFile(new URL(name, dist), 'utf8');
    for (const { index } of code.matchAll(/(?<![\w$.])process(?![\w$])/g)) {
      const before = code.slice(Math.max(0, index - 40), index);
      const guarded =
        /typeof $/.test(before) ||
        (code.startsWith('.env.NODE_ENV', index + 7) &&
          /typeof process[^;]{0,24}(?:&&|\|\|)\s*$/.test(before));
      assert.ok(
        guarded,
        `${name}: unguarded process at ${JSON.stringify(code.slice(index, index + 40))}`,
      );
    }
  }
});

test('the publish map gives every entry a development build, with the checks on, beside the default build', async () => {
  const { existsSync } = await import('node:fs');
  const { fileURLToPath } = await import('node:url');
  const dist = fileURLToPath(new URL('dist/', root));
  for (const [entry, target] of Object.entries(pkg.publishConfig.exports)) {
    if (typeof target !== 'object' || !target.import) continue;
    const development = target.development;
    assert.equal(
      typeof development,
      'object',
      `${entry} has no development condition`,
    );
    for (const key of ['import', 'require', 'default']) {
      assert.match(
        development[key],
        /^\.\/dist\/development\//,
        `${entry} ${key} is not in dist/development`,
      );
      assert.ok(
        existsSync(fileURLToPath(new URL(development[key], root))),
        `${entry}: ${development[key]} is missing`,
      );
    }
  }
  assert.ok(existsSync(dist + 'development'));
});

test('the development build keeps the checks on even in production, and a refusal is the same in both builds', async () => {
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  try {
    const development = await import(
      new URL('dist/development/index.js', root)
    );
    const standard = await import(new URL('dist/index.js', root));
    assert.throws(
      () => development.validateMotionSpec({ verb: 'nope' }),
      TypeError,
    );
    assert.throws(
      () => standard.validateMotionSpec({ verb: 'nope' }),
      TypeError,
    );
  } finally {
    if (previous === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previous;
  }
});

test('the development build reads no process: a bundler development build has the checks without it', async () => {
  const { readdir, readFile } = await import('node:fs/promises');
  const dist = new URL('dist/development/', root);
  const files = (await readdir(dist)).filter((name) => /\.c?js$/.test(name));
  assert.ok(files.length > 0);
  for (const name of files) {
    const code = await readFile(new URL(name, dist), 'utf8');
    assert.doesNotMatch(code, /\bprocess\b/, `${name} reads process`);
  }
});

/** The values the engine entry exports. The main entry exports the ones of MAIN_ENGINE_VALUES too, as the same objects (spec §3.1). */
const ENGINE_VALUES = [
  'CLAIM_LEVELS',
  'DRIVER_TIMING',
  'EXIT_SPRING',
  'NEUTRAL_AXIS_BASE',
  'SPATIAL_PROPERTIES',
  'attachedViewsOf',
  'channelsOf',
  'claimsOf',
  'compareClaims',
  'dispatchMotionEnd',
  'dispatchMotionStart',
  'handBackAim',
  'holdKeyframe',
  'parseAxisBase',
  'planTiming',
  'playPlan',
  'propertyOf',
  'readAxisBase',
  'reducedPlan',
  'setStateTween',
  'stateTween',
  'toWaapiKeyframes',
  'BUILT_IN_FACTS',
  'DEFINED_TRIGGER_FACTS',
  'RESERVED_TRIGGER_PREFIXES',
  'RESERVED_TRIGGER_WORDS',
  'defineTrigger',
  'definedTriggers',
  'onTriggerDefined',
  'readMotion',
  'registerBuiltInTrigger',
  'resolveTrigger',
  'claimExternally',
  'legacyClaimer',
  'LEVEL_OF_VERB',
  'settleClaims',
];

/** The engine values that the main entry exports as well: the trigger and claim API a page reads from `@udixio/motion` (spec §3.1). */
const MAIN_ENGINE_VALUES = [
  'attachedViewsOf',
  'BUILT_IN_FACTS',
  'DEFINED_TRIGGER_FACTS',
  'RESERVED_TRIGGER_PREFIXES',
  'RESERVED_TRIGGER_WORDS',
  'defineTrigger',
  'definedTriggers',
  'onTriggerDefined',
  'readMotion',
  'registerBuiltInTrigger',
  'resolveTrigger',
  'claimsOf',
  'setStateTween',
  'stateTween',
];

test('engine entry point is public in both export maps', () => {
  assert.deepEqual(pkg.exports['./engine'], {
    development: './src/engine-entry.ts',
    types: './dist/engine-entry.d.ts',
    import: './dist/engine-entry.js',
    require: './dist/engine-entry.cjs',
    default: './dist/engine-entry.js',
  });
  assert.deepEqual(defaultConditions('./engine'), {
    types: './dist/engine-entry.d.ts',
    import: './dist/engine-entry.js',
    require: './dist/engine-entry.cjs',
    default: './dist/engine-entry.js',
  });
});

test('dist/index.js reaches the claims and the player by static imports only', async () => {
  const sources = await staticClosure('dist/index.js');
  assert.ok(
    sources.some((code) => /legacy:/.test(code)),
    'the claims are not in the static closure of dist/index.js',
  );
  assert.ok(
    sources.some((code) => /playPlan needs at least one keyframe/.test(code)),
    'the player is not in the static closure of dist/index.js',
  );
  for (const code of sources)
    assert.doesNotMatch(
      code,
      /import\(["']\.\/engine-entry\.js["']\)/,
      'dist/index.js loads ./engine-entry.js dynamically',
    );
});

test('dist/state-entry.js, dist/driver-entry.js and dist/attributes-entry.js are reached by a dynamic import only', async () => {
  const sources = await staticClosure('dist/index.js');
  for (const entry of ['state-entry', 'driver-entry', 'attributes-entry']) {
    assert.ok(
      sources.some((code) =>
        new RegExp(`import\\(["']\\./${entry}\\.js["']\\)`).test(code),
      ),
      `dist/index.js does not load ./${entry}.js dynamically`,
    );
    for (const code of sources)
      assert.doesNotMatch(
        code,
        new RegExp(`^import\\s[^;]*["']\\./${entry}\\.js["']`, 'm'),
        `dist/index.js imports ./${entry}.js statically`,
      );
  }
});

test('the main entry holds the engine: no import reaches ./engine-entry.js, and its code is in its static closure', async () => {
  for (const [entry, extension] of [
    ['dist/index.js', 'js'],
    ['dist/index.cjs', 'cjs'],
  ]) {
    const sources = await staticClosure(entry);
    const dynamicImport =
      extension === 'js'
        ? /import\(["']\.\/engine-entry\.js["']\)/
        : /=>\s*require\(["']\.\/engine-entry\.cjs["']\)/;
    const staticImport =
      extension === 'js'
        ? /^import\s[^;]*["']\.\/engine-entry\.js["']/m
        : /(?:^|[=,;])\s*require\(["']\.\/engine-entry\.cjs["']\)/m;
    if (extension === 'js')
      assert.ok(
        sources.some((code) =>
          /playPlan needs at least one keyframe/.test(code),
        ),
        `${entry} does not hold the player`,
      );
    for (const code of sources) {
      assert.doesNotMatch(code, dynamicImport);
      assert.doesNotMatch(code, staticImport);
    }
  }
});

test('the main entry exports the engine values of its trigger and claim API as the engine entry does, and not the others', async () => {
  const engine = await import('@udixio/motion/engine');
  const main = await import('@udixio/motion');
  for (const name of ENGINE_VALUES)
    assert.ok(name in engine, `the engine entry does not export ${name}`);
  for (const name of MAIN_ENGINE_VALUES)
    assert.equal(
      main[name],
      engine[name],
      `the main entry does not export the engine's ${name}`,
    );
  for (const name of ENGINE_VALUES.filter(
    (name) => !MAIN_ENGINE_VALUES.includes(name),
  )) {
    assert.equal(
      name in main,
      false,
      `the main entry exports ${name}, which only the engine entry holds`,
    );
  }
  for (const name of [
    'loadEngine',
    'engineModule',
    'preloadEngine',
    'whenEngine',
    'provideEngine',
  ]) {
    assert.equal(name in main, false, `the main entry still exports ${name}`);
  }
  for (const name of [
    'resolveWaapiTiming',
    'waapiSupport',
    'readKeyframes',
    'isMotionFrames',
    'endFrameOf',
    'readReducedWord',
    'claimLegacy',
    'adoptLegacyClaims',
    'triggerNamesOf',
  ]) {
    assert.ok(name in main, `the main entry does not export ${name}`);
  }
});

test('the core-new line is the main entry as attach, defineMotion and getBinding, with the engine it holds', async () => {
  const limits = (await import(new URL('.size-limit.mjs', root))).default;
  const { path: files, import: imports } = limits.find(
    ({ name }) => name === 'core-new',
  );
  assert.deepEqual(files, ['dist/index.js']);
  assert.deepEqual(imports, {
    'dist/index.js': '{ attach, defineMotion, getBinding }',
  });
  const main = await import('@udixio/motion');
  for (const name of ['attach', 'defineMotion', 'getBinding'])
    assert.ok(name in main, `the main entry does not export ${name}`);
});

test('the engine line bundles its entry as the core line does: the same lazy entries left out', async () => {
  const limits = (await import(new URL('.size-limit.mjs', root))).default;
  const core = limits.find(({ name }) => name === 'core');
  const engine = limits.find(({ name }) => name === 'engine');
  assert.equal(engine.path, 'dist/engine-entry.js');
  assert.equal(engine.import, '*');
  assert.deepEqual(engine.ignore, core.ignore);
});

test('states entry point is public in both export maps', () => {
  assert.deepEqual(pkg.exports['./states'], {
    development: './src/state-entry.ts',
    types: './dist/state-entry.d.ts',
    import: './dist/state-entry.js',
    require: './dist/state-entry.cjs',
    default: './dist/state-entry.js',
  });
  assert.deepEqual(defaultConditions('./states'), {
    types: './dist/state-entry.d.ts',
    import: './dist/state-entry.js',
    require: './dist/state-entry.cjs',
    default: './dist/state-entry.js',
  });
});

test('the main entry reaches the states entry only through a dynamic import, and holds none of its code', async () => {
  for (const [entry, extension] of [
    ['dist/index.js', 'js'],
    ['dist/index.cjs', 'cjs'],
  ]) {
    const sources = await staticClosure(entry);
    const dynamicImport =
      extension === 'js'
        ? /import\(["']\.\/state-entry\.js["']\)/
        : /=>\s*require\(["']\.\/state-entry\.cjs["']\)/;
    const staticImport =
      extension === 'js'
        ? /^import\s[^;]*["']\.\/state-entry\.js["']/m
        : /(?:^|[=,;])\s*require\(["']\.\/state-entry\.cjs["']\)/m;
    assert.ok(
      sources.some((code) => dynamicImport.test(code)),
      `${entry} does not load ./states dynamically`,
    );
    for (const code of sources) assert.doesNotMatch(code, staticImport);
  }
});

test('the states entry imports only shared chunks, never the main entry, and press reaches the main entry through statesModule', async () => {
  const states = await readFile(new URL('dist/state-entry.js', root), 'utf8');
  const imports = [
    ...states.matchAll(/^import\s[^;]*?from "(\.\/[^"]+)";/gm),
  ].map((match) => match[1]);
  assert.ok(imports.length > 0);
  assert.equal(
    reachesMainEntry('state-entry.js'),
    false,
    'state entry loads the main entry',
  );
  for (const file of imports) {
    assert.notEqual(
      file,
      './index.js',
      'the states entry imports the main entry',
    );
    await readFile(new URL(file, new URL('dist/', root)), 'utf8');
  }
  const entry = await import('@udixio/motion/states');
  const main = await import('@udixio/motion');
  assert.equal(typeof main.press, 'function');
  assert.equal(main.statesModule().press, main.press);
  assert.equal('press' in entry, false);
});

test('drivers entry point is public in both export maps', () => {
  assert.deepEqual(pkg.exports['./drivers'], {
    development: './src/driver-entry.ts',
    types: './dist/driver-entry.d.ts',
    import: './dist/driver-entry.js',
    require: './dist/driver-entry.cjs',
    default: './dist/driver-entry.js',
  });
  assert.deepEqual(defaultConditions('./drivers'), {
    types: './dist/driver-entry.d.ts',
    import: './dist/driver-entry.js',
    require: './dist/driver-entry.cjs',
    default: './dist/driver-entry.js',
  });
});

test('the main entry reaches the drivers entry only through a dynamic import, and holds none of its code', async () => {
  for (const [entry, extension] of [
    ['dist/index.js', 'js'],
    ['dist/index.cjs', 'cjs'],
  ]) {
    const sources = await staticClosure(entry);
    const dynamicImport =
      extension === 'js'
        ? /import\(["']\.\/driver-entry\.js["']\)/
        : /=>\s*require\(["']\.\/driver-entry\.cjs["']\)/;
    const staticImport =
      extension === 'js'
        ? /^import\s[^;]*["']\.\/driver-entry\.js["']/m
        : /(?:^|[=,;])\s*require\(["']\.\/driver-entry\.cjs["']\)/m;
    assert.ok(
      sources.some((code) => dynamicImport.test(code)),
      `${entry} does not load ./drivers dynamically`,
    );
    for (const code of sources) assert.doesNotMatch(code, staticImport);
  }
});

test('the drivers entry imports only shared chunks, never the main entry, and makes driversModule answer in the main entry', async () => {
  const drivers = await readFile(new URL('dist/driver-entry.js', root), 'utf8');
  const imports = [
    ...drivers.matchAll(/^import\s[^;]*?from "(\.\/[^"]+)";/gm),
  ].map((match) => match[1]);
  assert.ok(imports.length > 0);
  assert.equal(
    reachesMainEntry('driver-entry.js'),
    false,
    'driver entry loads the main entry',
  );
  for (const file of imports) {
    assert.notEqual(
      file,
      './index.js',
      'the drivers entry imports the main entry',
    );
    await readFile(new URL(file, new URL('dist/', root)), 'utf8');
  }
  assert.equal((await import('@udixio/motion')).driversModule(), undefined);
  await import('@udixio/motion/drivers');
  assert.notEqual((await import('@udixio/motion')).driversModule(), undefined);
});

/** The lines that add to the core: each bundles its entry with the files the core loads left out. */
const ADDING_LINES = ['states', 'drivers', 'axis-split', 'continuous', 'scope'];

test('the lines that add to the core leave out every file the core loads: bundled with a metafile, no file of the core has bytes in the output, and the entry has', async () => {
  const limits = (await import(new URL('.size-limit.mjs', root))).default;
  const { build } = await import('esbuild');
  const packageDir = fileURLToPath(root).replace(/\/$/, '');
  // esbuild names an input by the real path of its file: a dist/ that is a symbolic link is read where it points.
  const dist = realpathSync(fileURLToPath(new URL('dist/', root)));
  const core = closureOf(dist, 'index.js');
  for (const name of ADDING_LINES) {
    const line = limits.find((item) => item.name === name);
    const { metafile } = await build(
      line.modifyEsbuildConfig({
        entryPoints: [line.path],
        bundle: true,
        format: 'esm',
        platform: 'browser',
        minify: true,
        write: false,
        metafile: true,
        absWorkingDir: packageDir,
        external: line.ignore,
      }),
    );
    const kept = Object.values(metafile.outputs).flatMap((output) =>
      Object.entries(output.inputs)
        .filter(([, { bytesInOutput }]) => bytesInOutput > 0)
        .map(([file]) => resolve(packageDir, file)),
    );
    for (const file of core)
      assert.ok(
        !kept.includes(join(dist, file)),
        `${name} bundles ${file}, which the core loads`,
      );
    assert.ok(
      kept.includes(join(dist, line.path.slice('dist/'.length))),
      `${name} does not bundle its entry`,
    );
  }
});

test('no line gzips files one by one: every line but the stylesheet has `import` and a `path` that is one file', async () => {
  const limits = (await import(new URL('.size-limit.mjs', root))).default;
  for (const line of limits) {
    if (line.name === 'motion-css') continue;
    assert.notEqual(line.import, undefined, `${line.name} has no import`);
    assert.equal(
      [line.path].flat().length,
      1,
      `${line.name} measures more than one file`,
    );
  }
});

test('inserted entry point is public in both export maps', () => {
  assert.deepEqual(pkg.exports['./inserted'], {
    development: './src/inserted.ts',
    types: './dist/inserted.d.ts',
    import: './dist/inserted.js',
    require: './dist/inserted.cjs',
    default: './dist/inserted.js',
  });
  assert.deepEqual(defaultConditions('./inserted'), {
    types: './dist/inserted.d.ts',
    import: './dist/inserted.js',
    require: './dist/inserted.cjs',
    default: './dist/inserted.js',
  });
});

test('the inserted entry loads from built ESM and CommonJS, and imports no other file of the build', async () => {
  const esm = await import('@udixio/motion/inserted');
  const cjs = createRequire(import.meta.url)('@udixio/motion/inserted');
  for (const entry of [esm, cjs]) {
    assert.equal(typeof entry.watchInsertions, 'function');
    assert.equal(typeof entry.insertedByScript, 'function');
  }
  assert.equal((await staticClosure('dist/inserted.js')).length, 1);
});

test('the main entry exports neither function of the inserted entry, and holds none of their code', async () => {
  const main = await import('@udixio/motion');
  assert.equal(main.watchInsertions, undefined);
  assert.equal(main.insertedByScript, undefined);
  for (const code of await staticClosure('dist/index.js'))
    assert.doesNotMatch(code, /insertedByScript|watchInsertions/);
});

test('attributes entry point is public in both export maps', () => {
  assert.deepEqual(pkg.exports['./attributes'], {
    development: './src/attributes-entry.ts',
    types: './dist/attributes-entry.d.ts',
    import: './dist/attributes-entry.js',
    require: './dist/attributes-entry.cjs',
    default: './dist/attributes-entry.js',
  });
  assert.deepEqual(defaultConditions('./attributes'), {
    types: './dist/attributes-entry.d.ts',
    import: './dist/attributes-entry.js',
    require: './dist/attributes-entry.cjs',
    default: './dist/attributes-entry.js',
  });
});

test('the main entry reaches the attributes entry only through a dynamic import, and holds none of its code', async () => {
  for (const [entry, extension] of [
    ['dist/index.js', 'js'],
    ['dist/index.cjs', 'cjs'],
  ]) {
    const sources = await staticClosure(entry);
    const dynamicImport =
      extension === 'js'
        ? /import\(["']\.\/attributes-entry\.js["']\)/
        : /=>\s*require\(["']\.\/attributes-entry\.cjs["']\)/;
    const staticImport =
      extension === 'js'
        ? /^import\s[^;]*["']\.\/attributes-entry\.js["']/m
        : /(?:^|[=,;])\s*require\(["']\.\/attributes-entry\.cjs["']\)/m;
    assert.ok(
      sources.some((code) => dynamicImport.test(code)),
      `${entry} does not load ./attributes dynamically`,
    );
    for (const code of sources) assert.doesNotMatch(code, staticImport);
  }
});

test('the attributes entry imports only shared chunks, never the main entry, and makes attributesModule answer in the main entry', async () => {
  const attributes = await readFile(
    new URL('dist/attributes-entry.js', root),
    'utf8',
  );
  const imports = [
    ...attributes.matchAll(/^import\s[^;]*?from "(\.\/[^"]+)";/gm),
  ].map((match) => match[1]);
  assert.equal(
    reachesMainEntry('attributes-entry.js'),
    false,
    'attributes entry loads the main entry',
  );
  for (const file of imports) {
    assert.notEqual(
      file,
      './index.js',
      'the attributes entry imports the main entry',
    );
    await readFile(new URL(file, new URL('dist/', root)), 'utf8');
  }
  assert.equal((await import('@udixio/motion')).attributesModule(), undefined);
  await import('@udixio/motion/attributes');
  assert.notEqual(
    (await import('@udixio/motion')).attributesModule(),
    undefined,
  );
});

test('the attributes line bundles its entry once, as the lazy lines do: the other lazy entries are left out', async () => {
  const { default: limits, LAZY_ENTRIES } = await import(
    new URL('.size-limit.mjs', root)
  );
  const line = limits.find(({ name }) => name === 'attributes');
  assert.equal(line.path, 'dist/attributes-entry.js');
  assert.deepEqual(
    line.ignore,
    LAZY_ENTRIES.filter((entry) => entry !== './attributes-entry.js'),
  );
});

/** The most lines a file of src/claims has, and the file of the one cycle of the registry, with its own cap (spec §2.1). */
const CLAIMS_LINE_LIMIT = 400;
const CLAIMS_LINE_EXCEPTIONS = new Map([['lifecycle.ts', 650]]);
/**
 * The relative paths a file of src/claims loads: the `from` clause of an import or re-export (`import type` and `export … from`
 * included), a bare side-effect `import './x.js'`, and a dynamic `import('./x.js')`.
 */
const RELATIVE_IMPORTS = [
  /^\s*(?:import|export)\s[^;]*?\bfrom\s+["'](\.[^"']+)["']/gm,
  /^\s*import\s*["'](\.[^"']+)["']/gm,
  /(?<![\w$.])import\(\s*["'](\.[^"']+)["']\s*\)/g,
];
const EXPORT_FROM = /^export\s[^;]*?\bfrom\s+["'](\.[^"']+)["']/gm;
/** The relative paths the code of one file of src/claims imports, re-exports or loads. */
const relativeImports = (code) =>
  RELATIVE_IMPORTS.flatMap((pattern) =>
    [...code.matchAll(pattern)].map(([, specifier]) => specifier),
  );
/** A top-level default export, function, constant, class, interface or type alias: claims.ts is the door, it declares none. */
const TOP_LEVEL_DECLARATION =
  /^export\s+default\b|^(?:export\s+)?(?:declare\s+)?(?:abstract\s+)?(?:async\s+)?(?:function|const|let|var|class|enum|interface|namespace)\b|^(?:export\s+)?type\s+\w+\s*(?:<[^>]*>)?\s*=/;

/** The source of each file of src/claims, by name. */
async function claimsSources() {
  const folder = new URL('src/claims/', root);
  const names = (await readdir(folder))
    .filter((name) => name.endsWith('.ts'))
    .sort();
  return new Map(
    await Promise.all(
      names.map(async (name) => [
        name,
        await readFile(new URL(name, folder), 'utf8'),
      ]),
    ),
  );
}

test('no file of src/claims is above 400 lines, but lifecycle.ts, capped at 650', async () => {
  for (const [name, code] of await claimsSources()) {
    const limit = CLAIMS_LINE_EXCEPTIONS.get(name) ?? CLAIMS_LINE_LIMIT;
    const lines = code.split('\n').length - 1;
    assert.ok(lines <= limit, `${name} has ${lines} lines, more than ${limit}`);
  }
});

/** The most lines a file of src/binders or of src/triggers has: a binder is one contract, and a file above this is cut. */
const BINDER_LINE_LIMIT = 400;
/** The most lines attachment.ts has once its binders are cut out: its size after the cut, rounded up to the next 50 (spec §6). */
const ATTACHMENT_LINE_CAP = 950;

/** The source of each file of a folder, by name, excluding the spec files. */
async function sourcesOf(folder) {
  const url = new URL(folder, root);
  const names = (await readdir(url))
    .filter((name) => name.endsWith('.ts') && !name.endsWith('.spec.ts'))
    .sort();
  return new Map(
    await Promise.all(
      names.map(async (name) => [
        name,
        await readFile(new URL(name, url), 'utf8'),
      ]),
    ),
  );
}

test('no file of src/binders or src/triggers is above 400 lines, and attachment.ts is at or below its cap', async () => {
  for (const folder of ['src/binders/', 'src/triggers/']) {
    for (const [name, code] of await sourcesOf(folder)) {
      const lines = code.split('\n').length - 1;
      assert.ok(
        lines <= BINDER_LINE_LIMIT,
        `${folder}${name} has ${lines} lines, more than ${BINDER_LINE_LIMIT}`,
      );
    }
  }
  const attachment = await readFile(new URL('src/attachment.ts', root), 'utf8');
  const lines = attachment.split('\n').length - 1;
  assert.ok(
    lines <= ATTACHMENT_LINE_CAP,
    `attachment.ts has ${lines} lines, more than ${ATTACHMENT_LINE_CAP}`,
  );
});

test('no file of src/binders imports attachment.ts, which imports the binders', async () => {
  for (const [name, code] of await sourcesOf('src/binders/')) {
    for (const specifier of relativeImports(code)) {
      assert.doesNotMatch(
        specifier,
        /(^|\/)attachment(\.js)?$/,
        `binders/${name} imports ${specifier}`,
      );
    }
  }
});

test('the files of src/claims import each other one way, and none imports the door ../claims.js', async () => {
  const sources = await claimsSources();
  const imports = new Map();
  for (const [name, code] of sources) {
    const local = [];
    for (const specifier of relativeImports(code)) {
      assert.doesNotMatch(
        specifier,
        /^\.\.\/claims(\.js)?$/,
        `${name} imports the door ${specifier}`,
      );
      if (specifier.startsWith('./'))
        local.push(specifier.slice(2).replace(/\.js$/, '.ts'));
    }
    for (const target of local)
      assert.ok(
        sources.has(target),
        `${name} imports ${target}, which is not in src/claims`,
      );
    imports.set(name, local);
  }
  // Depth-first: a file reached again while it is still on the chain is a cycle.
  const finished = new Set();
  const visit = (name, chain) => {
    if (finished.has(name)) return;
    if (chain.includes(name))
      assert.fail(
        `a cycle in src/claims: ${[...chain.slice(chain.indexOf(name)), name].join(' -> ')}`,
      );
    for (const target of imports.get(name)) visit(target, [...chain, name]);
    finished.add(name);
  };
  for (const name of imports.keys()) visit(name, []);
});

test('claims.ts is the one door of src/claims: it declares nothing, and it re-exports only from the folder', async () => {
  const code = await readFile(new URL('src/claims.ts', root), 'utf8');
  const declared = code
    .split('\n')
    .find((line) => TOP_LEVEL_DECLARATION.test(line));
  assert.equal(declared, undefined, `claims.ts declares: ${declared}`);
  for (const [, specifier] of code.matchAll(EXPORT_FROM))
    assert.match(specifier, /^\.\/claims\//);
});

test('the animate and the engine entries load the same chunk of the claims registry', async () => {
  // The registry is one WeakMap of its module, and its object of methods is the only one with a `forget` key: both entries must
  // reach the chunk that holds it, and no other (spec §5.3).
  const dist = fileURLToPath(new URL('dist/', root));
  const holding = async (entry) => {
    const found = [];
    for (const file of closureOf(dist, entry)) {
      const code = await readFile(new URL(`dist/${file}`, root), 'utf8');
      if (/\bforget:/.test(code)) found.push(file);
    }
    return found;
  };
  const fromAnimate = await holding('animate-entry.js');
  assert.deepEqual(
    fromAnimate,
    ['claims/registry.js'],
    'animate-entry.js does not reach the chunk that holds the registry',
  );
  assert.deepEqual(await holding('engine-entry.js'), fromAnimate);
});

test('axis-split entry point is public in both export maps', () => {
  assert.deepEqual(pkg.exports['./axis-split'], {
    development: './src/axis-split-entry.ts',
    types: './dist/axis-split-entry.d.ts',
    import: './dist/axis-split-entry.js',
    require: './dist/axis-split-entry.cjs',
    default: './dist/axis-split-entry.js',
  });
  assert.deepEqual(defaultConditions('./axis-split'), {
    types: './dist/axis-split-entry.d.ts',
    import: './dist/axis-split-entry.js',
    require: './dist/axis-split-entry.cjs',
    default: './dist/axis-split-entry.js',
  });
});

test('the split per axis is in the axis-split entry and in no entry a page loads before it', async () => {
  const dist = fileURLToPath(new URL('dist/', root));
  for (const entry of [
    'index.js',
    'engine-entry.js',
    'state-entry.js',
    'driver-entry.js',
    'animate-entry.js',
  ]) {
    for (const file of closureOf(dist, entry)) {
      const code = await readFile(new URL(`dist/${file}`, root), 'utf8');
      assert.doesNotMatch(
        code,
        /registerProperty/,
        `${entry} loads ${file}, which registers the axis properties`,
      );
    }
  }
  let registered = false;
  for (const file of closureOf(dist, 'axis-split-entry.js')) {
    if (
      /registerProperty/.test(
        await readFile(new URL(`dist/${file}`, root), 'utf8'),
      )
    )
      registered = true;
  }
  assert.ok(
    registered,
    'the axis-split entry does not register the axis properties',
  );
});

/** Every target of an export map, at any depth of its conditions. */
const targetsOf = (value) =>
  typeof value === 'string' ? [value] : Object.values(value).flatMap(targetsOf);

test('P1: every target of both export maps is a file of the build, and every file of the build is a module of src', async () => {
  const built = [
    ...targetsOf(pkg.exports),
    ...targetsOf(pkg.publishConfig.exports),
  ].filter((target) => target.startsWith('./dist/'));
  assert.ok(built.length > 0);
  for (const target of built)
    assert.ok(
      existsSync(new URL(target, root)),
      `${target} is not a file of the build`,
    );
  // The development build holds the modules of the default one in its own folder: a file there is the module of the same path.
  const files = (
    await readdir(new URL('dist/', root), { recursive: true })
  ).filter((name) => /\.c?js$/.test(name));
  assert.ok(files.length > 0);
  for (const name of files) {
    const module = name.replace(/^development\//, '').replace(/\.c?js$/, '');
    assert.ok(
      existsSync(new URL(`src/${module}.ts`, root)),
      `dist/${name} is not a module of src`,
    );
  }
  assert.equal(pkg.exports['./animate'].import, './dist/animate-entry.js');
  assert.equal(
    pkg.publishConfig.exports['./animate'].import,
    './dist/animate-entry.js',
  );
  for (const name of ['index.js', 'presets.js', 'layout.js'])
    assert.ok(
      existsSync(new URL(`dist/${name}`, root)),
      `dist/${name} is missing`,
    );
});

test('the build has one file per module of src', () => {
  for (const name of [
    'attach',
    'attachment',
    'triggers/presence',
    'binders/change',
    'binders/in-view',
    'binders/layout',
  ])
    for (const file of [
      `dist/${name}.js`,
      `dist/${name}.cjs`,
      `dist/development/${name}.js`,
    ])
      assert.ok(existsSync(new URL(file, root)), `${file} is missing`);
});
