import { Color, type ConfigInterface, loader, Variants } from '@udixio/theme';

/** The colors of a theme, as the custom properties that the Tailwind color classes read. */
export type ThemeVariables = Record<`--color-${string}`, string>;

/** The palettes that a theme can be given in place of the ones it derives from its source color. */
export const OWN_PALETTES = ['secondary', 'tertiary', 'neutral'] as const;
export type OwnPalette = (typeof OWN_PALETTES)[number];

/** What the page lets its reader set in the theme engine. */
export type EngineSettings = {
  /** Hue of the source color, in degrees. */
  hue: number;
  /** Hue of each palette that no longer follows the source color. */
  own: Partial<Record<OwnPalette, number>>;
  contrast: number;
  /** Without a value, the mode of the site. */
  dark?: boolean;
};

/** The source color keeps its chroma and its tone: the reader only turns its hue. */
const SOURCE = { chroma: 60, tone: 42 };
const PALETTES = ['primary', ...OWN_PALETTES] as const;
export type PaletteName = (typeof PALETTES)[number];
export const TONES = [98, 90, 80, 70, 60, 50, 40, 30, 20, 10, 2];

export type EngineTheme = {
  dark: boolean;
  source: string;
  variables: ThemeVariables;
  palettes: Record<PaletteName, { hue: number; tones: string[] }>;
  /** The tone that the engine gave to each role, by its name in the configuration. */
  tones: Record<string, number>;
};

/** The name of a role in the class names. */
export const kebab = (role: string) =>
  role.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

export const sourceOf = (hue: number) =>
  Color.from({ hue, ...SOURCE }).hex.toUpperCase();

/** Runs the theme engine, with its real configuration, on what the reader has set. */
export async function runEngine(
  { hue, own, contrast, dark = false }: EngineSettings,
  source = sourceOf(hue),
): Promise<EngineTheme> {
  const palettes: ConfigInterface['palettes'] = Object.fromEntries(
    Object.entries(own).map(([name, ownHue]) => [
      name,
      (_context, base) => ({ chroma: base?.chroma ?? 0, hue: ownHue }),
    ]),
  );
  const api = await loader(
    {
      variant: Variants.Udixio,
      sourceColor: source,
      contrastLevel: contrast,
      isDark: dark,
      palettes,
    },
    false,
  );
  return {
    dark,
    source,
    variables: Object.fromEntries(
      [...api.colors.getAll()].map(([role, color]) => [
        `--color-${kebab(role)}`,
        color.hex,
      ]),
    ) as ThemeVariables,
    tones: Object.fromEntries(
      [...api.colors.getAll()].map(([role, color]) => [role, color.tone]),
    ),
    palettes: Object.fromEntries(
      PALETTES.map((name) => {
        const { hue: paletteHue, chroma } = api.palettes.get(name);
        return [
          name,
          {
            hue: paletteHue,
            tones: TONES.map(
              (tone) => Color.from({ hue: paletteHue, chroma, tone }).hex,
            ),
          },
        ];
      }),
    ) as EngineTheme['palettes'],
  };
}

/** The hues around the wheel, all as light and as colorful as each other. */
export const HUES = Array.from(
  { length: 37 },
  (_, index) =>
    Color.from({ hue: (index * 10) % 360, chroma: 44, tone: 74 }).hex,
);
