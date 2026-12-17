#!/usr/bin/env node
// One fast capture of a project's page: node scripts/shot.mjs <projectDir> [--width 1440] [--dark]
//   [--section <n|selector>] [--tabs] [--out file] [--port n] [--scale n]
// The page is served as look does and scrolled through from top to bottom (content revealed on scroll is
// shown), then its full page, or one section (its 1-based number among the top-level header, section and
// footer elements, as in look --sections and probe, or a CSS selector), is written as a PNG. Prints the PNG's path.
// With --tabs, instead of the page, one PNG per tab panel of the main content (each tab is clicked, the motion is
// waited for, the panel is captured): <projectDir>/.look/shot-<width>-<light|dark>-tab-NN-<name>.png, or in the
// directory --out names; one path per line.
// --scale n (1 to 3, 1 by default) takes the capture at n device pixels per CSS pixel: the PNG is n times as wide and
// as high, and the default names carry a -<n>x suffix (a 2x crop of a section: --section 1 --scale 2).
// The default file is <projectDir>/.look/shot-<width>-<light|dark>[-<n>x][-section-<n>].png. Exit codes: 0 done,
// 2 usage or no such section, 3 the capture could not run (no dev server, no browser).
import { mkdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scrollThroughPage } from '../../design-agent-step0/scripts/capture.mjs';
import { LOOK_DIR } from './look.mjs';
import { capturePanels } from './probe-states.mjs';
import {
  DEFAULT_WIDTH,
  MAX_SCALE,
  MIN_SCALE,
  parseSectionSpec,
  withProjectPage,
} from './page-session.mjs';

export const INFRASTRUCTURE_EXIT = 3;
export const USAGE =
  'usage: node scripts/shot.mjs <projectDir> [--width 1440] [--dark] [--section <n|selector>] [--tabs] [--out file|dir] [--port n] [--scale 1|2|3]';

export class UsageError extends Error {}

// The options of the command line; throws a UsageError carrying the usage on a mistake.
export function parseArgs(argv) {
  const options = {
    projectDir: null,
    width: DEFAULT_WIDTH,
    dark: false,
    section: null,
    tabs: false,
    out: null,
    port: null,
    scale: MIN_SCALE,
  };
  const rest = [...argv];
  const value = (flag) => {
    const next = rest.shift();
    if (next === undefined)
      throw new UsageError(flag + ' needs a value\n' + USAGE);
    return next;
  };
  const integer = (flag, minimum, maximum = Infinity) => {
    const number = Number(value(flag));
    if (!Number.isInteger(number) || number < minimum || number > maximum)
      throw new UsageError(
        flag +
          ' needs a whole number' +
          (maximum === Infinity ? '' : ' from ' + minimum + ' to ' + maximum) +
          '\n' +
          USAGE,
      );
    return number;
  };
  while (rest.length > 0) {
    const arg = rest.shift();
    if (arg === '--width') options.width = integer(arg, 200);
    else if (arg === '--port') options.port = integer(arg, 1);
    else if (arg === '--scale')
      options.scale = integer(arg, MIN_SCALE, MAX_SCALE);
    else if (arg === '--section')
      options.section = parseSectionSpec(value(arg));
    else if (arg === '--out') options.out = resolve(value(arg));
    else if (arg === '--dark') options.dark = true;
    else if (arg === '--tabs') options.tabs = true;
    else if (arg.startsWith('--'))
      throw new UsageError('unknown option ' + arg + '\n' + USAGE);
    else if (options.projectDir === null) options.projectDir = arg;
    else throw new UsageError('one project only\n' + USAGE);
  }
  if (options.projectDir === null) throw new UsageError(USAGE);
  return options;
}

// The start of the file names: shot-<width>-<light|dark>, with -<scale>x for a scale above 1.
function captureName(options) {
  return (
    'shot-' +
    options.width +
    '-' +
    (options.dark ? 'dark' : 'light') +
    (options.scale > MIN_SCALE ? '-' + options.scale + 'x' : '')
  );
}

// The PNG's default path, in the project's .look/ directory.
export function defaultOutFile(options) {
  const section =
    options.section === null
      ? ''
      : '-section-' + String(options.section).replace(/[^\w-]+/g, '_');
  return join(
    resolve(options.projectDir),
    LOOK_DIR,
    captureName(options) + section + '.png',
  );
}

// The directory and the file name prefix of the tab panels' PNGs.
export function tabsTarget(options) {
  return {
    directory: options.out ?? join(resolve(options.projectDir), LOOK_DIR),
    prefix: captureName(options) + '-tab-',
  };
}

// Takes the capture of each tab panel and resolves the paths of the PNGs.
export async function shotTabs(options) {
  const { directory, prefix } = tabsTarget(options);
  const { value } = await withProjectPage(
    options.projectDir,
    {
      width: options.width,
      dark: options.dark,
      port: options.port,
      scale: options.scale,
    },
    async ({ page, viewport }) => {
      await scrollThroughPage(page, viewport.height);
      return capturePanels(page, {
        directory,
        prefix,
        within: options.section,
      });
    },
  );
  if (value.length === 0)
    throw new UsageError('no tab panel in the main content of the page');
  return value;
}

// Takes the capture and resolves the path of the PNG.
export async function shot(options) {
  const out = options.out ?? defaultOutFile(options);
  await mkdir(dirname(out), { recursive: true });
  await withProjectPage(
    options.projectDir,
    {
      width: options.width,
      dark: options.dark,
      port: options.port,
      scale: options.scale,
    },
    async ({ page, viewport }) => {
      await scrollThroughPage(page, viewport.height);
      if (options.section === null) {
        await page.screenshot({ path: out, fullPage: true });
        return;
      }
      const handle = (
        await page.evaluateHandle(
          (spec) => window.__probe.scopeRoot(spec),
          options.section,
        )
      ).asElement();
      if (!handle)
        throw new UsageError('no section ' + options.section + ' in the page');
      await handle.screenshot({ path: out });
    },
  );
  return out;
}

async function main() {
  let options;
  try {
    options = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exit(2);
  }
  try {
    if (options.tabs)
      for (const path of await shotTabs(options)) console.log(path);
    else console.log(await shot(options));
  } catch (error) {
    if (error instanceof UsageError) {
      console.error(error.message);
      process.exit(2);
    }
    console.error('shot error: ' + error.message);
    process.exit(INFRASTRUCTURE_EXIT);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
