import {
  DEFAULT_BACKGROUND_LEVEL,
  PALETTE_KEYS,
  roundDraftNumber,
  type RoleEdit,
  type ThemeDraft,
} from './theme-draft.ts';
import { ENGINE_FONTS, FONT_ROLES, fontOf } from './theme-fonts.ts';
import { roleGroupsOf } from './theme-roles.ts';
import { SURFACE_LAYERS, surfaceLayerAt } from './theme-surface-layers.ts';

const indent = (lines: string[]) => lines.map((line) => `  ${line}`);

const paletteLines = (key: string, coordinates: string[]) => [
  `${key}: (_context, base) => ({`,
  ...indent(['...base!,', ...coordinates]),
  '}),',
];

const byMode = (light: string, dark: string) =>
  light === dark ? light : `api.context.isDark ? ${dark} : ${light}`;

/** A call as it opens, what it is given, and how it closes. */
type Call = [open: string, argument: string, close: string];

/** The tone of a surface at a background level. */
const surfaceCall = (
  { light, dark }: { light: number; dark: number },
  level: number,
): Call => {
  const at = (layer: number) =>
    String(roundDraftNumber(surfaceLayerAt(layer, level)));
  const tone = `surfaceContainerTone(${byMode(at(light), at(dark))}, api)`;
  return ['.withTone(', tone, ')'];
};

/** The tone given to a role, put on after the engine's rules: it is the tone the role has in the end. */
const roleCall = ({ light, dark }: RoleEdit): Call => {
  const tone = (value?: number) =>
    value === undefined ? 'resolved.tone' : String(roundDraftNumber(value));
  return [
    '.afterResolution((resolved) => ',
    `resolved.withTone(${byMode(tone(light), tone(dark))})`,
    ')',
  ];
};

const LINE_LENGTH = 80;
/** Where the entries of `colors` start on their line. */
const COLOR_MARGIN = 4;

/** The entry of a colour, laid out as Prettier does: on one line when it fits, and one call per line when there are several. */
const colorEntry = (name: string, calls: Call[]) => {
  const signature = `${name}: (color) =>`;
  const line = `${signature} color${calls.flat().join('')},`;
  if (calls.length === 1 && COLOR_MARGIN + line.length <= LINE_LENGTH)
    return [line];

  const isChain = calls.length > 1;
  const margin = COLOR_MARGIN + (isChain ? 4 : 2);
  const lines = calls.flatMap(([open, argument, close], index) => {
    const start = isChain ? open : `color${open}`;
    const end = index === calls.length - 1 ? `${close},` : close;
    const call = `${start}${argument}${end}`;
    return margin + call.length <= LINE_LENGTH
      ? [call]
      : [start.trimEnd(), `  ${argument},`, end];
  });
  return [signature, ...indent(isChain ? ['color', ...indent(lines)] : lines)];
};

const colorLines = (draft: ThemeDraft) =>
  roleGroupsOf(draft.ownPalettes)
    .flatMap(({ roles }) => roles)
    .flatMap((name) => {
      const layers = Object.entries(SURFACE_LAYERS).find(
        ([surface]) => surface === name,
      )?.[1];
      const edit = draft.roles[name];
      const calls = [
        ...(layers && draft.backgroundLevel !== DEFAULT_BACKGROUND_LEVEL
          ? [surfaceCall(layers, draft.backgroundLevel)]
          : []),
        ...(edit && Object.keys(edit).length ? [roleCall(edit)] : []),
      ];
      return calls.length ? colorEntry(name, calls) : [];
    });

const fontLines = ({ fonts }: ThemeDraft) =>
  FONT_ROLES.flatMap((role) => {
    if (fonts[role] === ENGINE_FONTS[role]) return [];
    const { family, generic } = fontOf(fonts[role]);
    return [`${role}: ['${family}', '${generic}'],`];
  });

/** The `theme.config.ts` of a draft, ready to put at the root of a project. It holds only what the visitor changed. */
export const themeConfigSource = (draft: ThemeDraft): string => {
  const options = [`sourceColor: '${draft.sourceColor}',`];
  const engineImports: string[] = [];

  const contrast = roundDraftNumber(draft.contrast);
  if (contrast !== 0) options.push(`contrastLevel: ${contrast},`);

  const palettes = PALETTE_KEYS.flatMap((key) => {
    const edit = draft.palettes[key];
    const coordinates = (['hue', 'chroma'] as const).flatMap((name) => {
      const value = edit?.[name];
      return value === undefined ? [] : `${name}: ${roundDraftNumber(value)},`;
    });
    if (coordinates.length) return paletteLines(key, coordinates);

    const tint = roundDraftNumber(draft.backgroundTint);
    return key === 'neutral' && tint !== 0
      ? paletteLines(key, [
          `chroma: base!.chroma * ${roundDraftNumber(1 + tint)},`,
        ])
      : [];
  });
  for (const { name, hue, chroma } of draft.ownPalettes) {
    palettes.push(
      `${name}: () => ({ hue: ${roundDraftNumber(hue)}, chroma: ${roundDraftNumber(chroma)} }),`,
    );
  }
  if (palettes.length) options.push('palettes: {', ...indent(palettes), '},');

  if (draft.backgroundLevel !== DEFAULT_BACKGROUND_LEVEL)
    engineImports.push('surfaceContainerTone');
  const colors = colorLines(draft);
  if (colors.length) {
    const usesApi = colors.some((line) => /\bapi\b/.test(line));
    options.push(
      `colors: (${usesApi ? 'api' : ''}) => ({`,
      ...indent(colors),
      '}),',
    );
  }

  const fonts = fontLines(draft);
  if (fonts.length) options.push('fontFamily: {', ...indent(fonts), '},');

  return [
    "import { defineConfig } from '@udixio/tailwind';",
    ...(engineImports.length
      ? [`import { ${engineImports.join(', ')} } from '@udixio/theme';`]
      : []),
    '',
    'export default defineConfig({',
    ...indent(options),
    '});',
    '',
  ].join('\n');
};
