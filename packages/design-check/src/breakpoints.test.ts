// The breakpoints of a project's source and the widths probe reads because of them, without a browser.
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { it, onTestFinished } from 'vitest';
import {
  DEFAULT_BREAKPOINTS,
  probeWidths,
  projectBreakpoints,
  themeBreakpoints,
  usedBreakpoints,
  widthsWithBreakpoints,
} from './breakpoints';

// A temporary directory, removed when the test ends.
async function temporaryDirectory(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'breakpoints-'));
  onTestFinished(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

it('the named variants of a class list give their default widths', () => {
  assert.deepEqual(
    usedBreakpoints(
      '<div className="flex md:grid lg:grid-cols-2 hover:xl:p-4 2xl:gap-8" />',
    ),
    [768, 1024, 1280, 1536],
  );
});

it('the max and min variants, named or arbitrary, give the width they switch at', () => {
  assert.deepEqual(
    usedBreakpoints(
      'max-md:hidden min-[600px]:flex max-[40rem]:p-2 min-lg:block max-[50em]:x',
    ),
    [600, 640, 768, 800, 1024],
  );
});

it('a word that only ends like a variant, a container query and an unknown value are not breakpoints', () => {
  assert.deepEqual(
    usedBreakpoints(
      'const label = "Flag:"; const x = "model:"; @md:flex @container min-[calc(1px+2px)]:flex',
    ),
    [],
  );
});

it('a theme overrides a breakpoint with --breakpoint-<name>, in px or rem', () => {
  const css = '@theme { --breakpoint-md: 50rem; --breakpoint-3xl: 1920px; }';
  const breakpoints = themeBreakpoints(css);
  assert.equal(breakpoints.md, 800);
  assert.equal(breakpoints['3xl'], 1920);
  assert.equal(breakpoints.lg, DEFAULT_BREAKPOINTS.lg);
  assert.deepEqual(
    usedBreakpoints('md:flex 3xl:flex', breakpoints),
    [800, 1920],
  );
});

it('each breakpoint adds its width and the one under it, unless the base has it', () => {
  assert.deepEqual(
    widthsWithBreakpoints([390, 1024, 1440], [768]),
    [390, 767, 768, 1024, 1440],
  );
  assert.deepEqual(
    widthsWithBreakpoints([390, 1024, 1440], [1024]),
    [390, 1023, 1024, 1440],
  );
  assert.deepEqual(
    widthsWithBreakpoints([390, 1024, 1440], []),
    [390, 1024, 1440],
  );
  // Under the narrowest width probe reads, a width is dropped.
  assert.deepEqual(widthsWithBreakpoints([390], [100, 200]), [200, 390]);
});

it('a project is read in its src: code and markup use the breakpoints, stylesheets define them, generated files and node_modules do not count', async () => {
  const dir = await temporaryDirectory();
  await mkdir(join(dir, 'src', 'sections'), { recursive: true });
  await mkdir(join(dir, 'src', 'node_modules', 'lib'), { recursive: true });
  await writeFile(
    join(dir, 'src', 'index.css'),
    '@theme { --breakpoint-md: 50rem; }',
  );
  await writeFile(
    join(dir, 'src', 'sections', 'Hero.tsx'),
    'export const Hero = () => <div className="md:flex max-xl:hidden" />;',
  );
  await writeFile(
    join(dir, 'src', 'udixio.generated.css'),
    '.sm\\:p-1 { x: 1 }',
  );
  await writeFile(
    join(dir, 'src', 'generated.generated.tsx'),
    'const a = "2xl:flex";',
  );
  await writeFile(
    join(dir, 'src', 'node_modules', 'lib', 'index.js'),
    'const a = "sm:flex";',
  );
  assert.deepEqual(await projectBreakpoints(dir), [800, 1280]);
  assert.deepEqual(
    await probeWidths(dir, [390, 1024, 1440]),
    [390, 799, 800, 1024, 1279, 1280, 1440],
  );
});

it('a project without a src reads no breakpoint', async () => {
  const dir = await temporaryDirectory();
  assert.deepEqual(await projectBreakpoints(dir), []);
  assert.deepEqual(await probeWidths(dir, [390, 1024]), [390, 1024]);
});
