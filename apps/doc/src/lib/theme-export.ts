import {
  DEFAULT_BACKGROUND_LEVEL,
  PALETTE_KEYS,
  roundDraftNumber,
  type ThemeDraft,
  type VariantName,
} from './theme-draft.ts';
import { SURFACE_LAYERS, surfaceLayerAt } from './theme-surface-layers.ts';

/** The export of `Variants` each variant name stands for. */
export const VARIANT_EXPORTS: Record<
  VariantName,
  'Udixio' | 'TonalSpot' | 'Vibrant' | 'Expressive' | 'Neutral'
> = {
  udixio: 'Udixio',
  tonalSpot: 'TonalSpot',
  vibrant: 'Vibrant',
  expressive: 'Expressive',
  neutral: 'Neutral',
};

const indent = (lines: string[]) => lines.map((line) => `  ${line}`);

const paletteLines = (key: string, coordinates: string[]) => [
  `${key}: (_context, base) => ({`,
  ...indent(['...base!,', ...coordinates]),
  '}),',
];

const surfaceLine = (
  name: string,
  { light, dark }: { light: number; dark: number },
  level: number,
) => {
  const at = (layer: number) =>
    String(roundDraftNumber(surfaceLayerAt(layer, level)));
  const layer =
    light === dark
      ? at(light)
      : `api.context.isDark ? ${at(dark)} : ${at(light)}`;
  return [
    `${name}: (color) =>`,
    `  color.withTone(surfaceContainerTone(${layer}, api)),`,
  ];
};

/** The `theme.config.ts` of a draft, ready to put at the root of a project. It holds only what the visitor changed. */
export const themeConfigSource = (draft: ThemeDraft): string => {
  const options = [`sourceColor: '${draft.sourceColor}',`];
  const engineImports: string[] = [];

  if (draft.variant !== 'udixio') {
    engineImports.push('Variants');
    options.push(`variant: Variants.${VARIANT_EXPORTS[draft.variant]},`);
  }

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
  if (palettes.length) options.push('palettes: {', ...indent(palettes), '},');

  if (draft.backgroundLevel !== DEFAULT_BACKGROUND_LEVEL) {
    engineImports.push('surfaceContainerTone');
    options.push(
      'colors: (api) => ({',
      ...indent(
        Object.entries(SURFACE_LAYERS).flatMap(([name, layers]) =>
          surfaceLine(name, layers, draft.backgroundLevel),
        ),
      ),
      '}),',
    );
  }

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
