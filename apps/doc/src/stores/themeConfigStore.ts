import { atom, onMount } from 'nanostores';
import config from '../../theme.config';
import {
  API,
  Color,
  type ColorsConfig,
  type ConfigInterface,
  type PaletteCallback,
  type PaletteCoordinates,
  surfaceContainerTone,
} from '@udixio/theme';
import {
  DEFAULT_BACKGROUND_LEVEL,
  type OwnPalette,
  type ThemeDraft,
} from '@/lib/theme-draft.ts';
import { SITE_FONTS, type ThemeFonts } from '@/lib/theme-fonts.ts';
import { SURFACE_LAYERS, surfaceLayerAt } from '@/lib/theme-surface-layers.ts';
import { darkModeStore } from './siteModeStore.ts';
import { themeEngineNeededStore } from './themeEngineStore.ts';

/** The configuration of the engine, and the fonts, which the engine writes at build time only: the site puts them on itself. */
export interface SiteThemeConfig extends ConfigInterface {
  fonts: ThemeFonts;
}

/** The site's own theme, as every page starts with it: in dark, as the class of the body in layouts/layout.astro. */
export const siteThemeConfig: SiteThemeConfig = {
  ...config,
  isDark: true,
  fonts: SITE_FONTS,
  sourceColor:
    typeof config.sourceColor === 'string'
      ? Color.fromHex(config.sourceColor)
      : config.sourceColor,
};

export const themeConfigStore = atom<SiteThemeConfig>(siteThemeConfig);

onMount(themeConfigStore, () => themeEngineNeededStore.set(true));

// The theme is computed for the mode of the site, which may have changed before this module was loaded.
darkModeStore.subscribe((isDark) => {
  const current = themeConfigStore.get();
  if (current.isDark !== isDark) themeConfigStore.set({ ...current, isDark });
});

export const themeServiceStore = atom<API | null>(null);

/**
 * A configuration's source color, always as a `Color`.
 *
 * The builder works in continuous HCT coordinates: a hex is an 8-bit-per-channel
 * grid, and every round trip through that grid shifts the chroma and hue by a
 * few tenths. The hex is only a view (input field, export); the source of
 * truth stays the `Color`.
 */
export const resolveSourceColor = (
  sourceColor: ConfigInterface['sourceColor'],
): Color => {
  if (sourceColor instanceof Color) return sourceColor;
  if (typeof sourceColor === 'string') return Color.fromHex(sourceColor);
  const api = themeServiceStore.get();
  if (api) return api.context.sourceColor;
  throw new Error('A dynamic source colour needs a loaded theme to resolve');
};

const secondaryHuePaletteOverrides = new WeakSet<PaletteCallback>();

export const markSecondaryHuePaletteOverride = (callback: PaletteCallback) => {
  secondaryHuePaletteOverrides.add(callback);
  return callback;
};

export const isSecondaryHuePaletteOverride = (
  value: unknown,
): value is PaletteCallback =>
  typeof value === 'function' &&
  secondaryHuePaletteOverrides.has(value as PaletteCallback);

const backgroundChromaPaletteOverrides = new WeakMap<PaletteCallback, number>();

/**
 * Builds the neutral palette override driven by the "Background tint" slider:
 * the chroma inherited from the variant, multiplied by `1 + level` (0 → ×1,
 * -1 → pure gray, +1 → ×2). The level stays readable on the callback for the
 * export and to tell this override apart from a manual edit.
 */
export const createBackgroundChromaPaletteOverride = (
  level: number,
): PaletteCallback => {
  const callback: PaletteCallback = (_context, base) => {
    if (!base)
      throw new Error('Background chroma requires the neutral palette');
    return { ...base, chroma: base.chroma * (1 + level) };
  };
  backgroundChromaPaletteOverrides.set(callback, level);
  return callback;
};

export const getBackgroundChromaPaletteOverride = (
  value: unknown,
): number | null =>
  typeof value === 'function'
    ? (backgroundChromaPaletteOverrides.get(value as PaletteCallback) ?? null)
    : null;

export const isBackgroundChromaPaletteOverride = (value: unknown): boolean =>
  getBackgroundChromaPaletteOverride(value) !== null;

const partialPaletteOverrides = new WeakMap<
  PaletteCallback,
  Partial<PaletteCoordinates>
>();

/**
 * Builds a palette override that pins only the coordinates the picker
 * actually edited and inherits the others from the variant's recipe, so a
 * palette whose hue was changed keeps following the source color's chroma.
 * The edited coordinates stay readable on the callback for the export.
 */
export const createPartialPaletteOverride = (
  edited: Partial<PaletteCoordinates>,
): PaletteCallback => {
  const callback: PaletteCallback = (_context, base) => {
    if (!base)
      throw new Error('A partial override needs the inherited palette');
    return { ...base, ...edited };
  };
  partialPaletteOverrides.set(callback, edited);
  return callback;
};

export const getPartialPaletteOverride = (
  value: unknown,
): Partial<PaletteCoordinates> | null =>
  typeof value === 'function'
    ? (partialPaletteOverrides.get(value as PaletteCallback) ?? null)
    : null;

const ownPalettes = new WeakMap<PaletteCallback, OwnPalette>();

/** Builds a palette the visitor adds: its hue and its chroma, as they were picked. */
export const createOwnPalette = (palette: OwnPalette): PaletteCallback => {
  const { hue, chroma } = palette;
  const callback: PaletteCallback = () => ({ hue, chroma });
  ownPalettes.set(callback, palette);
  return callback;
};

export const getOwnPalette = (value: unknown): OwnPalette | null =>
  typeof value === 'function'
    ? (ownPalettes.get(value as PaletteCallback) ?? null)
    : null;

/** The overrides set by the builder's sliders, as opposed to a manual edit. */
export const isDerivedPaletteOverride = (value: unknown): boolean =>
  isSecondaryHuePaletteOverride(value) ||
  isBackgroundChromaPaletteOverride(value);

type ThemeColorsEdit = Pick<ThemeDraft, 'backgroundLevel' | 'roles'>;

const themeColorsEdits = new WeakMap<ColorsConfig, ThemeColorsEdit>();

/**
 * Builds the `colors` configuration of the builder: the background level (lib/theme-surface-layers.ts), whose tones are still computed
 * by `surfaceContainerTone`, so they follow the mode and the contrast, then the tones given to single roles, which are final: the
 * roles that depend on them, such as the text on a colour, follow. Undefined when nothing is changed.
 */
export const createThemeColors = (
  edit: ThemeColorsEdit,
): ColorsConfig | undefined => {
  const { backgroundLevel, roles } = edit;
  const surfaces =
    backgroundLevel === DEFAULT_BACKGROUND_LEVEL
      ? []
      : Object.entries(SURFACE_LAYERS);
  const names = new Set([
    ...surfaces.map(([name]) => name),
    ...Object.keys(roles),
  ]);
  if (names.size === 0) return undefined;

  const colors: ColorsConfig = (api) =>
    Object.fromEntries(
      [...names].map((name) => [
        name,
        (color: Color) => {
          const { isDark } = api.context;
          const layers = surfaces.find(([surface]) => surface === name)?.[1];
          const leveled = layers
            ? color.withTone(
                surfaceContainerTone(
                  surfaceLayerAt(
                    isDark ? layers.dark : layers.light,
                    backgroundLevel,
                  ),
                  api,
                ),
              )
            : color;
          const tone = roles[name]?.[isDark ? 'dark' : 'light'];
          return tone === undefined
            ? leveled
            : leveled.afterResolution((resolved) => resolved.withTone(tone));
        },
      ]),
    );
  themeColorsEdits.set(colors, edit);
  return colors;
};

export const getThemeColorsEdit = (value: unknown): ThemeColorsEdit | null =>
  typeof value === 'function'
    ? (themeColorsEdits.get(value as ColorsConfig) ?? null)
    : null;

/**
 * The API is updated in place by ThemeProvider. This revision lets views that
 * read its dynamic colors refresh without replacing the shared instance.
 */
export const themeServiceVersionStore = atom(0);
