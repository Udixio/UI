// The widths probe reads a page at besides its default ones: the viewport breakpoints the project's own source
// uses, as the Tailwind variants sm:, md:, lg:, xl:, 2xl:, max-md: and so on, and the arbitrary min-[640px]: and
// max-[40rem]:. A layout changes at a breakpoint, so the probe reads the page at the breakpoint's width and one
// pixel under it (768 and 767 for md), where the two layouts meet.

import { readdir, readFile } from 'node:fs/promises';
import type { Dirent } from 'node:fs';
import { extname, join } from 'node:path';

// Tailwind's default breakpoints, in CSS pixels; a theme may override them with --breakpoint-<name>.
export const DEFAULT_BREAKPOINTS: Record<string, number> = {
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
  '2xl': 1536,
};
// The root font size a rem or em breakpoint is read against.
export const ROOT_FONT_SIZE = 16;
// The directory of the project's source, and the files read in it.
export const SOURCE_DIRECTORY = 'src';
export const SOURCE_EXTENSIONS = new Set([
  '.tsx',
  '.ts',
  '.jsx',
  '.js',
  '.mjs',
  '.html',
  '.svelte',
  '.vue',
  '.astro',
  '.mdx',
]);
export const STYLE_EXTENSION = '.css';
// A generated file is not the project's own use of a breakpoint.
const GENERATED = /\.generated\./;
// The narrowest width probe reads a page at.
export const MIN_PROBE_WIDTH = 200;

// A breakpoint variant in a class list: not in the middle of a word, so "lg:" in "Flag:" does not count, nor a
// container query (@md:), which follows its container and not the viewport.
const namedVariant = (names: readonly string[]): RegExp =>
  new RegExp(
    '(?<![\\w@-])(?:(?:max|min)-)?(' +
      names
        .map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
        .join('|') +
      '):',
    'g',
  );
const ARBITRARY_VARIANT =
  /(?<![\w@-])(?:max|min)-\[(\d+(?:\.\d+)?)(px|rem|em)\]:/g;
const THEME_BREAKPOINT =
  /--breakpoint-([\w-]+)\s*:\s*(\d+(?:\.\d+)?)(px|rem|em)\s*;/g;

const toPixels = (value: string, unit: string): number =>
  Math.round(Number(value) * (unit === 'px' ? 1 : ROOT_FONT_SIZE));

// The breakpoints a stylesheet defines with --breakpoint-<name>: { name: width }, over the defaults.
export function themeBreakpoints(css: string): Record<string, number> {
  const breakpoints = { ...DEFAULT_BREAKPOINTS };
  for (const [, name, value, unit] of css.matchAll(THEME_BREAKPOINT))
    breakpoints[name] = toPixels(value, unit);
  return breakpoints;
}

// The widths of the breakpoints a source text uses, sorted, without repeats.
export function usedBreakpoints(
  source: string,
  breakpoints: Record<string, number> = DEFAULT_BREAKPOINTS,
): number[] {
  const widths = new Set<number>();
  for (const [, name] of source.matchAll(
    namedVariant(Object.keys(breakpoints)),
  ))
    widths.add(breakpoints[name]);
  for (const [, value, unit] of source.matchAll(ARBITRARY_VARIANT))
    widths.add(toPixels(value, unit));
  return [...widths].sort((a, b) => a - b);
}

// The widths to probe: the base ones, then for each breakpoint its width and the one under it, those that are not
// already there, all sorted. A width under the narrowest probe reads is dropped.
export function widthsWithBreakpoints(
  base: readonly number[],
  breakpoints: readonly number[],
): number[] {
  const widths = new Set(base);
  for (const width of breakpoints)
    for (const candidate of [width - 1, width])
      if (candidate >= MIN_PROBE_WIDTH) widths.add(candidate);
  return [...widths].sort((a, b) => a - b);
}

async function filesUnder(directory: string): Promise<string[]> {
  const entries: Dirent[] = await readdir(directory, {
    recursive: true,
    withFileTypes: true,
  }).catch((): Dirent[] => []);
  return entries
    .filter(
      (entry) =>
        entry.isFile() &&
        !entry.parentPath.split(/[\\/]/).includes('node_modules'),
    )
    .map((entry) => join(entry.parentPath, entry.name));
}

// The widths of the breakpoints a project uses in its source: its stylesheets define the breakpoints (a theme
// may override Tailwind's), its code and markup use them.
export async function projectBreakpoints(
  projectDir: string,
): Promise<number[]> {
  const files = await filesUnder(join(projectDir, SOURCE_DIRECTORY));
  const read = (file: string): Promise<string> => readFile(file, 'utf8');
  const styles = await Promise.all(
    files.filter((file) => extname(file) === STYLE_EXTENSION).map(read),
  );
  const breakpoints = themeBreakpoints(styles.join('\n'));
  const sources = await Promise.all(
    files
      .filter(
        (file) => SOURCE_EXTENSIONS.has(extname(file)) && !GENERATED.test(file),
      )
      .map(read),
  );
  return usedBreakpoints(sources.join('\n'), breakpoints);
}

// The widths probe reads a project at when none is asked for: base, and the breakpoints of its source.
export async function probeWidths(
  projectDir: string,
  base: readonly number[],
): Promise<number[]> {
  return widthsWithBreakpoints(base, await projectBreakpoints(projectDir));
}
