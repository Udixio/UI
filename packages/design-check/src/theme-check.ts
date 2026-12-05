// Reports what a project's theme does to the colours it was given: udixio-design theme <projectDir>
// The theme is read in a child process from the project (theme-snapshot.ts): the @udixio/theme the project has installed,
// and its own theme.config.ts. Printed as "<WARN|INFO> <kind> <palette>: <detail>":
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
import { readFile, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import {
  EXIT_INFRASTRUCTURE,
  EXIT_OK,
  EXIT_USAGE,
  type ExitCode,
} from './exit-codes';
import { createFinding, type Finding } from './finding';
import { printFindings } from './finding-docs';
import {
  loadThemeSnapshot,
  type ThemeColour,
  type ThemeSnapshot,
} from './theme-snapshot';
import { applyAccepted } from './accept';
import { readAccept } from './design-config';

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

// A token of `colors` that takes a palette at a fixed tone.
interface PaletteToken {
  readonly key: string;
  readonly tone: number;
  readonly hex: string;
}

// What analyzeTheme reads: the snapshot of the theme and the text of theme.config.ts.
export interface ThemeAnalysisInput {
  readonly snapshot: ThemeSnapshot;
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

// The findings of a theme, each one a WARN or an INFO. source is the text of theme.config.ts.
export function analyzeTheme({
  snapshot,
  source,
}: ThemeAnalysisInput): Finding[] {
  const findings: Finding[] = [];
  const roles = new Map(
    snapshot.roles.map((role) => [role.name, role] as const),
  );
  // The colour a role takes in light or in dark, or undefined when the theme has no such role.
  const colourOf = (name: string, isDark: boolean): ThemeColour | undefined => {
    const role = roles.get(name);
    return role === undefined ? undefined : isDark ? role.dark : role.light;
  };
  const customPalettes = snapshot.palettes
    .map((palette) => palette.name)
    .filter((key) => !STANDARD_PALETTES.has(key));
  if (roles.has(ERROR_ROLE)) {
    for (const key of [TERTIARY_ROLE, ...customPalettes]) {
      if (!roles.has(key)) continue;
      const modes: string[] = [];
      for (const [name, isDark] of [
        ['light', false],
        ['dark', true],
      ] as const) {
        const role = colourOf(key, isDark);
        const error = colourOf(ERROR_ROLE, isDark);
        if (role === undefined || error === undefined) continue;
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
  for (const { name: key, reading } of snapshot.palettes) {
    if (reading === null) continue;
    findings.push(
      createFinding(
        'INFO',
        'theme-palette',
        key,
        reading.exact
          ? 'exact (given as hue/chroma)'
          : 'harmonised (given as a Color: hue kept, chroma from the source)',
      ),
    );
    for (const token of tokensOfPalette(snapshot, key)) {
      const label =
        token.key + ' (' + key + ' at tone ' + round(token.tone) + ')';
      if (reading.exact) {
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
      const isGiven = token.hex === reading.hex;
      const atGivenTone =
        Math.abs(token.tone - reading.tone) <= INTENT_TONE_TOLERANCE;
      const saysExact =
        EXACT.test(token.key) || EXACT.test(commentsOf(lines, token.key));
      if (isGiven) {
        findings.push(
          createFinding(
            'INFO',
            'theme-palette-token',
            key,
            label + ' resolves to the given colour ' + reading.hex,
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
              reading.hex +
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
              reading.hex +
              ')',
          ),
        );
      }
    }
  }
  return findings;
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

// The tokens of `colors` that take a palette at a fixed tone (the same in light and in dark): [{ key, tone, hex }].
function tokensOfPalette(
  snapshot: ThemeSnapshot,
  palette: string,
): PaletteToken[] {
  const roles = new Map(
    snapshot.roles.map((role) => [role.name, role] as const),
  );
  const tokens: PaletteToken[] = [];
  for (const token of snapshot.tokens) {
    if (token.palette !== palette) continue;
    const role = roles.get(token.name);
    if (role === undefined || role.light.tone !== role.dark.tone) continue;
    tokens.push({
      key: token.name,
      tone: role.light.tone,
      hex: role.light.hex,
    });
  }
  return tokens;
}

// Reads the project's theme and resolves its warnings. A project without @udixio/theme has no theme to check: that is a
// note, not a failure.
export async function checkTheme(projectDir: string): Promise<Finding[]> {
  const root = resolve(projectDir);
  const loaded = await loadThemeSnapshot(root);
  if (loaded.status === 'unavailable')
    return [
      createFinding(
        'INFO',
        'theme-unavailable',
        '@udixio/theme',
        'not installed in the project, so there is no theme to check',
      ),
    ];
  const source = await readFile(join(root, 'theme.config.ts'), 'utf8');
  return analyzeTheme({ snapshot: loaded.snapshot, source });
}

async function isFolder(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isDirectory();
  } catch {
    return false;
  }
}

// The command: prints the findings of a project's theme through io and resolves the exit code.
export async function runThemeCheck(
  projectDir: string,
  io: ThemeCheckIo,
): Promise<ExitCode> {
  const root = resolve(projectDir);
  if (!(await isFolder(root))) {
    io.stderr('no such project folder: ' + root);
    return EXIT_USAGE;
  }
  let findings: Finding[];
  try {
    findings = applyAccepted(await checkTheme(root), await readAccept(root));
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    io.stderr('theme-check error: ' + reason);
    return EXIT_INFRASTRUCTURE;
  }
  io.stdout('theme-check ' + root);
  await printFindings(io, findings, root);
  const warnings = findings.filter((finding) => finding.level === 'WARN');
  io.stdout(
    'theme: ' +
      warnings.length +
      ' warning' +
      (warnings.length === 1 ? '' : 's'),
  );
  return EXIT_OK;
}
