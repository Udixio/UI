import { API } from './API';

/** A color as plain coordinates, which can cross to a worker. */
export interface SerializedColor {
  hue: number;
  chroma: number;
  tone: number;
}

export interface ThemeContextSnapshot {
  isDark: boolean;
  contrastLevel: number;
  sourceColor: SerializedColor;
  variantName: string;
  palettes: Record<string, { hue: number; chroma: number }>;
  /** The configured colors, resolved in the current mode: their callbacks do not serialize. */
  colors: Record<string, SerializedColor>;
  /** The same colors in both modes, since a configuration may set them apart. */
  colorsByMode?: Record<'light' | 'dark', Record<string, SerializedColor>>;
}

const serializeConfiguredColors = (api: API, isDark: boolean) =>
  api.context.temp({ isDark }, () =>
    Object.fromEntries(
      api.colors.getConfiguredColorKeys().map((key) => {
        const { hue, chroma, tone } = api.colors.get(key);
        return [key, { hue, chroma, tone }];
      }),
    ),
  );

export function serializeThemeContext(api: API): ThemeContextSnapshot {
  const sc = api.context.sourceColor;
  const colorsByMode = {
    light: serializeConfiguredColors(api, false),
    dark: serializeConfiguredColors(api, true),
  };
  return {
    isDark: api.context.isDark,
    contrastLevel: api.context.contrastLevel,
    sourceColor: { hue: sc.hue, chroma: sc.chroma, tone: sc.tone },
    variantName: api.context.variant.name,
    palettes: api.palettes.getSerializableState(),
    colors: api.context.isDark ? colorsByMode.dark : colorsByMode.light,
    colorsByMode,
  };
}
