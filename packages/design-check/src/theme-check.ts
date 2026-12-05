// Reports what a project's theme does to the colours it was given: udixio-design theme <projectDir>
// The theme is loaded as the theme-color-keys module loads it (the @udixio/theme the project has installed, its own
// theme.config.ts). Printed as "<WARN|INFO> <kind> <palette>: <detail>":
//   WARN theme-error-like    the main role of the tertiary palette or of a custom palette, in light or in dark, has a hue
//                            within 25 degrees of the error role and a chroma within 40% of it: it reads as an error.
//   INFO theme-palette       for each palette given in theme.config.ts: "harmonised" when it is given as a Color (the
//                            variant keeps its hue and takes the chroma of the source), "exact" when it is given as a
//                            callback () => ({ hue, chroma }). A role that differs from the given colour is by design.
//   theme-palette-token      for each token of `colors` that takes the palette at a fixed tone: INFO says whether it
//                            resolves to the given colour. WARN only when the config visibly intends an exact colour (the
//                            token is at the tone of the given colour, or its name or comment says "exact") and the
//                            palette is harmonised so that the token is not the given colour; it names both hexes and the
//                            fix: give the palette as () => ({ hue: c.hue, chroma: c.chroma }).
// Exit codes: 0 done (warnings do not fail it), 2 usage, 3 the theme could not be loaded.
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import {
  EXIT_INFRASTRUCTURE,
  EXIT_OK,
  EXIT_USAGE,
  type ExitCode,
} from './exit-codes';
import { createFinding, formatFinding, type Finding } from './finding';
import {
  loadTheme,
  type ThemeApi,
  type ThemeColour,
  type ThemeConfig,
} from './theme-color-keys';

// A role is read as an error when its hue is at most this many degrees from the error role's...
export const ERROR_HUE_RANGE = 25;
// ...and its chroma differs from the error role's by at most this share of it.
export const ERROR_CHROMA_SHARE = 0.4;
// A token is at the tone of a given colour when it is at most this far from it.
export const INTENT_TONE_TOLERANCE = 0.5;
export const ERROR_ROLE = 'error';
// The palette the error role is compared with first, besides the custom ones.
const TERTIARY_ROLE = 'tertiary';
// The palettes the theme always has: the others of the config are custom.
const STANDARD_PALETTES = new Set([
  'primary',
  'secondary',
  'tertiary',
  'neutral',
  'neutralVariant',
  'error',
]);
// A full turn of the hue wheel, and the percent a share is printed in.
const DEGREES_PER_TURN = 360;
const PERCENT = 100;
const EXACT = /exact/i;
export const USAGE = 'usage: udixio-design theme <projectDir>';

// What a palette of the config is given as: exact when it is a callback, harmonised when it is a Color (with the
// colour the user gave: its hex and its tone).
export type PaletteReading =
  | { readonly exact: true; readonly hue: unknown; readonly chroma: unknown }
  | {
      readonly exact: false;
      readonly hex: string;
      readonly hue: unknown;
      readonly chroma: unknown;
      readonly tone: number;
    };

// A token of `colors` that takes a palette at a fixed tone.
export interface PaletteToken {
  readonly key: string;
  readonly tone: number;
  readonly hex: string;
}

// What analyzeTheme reads: the loaded theme, its config and the text of theme.config.ts.
export interface ThemeAnalysisInput {
  readonly theme: ThemeApi;
  readonly config: ThemeConfig;
  readonly source: string;
}

// The output of the command: one line at a time, as the terminal would print it.
export interface ThemeCheckIo {
  readonly stdout: (line: string) => void;
  readonly stderr: (line: string) => void;
}

const hueDistance = (a: number, b: number): number => {
  const gap = Math.abs(a - b) % DEGREES_PER_TURN;
  return Math.min(gap, DEGREES_PER_TURN - gap);
};
const round = (value: number): number => Math.round(value);

// A property of a value read from the config, which the user wrote: undefined for anything that has no such property.
const propertyOf = (value: unknown, name: string): unknown =>
  value === null || value === undefined
    ? undefined
    : Reflect.get(Object(value), name);

// A role as the theme resolves it in light or in dark: { hex, hue, chroma, tone }. The dark scheme is read through
// context.darkMode, as the generator does: context.temp is not re-entrant (a nested temp in the variant, which reads
// a colour in light, ends the outer one), so a role read inside it can come out in the wrong scheme.
function readRole(theme: ThemeApi, key: string, isDark: boolean): ThemeColour {
  const previous = theme.context.isDark;
  theme.context.darkMode = isDark;
  try {
    const colour = theme.colors.get(key);
    return {
      hex: colour.hex,
      hue: colour.hue,
      chroma: colour.chroma,
      tone: colour.tone,
    };
  } finally {
    theme.context.darkMode = previous;
  }
}

// What a palette of the config is given as: { exact, hue, chroma, hex, tone }. A callback is exact; a Color is
// harmonised and carries the colour the user gave (hex, tone).
function readPalette(theme: ThemeApi, value: unknown): PaletteReading | null {
  if (typeof value === 'function') {
    let hue: unknown;
    let chroma: unknown;
    try {
      ({ hue, chroma } = value(theme.context));
    } catch {
      // A callback that needs more than the context: it is still exact.
    }
    return { exact: true, hue, chroma };
  }
  try {
    const hex = propertyOf(value, 'hex');
    const tone = propertyOf(value, 'tone');
    if (typeof hex === 'string' && typeof tone === 'number')
      return {
        exact: false,
        hex: hex.toLowerCase(),
        hue: propertyOf(value, 'hue'),
        chroma: propertyOf(value, 'chroma'),
        tone,
      };
  } catch {
    // A colour derived from a palette cannot be read outside the theme.
  }
  return null;
}

// The comment lines right above the line of a key of the config, and the ones above the block that opens it when it is
// the first key of it (the comment of `colors: {`), as one text; the end-of-line comment of the key is included.
function commentsOf(lines: readonly string[], key: string): string {
  const index = lines.findIndex((line) =>
    new RegExp('^\\s*' + key + '\\s*[:,]').test(line),
  );
  if (index < 0) return '';
  const found = [lines[index].split('//').slice(1).join('//')];
  let cursor = index - 1;
  for (let opened = false; cursor >= 0; cursor--) {
    const line = lines[cursor];
    if (/^\s*\/\//.test(line)) found.push(line);
    else if (!opened && /^\s*\w+\s*:\s*\{\s*$/.test(line)) opened = true;
    else break;
  }
  return found.join('\n');
}

// The tokens of `colors` that take a palette at a fixed tone (the same in light and in dark): [{ key, tone }].
function tokensOfPalette(
  theme: ThemeApi,
  config: ThemeConfig,
  palette: string,
): PaletteToken[] {
  const tokens: PaletteToken[] = [];
  for (const [key, value] of Object.entries(config.colors ?? {})) {
    const source = propertyOf(value, 'source');
    if (
      propertyOf(source, 'kind') !== 'palette' ||
      propertyOf(propertyOf(source, 'options'), 'palette') !== palette
    )
      continue;
    const light = readRole(theme, key, false);
    const dark = readRole(theme, key, true);
    if (light.tone !== dark.tone) continue;
    tokens.push({ key, tone: light.tone, hex: light.hex });
  }
  return tokens;
}

// The findings of a loaded theme, each one a WARN or an INFO. source is the text of theme.config.ts.
export function analyzeTheme({
  theme,
  config,
  source,
}: ThemeAnalysisInput): Finding[] {
  const findings: Finding[] = [];
  const roles = new Set(theme.colors.getAll().keys());
  const customPalettes = Object.keys(config.palettes ?? {}).filter(
    (key) => !STANDARD_PALETTES.has(key),
  );
  if (roles.has(ERROR_ROLE)) {
    for (const key of [TERTIARY_ROLE, ...customPalettes]) {
      if (!roles.has(key)) continue;
      const modes: string[] = [];
      for (const [name, isDark] of [
        ['light', false],
        ['dark', true],
      ] as const) {
        const role = readRole(theme, key, isDark);
        const error = readRole(theme, ERROR_ROLE, isDark);
        if (
          hueDistance(role.hue, error.hue) <= ERROR_HUE_RANGE &&
          Math.abs(role.chroma - error.chroma) <=
            ERROR_CHROMA_SHARE * error.chroma
        )
          modes.push(
            name +
              ' ' +
              role.hex +
              ' (hue ' +
              round(role.hue) +
              ', chroma ' +
              round(role.chroma) +
              ') against the error ' +
              error.hex +
              ' (hue ' +
              round(error.hue) +
              ', chroma ' +
              round(error.chroma) +
              ')',
          );
      }
      if (modes.length > 0)
        findings.push(
          createFinding(
            'WARN',
            'theme-error-like',
            key,
            'reads as an error: ' +
              modes.join('; ') +
              '; its hue is within ' +
              ERROR_HUE_RANGE +
              ' degrees of the error role and its chroma within ' +
              ERROR_CHROMA_SHARE * PERCENT +
              '% of it',
          ),
        );
    }
  }
  const lines = source.split('\n');
  for (const [key, value] of Object.entries(config.palettes ?? {})) {
    const palette = readPalette(theme, value);
    if (!palette) continue;
    findings.push(
      createFinding(
        'INFO',
        'theme-palette',
        key,
        palette.exact
          ? 'exact (given as hue/chroma)'
          : 'harmonised (given as a Color: hue kept, chroma from the source)',
      ),
    );
    for (const token of tokensOfPalette(theme, config, key)) {
      const label =
        token.key + ' (' + key + ' at tone ' + round(token.tone) + ')';
      if (palette.exact) {
        findings.push(
          createFinding(
            'INFO',
            'theme-palette-token',
            key,
            label + ' resolves to ' + token.hex + ', exact in hue and chroma',
          ),
        );
        continue;
      }
      const isGiven = token.hex === palette.hex;
      const atGivenTone =
        Math.abs(token.tone - palette.tone) <= INTENT_TONE_TOLERANCE;
      const saysExact =
        EXACT.test(token.key) || EXACT.test(commentsOf(lines, token.key));
      if (isGiven) {
        findings.push(
          createFinding(
            'INFO',
            'theme-palette-token',
            key,
            label + ' resolves to the given colour ' + palette.hex,
          ),
        );
      } else if (atGivenTone || saysExact) {
        findings.push(
          createFinding(
            'WARN',
            'theme-palette-token',
            key,
            label +
              ' is meant to be the exact colour but resolves to ' +
              token.hex +
              ', not the given ' +
              palette.hex +
              ' (the palette is harmonised); fix: give the palette as () => ({ hue: c.hue, chroma: c.chroma }) with c the given colour',
          ),
        );
      } else {
        findings.push(
          createFinding(
            'INFO',
            'theme-palette-token',
            key,
            label +
              ' resolves to ' +
              token.hex +
              ' (the given colour is ' +
              palette.hex +
              ')',
          ),
        );
      }
    }
  }
  return findings;
}

// Loads the project's theme and resolves its warnings.
export async function checkTheme(projectDir: string): Promise<Finding[]> {
  const root = resolve(projectDir);
  const loaded = await loadTheme(root);
  const source = await readFile(join(root, 'theme.config.ts'), 'utf8');
  return analyzeTheme({ ...loaded, source });
}

// The command: prints the findings of a project's theme through io and resolves the exit code.
export async function runThemeCheck(
  argv: readonly string[],
  io: ThemeCheckIo,
): Promise<ExitCode> {
  const [projectDir, ...extra] = argv;
  if (!projectDir || extra.length > 0) {
    io.stderr(USAGE);
    return EXIT_USAGE;
  }
  let findings: Finding[];
  try {
    findings = await checkTheme(projectDir);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    io.stderr('theme-check error: ' + reason);
    return EXIT_INFRASTRUCTURE;
  }
  io.stdout('theme-check ' + resolve(projectDir));
  for (const finding of findings) io.stdout(formatFinding(finding));
  const warnings = findings.filter((finding) => finding.level === 'WARN');
  io.stdout(
    'theme: ' +
      warnings.length +
      ' warning' +
      (warnings.length === 1 ? '' : 's'),
  );
  return EXIT_OK;
}
