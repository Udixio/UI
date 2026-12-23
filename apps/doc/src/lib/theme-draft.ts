/**
 * The theme a visitor composes in the builder, as plain data. One shape is behind what the page shows, the link to share, the copy
 * kept in the browser and the exported file (theme-export.ts), so the four always say the same thing.
 */

/** The names of the engine's built-in variants (`variant.name`). */
export const VARIANT_NAMES = [
  'udixio',
  'tonalSpot',
  'vibrant',
  'expressive',
  'neutral',
] as const;
export type VariantName = (typeof VARIANT_NAMES)[number];

export const PALETTE_KEYS = [
  'primary',
  'secondary',
  'tertiary',
  'error',
  'neutral',
] as const;
export type PaletteKey = (typeof PALETTE_KEYS)[number];

/** The coordinates of a palette the visitor set by hand; the others keep following the variant. */
export interface PaletteEdit {
  hue?: number;
  chroma?: number;
}

export interface ThemeDraft {
  /** `#rrggbb`, in lower case. */
  sourceColor: string;
  variant: VariantName;
  /** From -1 to 1. */
  contrast: number;
  /** From 0 to 5: how far the surfaces sit from white, or from black in dark mode. */
  backgroundLevel: number;
  /** From -1 (pure greys) to 1 (twice the variant's tint). Ignored when the neutral palette is set by hand. */
  backgroundTint: number;
  palettes: Partial<Record<PaletteKey, PaletteEdit>>;
}

export const DEFAULT_BACKGROUND_LEVEL = 1;

const HUE_MAX = 360;
/** Above the chroma any sRGB colour reaches: a value beyond it is a mistake, not a colour. */
const CHROMA_MAX = 150;
const DECIMALS = 2;

const LEVELS = {
  contrast: { min: -1, max: 1, initial: 0 },
  level: { min: 0, max: 5, initial: DEFAULT_BACKGROUND_LEVEL },
  tint: { min: -1, max: 1, initial: 0 },
} as const;

/** Rounds to the precision a draft is written with. `+ 0` turns -0 into 0. */
export const roundDraftNumber = (value: number) =>
  Math.round(value * 10 ** DECIMALS) / 10 ** DECIMALS + 0;

/** Reads `#rrggbb` and the short `#rgb`, with or without `#`. Returns `#rrggbb` in lower case, or null. */
export const parseHex = (value: string): string | null => {
  const digits = value.trim().replace(/^#/, '').toLowerCase();
  if (/^[0-9a-f]{6}$/.test(digits)) return `#${digits}`;
  if (/^[0-9a-f]{3}$/.test(digits))
    return `#${[...digits].map((digit) => digit + digit).join('')}`;
  return null;
};

export const createThemeDraft = (
  values: Pick<ThemeDraft, 'sourceColor'> & Partial<ThemeDraft>,
): ThemeDraft => ({
  variant: 'udixio',
  contrast: LEVELS.contrast.initial,
  backgroundLevel: LEVELS.level.initial,
  backgroundTint: LEVELS.tint.initial,
  palettes: {},
  ...values,
});

const PALETTE_VALUE = /^(?:h(\d+(?:\.\d+)?))?(?:c(\d+(?:\.\d+)?))?$/;

const encodePalette = ({ hue, chroma }: PaletteEdit) =>
  [
    hue === undefined ? '' : `h${roundDraftNumber(hue)}`,
    chroma === undefined ? '' : `c${roundDraftNumber(chroma)}`,
  ].join('');

const decodePalette = (value: string): PaletteEdit | null => {
  const match = PALETTE_VALUE.exec(value);
  if (!match || !value) return null;
  const hue = match[1] === undefined ? undefined : Number(match[1]);
  const chroma = match[2] === undefined ? undefined : Number(match[2]);
  if ((hue ?? 0) > HUE_MAX || (chroma ?? 0) > CHROMA_MAX) return null;
  return {
    ...(hue === undefined ? {} : { hue }),
    ...(chroma === undefined ? {} : { chroma }),
  };
};

/**
 * A draft as a query string: `source=0066ff&variant=vibrant&secondary=h120`. Only what differs from a new theme is written, in a
 * fixed order: two drafts are the same theme when their strings are equal.
 */
export const encodeThemeDraft = (draft: ThemeDraft): string => {
  const params = new URLSearchParams({ source: draft.sourceColor.slice(1) });
  if (draft.variant !== 'udixio') params.set('variant', draft.variant);
  const levels = {
    contrast: draft.contrast,
    level: draft.backgroundLevel,
    tint: draft.palettes.neutral ? 0 : draft.backgroundTint,
  };
  for (const [name, value] of Object.entries(levels)) {
    const rounded = roundDraftNumber(value);
    if (rounded !== LEVELS[name as keyof typeof LEVELS].initial)
      params.set(name, String(rounded));
  }
  for (const key of PALETTE_KEYS) {
    const value = encodePalette(draft.palettes[key] ?? {});
    if (value) params.set(key, value);
  }
  return params.toString();
};

/**
 * Reads what `encodeThemeDraft` writes. The text may come from a link: without a valid source colour there is no theme (null), and
 * any other value that is unknown or out of range is left at its default.
 */
export const decodeThemeDraft = (text: string): ThemeDraft | null => {
  const params = new URLSearchParams(text.replace(/^[#?]/, ''));
  const sourceColor = parseHex(params.get('source') ?? '');
  if (!sourceColor) return null;

  const level = (name: keyof typeof LEVELS) => {
    const { min, max, initial } = LEVELS[name];
    const text = params.get(name);
    const value = text?.trim() ? Number(text) : NaN;
    return value >= min && value <= max ? roundDraftNumber(value) : initial;
  };
  const variant = VARIANT_NAMES.find((name) => name === params.get('variant'));
  const palettes: ThemeDraft['palettes'] = {};
  for (const key of PALETTE_KEYS) {
    const palette = decodePalette(params.get(key) ?? '');
    if (palette) palettes[key] = palette;
  }

  return createThemeDraft({
    sourceColor,
    variant: variant ?? 'udixio',
    contrast: level('contrast'),
    backgroundLevel: Math.round(level('level')),
    backgroundTint: level('tint'),
    palettes,
  });
};

export const isSameThemeDraft = (left: ThemeDraft, right: ThemeDraft) =>
  encodeThemeDraft(left) === encodeThemeDraft(right);

/** The drafts before and after the current one. */
export interface ThemeHistory {
  past: ThemeDraft[];
  present: ThemeDraft;
  future: ThemeDraft[];
}

const HISTORY_LIMIT = 50;

export const createThemeHistory = (present: ThemeDraft): ThemeHistory => ({
  past: [],
  present,
  future: [],
});

/** Records a new draft; the same theme again changes nothing. */
export const pushThemeDraft = (
  history: ThemeHistory,
  draft: ThemeDraft,
): ThemeHistory =>
  isSameThemeDraft(history.present, draft)
    ? history
    : {
        past: [...history.past, history.present].slice(-HISTORY_LIMIT),
        present: draft,
        future: [],
      };

export const undoThemeDraft = (history: ThemeHistory): ThemeHistory => {
  const previous = history.past.at(-1);
  return previous
    ? {
        past: history.past.slice(0, -1),
        present: previous,
        future: [history.present, ...history.future],
      }
    : history;
};

export const redoThemeDraft = (history: ThemeHistory): ThemeHistory => {
  const [next, ...future] = history.future;
  return next
    ? { past: [...history.past, history.present], present: next, future }
    : history;
};
