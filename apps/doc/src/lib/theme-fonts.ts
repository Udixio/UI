/** The fonts the site serves itself, for its own texts and for the themes composed in the builder. */
export const THEME_FONTS = [
  { id: 'roboto', family: 'Roboto', generic: 'sans-serif' },
  { id: 'montserrat', family: 'Montserrat', generic: 'sans-serif' },
  { id: 'inter', family: 'Inter', generic: 'sans-serif' },
  { id: 'figtree', family: 'Figtree', generic: 'sans-serif' },
  { id: 'manrope', family: 'Manrope', generic: 'sans-serif' },
  { id: 'space-grotesk', family: 'Space Grotesk', generic: 'sans-serif' },
  {
    id: 'bricolage-grotesque',
    family: 'Bricolage Grotesque',
    generic: 'sans-serif',
  },
  { id: 'lora', family: 'Lora', generic: 'serif' },
  { id: 'roboto-slab', family: 'Roboto Slab', generic: 'serif' },
  { id: 'jetbrains-mono', family: 'JetBrains Mono', generic: 'monospace' },
] as const;
export type FontId = (typeof THEME_FONTS)[number]['id'];

/** The weights of the type scale. */
export const FONT_WEIGHTS = [400, 500] as const;

/** The two families of a theme: `expressive` for the large texts, `neutral` for the others. */
export const FONT_ROLES = ['expressive', 'neutral'] as const;
export type FontRole = (typeof FONT_ROLES)[number];
export type ThemeFonts = Record<FontRole, FontId>;

/** The font the engine writes a text style with (`display-large`, `body-medium`…), or nothing when the name is not a style of the type scale. */
export const fontRoleOf = (textStyle: string): FontRole | undefined => {
  const [, scale] =
    /^(display|headline|title|body|label)-(?:large|medium|small)$/.exec(
      textStyle,
    ) ?? [];
  if (!scale) return undefined;
  return scale === 'display' || scale === 'headline' ? 'expressive' : 'neutral';
};

/** What the engine uses when a configuration names no font. */
export const ENGINE_FONTS: ThemeFonts = {
  expressive: 'roboto',
  neutral: 'roboto',
};

export const SITE_FONTS: ThemeFonts = {
  expressive: 'montserrat',
  neutral: 'roboto',
};

export const fontOf = (id: FontId) =>
  THEME_FONTS.find((font) => font.id === id) ?? THEME_FONTS[0];

/** The CSS variable that holds a font once `<Font>` has declared it. */
export const fontVariable = (id: FontId) => `--font-${id}` as const;

const overrideVariable = (role: FontRole) => `--theme-font-${role}`;

/** A family of the site's theme: its own font, unless a part of a page takes another one with `fontOverrides`. */
export const siteFontFamily = (role: FontRole) =>
  `var(${overrideVariable(role)}, var(${fontVariable(SITE_FONTS[role])}))`;

/** The style that puts a part of a page in other fonts. */
export const fontOverrides = (fonts: ThemeFonts) =>
  Object.fromEntries(
    FONT_ROLES.map((role) => [
      overrideVariable(role),
      `var(${fontVariable(fonts[role])})`,
    ]),
  );
