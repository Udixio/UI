#!/usr/bin/env node
// Reports what a project's theme does to the colours it was given: node scripts/theme-check.mjs <projectDir>
// The theme is loaded as lint's theme-color-keys does (the @udixio/theme the project has installed, its own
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
import { fileURLToPath } from 'node:url';
import { loadTheme } from '../tools/eslint-plugin-udixio/theme-color-keys.mjs';

export const INFRASTRUCTURE_EXIT = 3;
// A role is read as an error when its hue is at most this many degrees from the error role's...
export const ERROR_HUE_RANGE = 25;
// ...and its chroma differs from the error role's by at most this share of it.
export const ERROR_CHROMA_SHARE = 0.4;
// A token is at the tone of a given colour when it is at most this far from it.
export const INTENT_TONE_TOLERANCE = 0.5;
export const ERROR_ROLE = 'error';
// The palettes the theme always has: the others of the config are custom.
const STANDARD_PALETTES = new Set([
  'primary',
  'secondary',
  'tertiary',
  'neutral',
  'neutralVariant',
  'error',
]);
const EXACT = /exact/i;
export const USAGE = 'usage: node scripts/theme-check.mjs <projectDir>';

const hueDistance = (a, b) => {
  const gap = Math.abs(a - b) % 360;
  return Math.min(gap, 360 - gap);
};
const round = (value) => Math.round(value);

// A role as the theme resolves it in light or in dark: { hex, hue, chroma, tone }. The dark scheme is read through
// context.darkMode, as the generator does: context.temp is not re-entrant (a nested temp in the variant, which reads
// a colour in light, ends the outer one), so a role read inside it can come out in the wrong scheme.
function readRole(theme, key, isDark) {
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
function readPalette(theme, value) {
  if (typeof value === 'function') {
    let hue;
    let chroma;
    try {
      ({ hue, chroma } = value(theme.context));
    } catch {
      // A callback that needs more than the context: it is still exact.
    }
    return { exact: true, hue, chroma };
  }
  try {
    if (typeof value?.hex === 'string' && typeof value.tone === 'number')
      return {
        exact: false,
        hex: value.hex.toLowerCase(),
        hue: value.hue,
        chroma: value.chroma,
        tone: value.tone,
      };
  } catch {
    // A colour derived from a palette cannot be read outside the theme.
  }
  return null;
}

// The comment lines right above the line of a key of the config, and the ones above the block that opens it when it is
// the first key of it (the comment of `colors: {`), as one text; the end-of-line comment of the key is included.
function commentsOf(lines, key) {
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
function tokensOfPalette(theme, config, palette) {
  const tokens = [];
  for (const [key, value] of Object.entries(config.colors ?? {})) {
    const source = value?.source;
    if (source?.kind !== 'palette' || source.options?.palette !== palette)
      continue;
    const light = readRole(theme, key, false);
    const dark = readRole(theme, key, true);
    if (light.tone !== dark.tone) continue;
    tokens.push({ key, tone: light.tone, hex: light.hex });
  }
  return tokens;
}

// The findings of a loaded theme: [{ level, kind, role, detail }], level being WARN or INFO. source is the text of
// theme.config.ts.
export function analyzeTheme({ theme, config, source, themeModule }) {
  const findings = [];
  const roles = new Set(theme.colors.getAll().keys());
  const customPalettes = Object.keys(config.palettes ?? {}).filter(
    (key) => !STANDARD_PALETTES.has(key),
  );
  if (roles.has(ERROR_ROLE)) {
    for (const key of ['tertiary', ...customPalettes]) {
      if (!roles.has(key)) continue;
      const modes = [];
      for (const [name, isDark] of [
        ['light', false],
        ['dark', true],
      ]) {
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
        findings.push({
          level: 'WARN',
          kind: 'theme-error-like',
          role: key,
          detail:
            'reads as an error: ' +
            modes.join('; ') +
            '; its hue is within ' +
            ERROR_HUE_RANGE +
            ' degrees of the error role and its chroma within ' +
            ERROR_CHROMA_SHARE * 100 +
            '% of it',
        });
    }
  }
  const lines = source.split('\n');
  for (const [key, value] of Object.entries(config.palettes ?? {})) {
    const palette = readPalette(theme, value);
    if (!palette) continue;
    findings.push({
      level: 'INFO',
      kind: 'theme-palette',
      role: key,
      detail: palette.exact
        ? 'exact (given as hue/chroma)'
        : 'harmonised (given as a Color: hue kept, chroma from the source)',
    });
    for (const token of tokensOfPalette(theme, config, key)) {
      const label =
        token.key + ' (' + key + ' at tone ' + round(token.tone) + ')';
      if (palette.exact) {
        findings.push({
          level: 'INFO',
          kind: 'theme-palette-token',
          role: key,
          detail:
            label + ' resolves to ' + token.hex + ', exact in hue and chroma',
        });
        continue;
      }
      const isGiven = token.hex === palette.hex;
      const atGivenTone =
        Math.abs(token.tone - palette.tone) <= INTENT_TONE_TOLERANCE;
      const saysExact =
        EXACT.test(token.key) || EXACT.test(commentsOf(lines, token.key));
      if (isGiven) {
        findings.push({
          level: 'INFO',
          kind: 'theme-palette-token',
          role: key,
          detail: label + ' resolves to the given colour ' + palette.hex,
        });
      } else if (atGivenTone || saysExact) {
        findings.push({
          level: 'WARN',
          kind: 'theme-palette-token',
          role: key,
          detail:
            label +
            ' is meant to be the exact colour but resolves to ' +
            token.hex +
            ', not the given ' +
            palette.hex +
            ' (the palette is harmonised); fix: give the palette as () => ({ hue: c.hue, chroma: c.chroma }) with c the given colour',
        });
      } else {
        findings.push({
          level: 'INFO',
          kind: 'theme-palette-token',
          role: key,
          detail:
            label +
            ' resolves to ' +
            token.hex +
            ' (the given colour is ' +
            palette.hex +
            ')',
        });
      }
    }
  }
  return findings;
}

export const formatFinding = ({ level, kind, role, detail }) =>
  level + ' ' + kind + ' ' + role + ': ' + detail;

// Loads the project's theme and resolves its warnings.
export async function checkTheme(projectDir) {
  const root = resolve(projectDir);
  const loaded = await loadTheme(root);
  const source = await readFile(join(root, 'theme.config.ts'), 'utf8');
  return analyzeTheme({ ...loaded, source });
}

async function main(argv) {
  const [projectDir, ...extra] = argv;
  if (!projectDir || extra.length > 0) {
    console.error(USAGE);
    return 2;
  }
  let findings;
  try {
    findings = await checkTheme(projectDir);
  } catch (error) {
    console.error('theme-check error: ' + error.message);
    return INFRASTRUCTURE_EXIT;
  }
  console.log('theme-check ' + resolve(projectDir));
  for (const finding of findings) console.log(formatFinding(finding));
  const warnings = findings.filter((finding) => finding.level === 'WARN');
  console.log(
    'theme: ' +
      warnings.length +
      ' warning' +
      (warnings.length === 1 ? '' : 's'),
  );
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url))
  process.exitCode = await main(process.argv.slice(2));
