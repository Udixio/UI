/**
 * The theme a visitor composes in the builder, as plain data. One shape is behind what the page shows, the link to share, the copy
 * kept in the browser and the exported file (theme-export.ts), so the four always say the same thing.
 */

import {
  ENGINE_FONTS,
  FONT_ROLES,
  THEME_FONTS,
  type ThemeFonts,
} from './theme-fonts.ts';
import { isPaletteName, roleGroupsOf } from './theme-roles.ts';

export const PALETTE_KEYS = [
  'primary',
  'secondary',
  'tertiary',
  'error',
  'neutral',
] as const;
export type PaletteKey = (typeof PALETTE_KEYS)[number];

/** The coordinates of a palette the visitor set by hand; the others keep following the source colour. */
export interface PaletteEdit {
  hue?: number;
  chroma?: number;
}

/** A palette the visitor adds: the engine gives it the same roles as the others. */
export interface OwnPalette {
  name: string;
  hue: number;
  chroma: number;
}

/** The tone a visitor gives a role, from 0 (black) to 100 (white). A mode left out keeps the engine's. */
export interface RoleEdit {
  light?: number;
  dark?: number;
}

export interface ThemeDraft {
  /** `#rrggbb`, in lower case. */
  sourceColor: string;
  /** From -1 to 1. */
  contrast: number;
  /** From 0 to 5: how far the surfaces sit from white, or from black in dark mode. */
  backgroundLevel: number;
  /** From -1 (pure greys) to 1 (twice the engine's tint). Ignored when the neutral palette is set by hand. */
  backgroundTint: number;
  palettes: Partial<Record<PaletteKey, PaletteEdit>>;
  ownPalettes: OwnPalette[];
  roles: Record<string, RoleEdit>;
  fonts: ThemeFonts;
}

export const DEFAULT_BACKGROUND_LEVEL = 1;

const HUE_MAX = 360;
/** Above the chroma any sRGB colour reaches: a value beyond it is a mistake, not a colour. */
const CHROMA_MAX = 150;
const TONE_MAX = 100;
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
  contrast: LEVELS.contrast.initial,
  backgroundLevel: LEVELS.level.initial,
  backgroundTint: LEVELS.tint.initial,
  palettes: {},
  ownPalettes: [],
  roles: {},
  fonts: ENGINE_FONTS,
  ...values,
});

type Coordinates = Record<string, number | undefined>;

/** Numbers under one-letter names, as the text of a link holds them: `{ h: 120, c: 30 }` is `h120c30`. */
const encodeNumbers = (values: Coordinates) =>
  Object.entries(values)
    .map(([name, value]) =>
      value === undefined ? '' : `${name}${roundDraftNumber(value)}`,
    )
    .join('');

/** Reads what `encodeNumbers` writes. Null when a part is not a number under one of the names, or is above its maximum. */
const decodeNumbers = <Name extends string>(
  text: string,
  maximums: Record<Name, number>,
): Partial<Record<Name, number>> | null => {
  const names = Object.keys(maximums).join('');
  if (!new RegExp(`^(?:[${names}]\\d+(?:\\.\\d+)?)+$`).test(text)) return null;
  const parts = [...text.matchAll(/([a-z])([\d.]+)/g)].map(
    ([, name, value]) => [name as Name, Number(value)] as const,
  );
  return parts.every(([name, value]) => value <= maximums[name])
    ? (Object.fromEntries(parts) as Partial<Record<Name, number>>)
    : null;
};

const PALETTE_MAXIMUMS = { h: HUE_MAX, c: CHROMA_MAX };
const ROLE_MAXIMUMS = { l: TONE_MAX, d: TONE_MAX };

/** `neutral` alone would be the palette. */
const FONT_PARAMS = {
  expressive: 'font-expressive',
  neutral: 'font-neutral',
} as const satisfies Record<(typeof FONT_ROLES)[number], string>;

/** A list of named values: `brand:h36c80,info:h250c60`. */
const encodeList = (entries: [name: string, value: string][]) =>
  entries
    .filter(([, value]) => value)
    .map(([name, value]) => `${name}:${value}`)
    .join(',');

const decodeList = (text: string | null) =>
  (text ?? '').split(',').flatMap((entry) => {
    const [name, value, ...rest] = entry.split(':');
    return name && value && !rest.length ? [[name, value] as const] : [];
  });

/**
 * A draft as a query string: `source=0066ff&secondary=h120&roles=primary:l40d80`. Only what differs from a new theme is written, in
 * a fixed order: two drafts are the same theme when their strings are equal.
 */
export const encodeThemeDraft = (draft: ThemeDraft): string => {
  const params = new URLSearchParams({ source: draft.sourceColor.slice(1) });
  const set = (name: string, value: string) => {
    if (value) params.set(name, value);
  };
  const levels = {
    contrast: draft.contrast,
    level: draft.backgroundLevel,
    tint: draft.palettes.neutral ? 0 : draft.backgroundTint,
  };
  for (const [name, value] of Object.entries(levels)) {
    const rounded = roundDraftNumber(value);
    if (rounded !== LEVELS[name as keyof typeof LEVELS].initial)
      set(name, String(rounded));
  }
  for (const key of PALETTE_KEYS) {
    const { hue, chroma } = draft.palettes[key] ?? {};
    set(key, encodeNumbers({ h: hue, c: chroma }));
  }
  set(
    'own',
    encodeList(
      draft.ownPalettes.map(({ name, hue, chroma }) => [
        name,
        encodeNumbers({ h: hue, c: chroma }),
      ]),
    ),
  );
  // In the order of the groups, whichever role was set first.
  set(
    'roles',
    encodeList(
      roleGroupsOf(draft.ownPalettes)
        .flatMap(({ roles }) => roles)
        .map((role) => {
          const { light, dark } = draft.roles[role] ?? {};
          return [role, encodeNumbers({ l: light, d: dark })];
        }),
    ),
  );
  for (const role of FONT_ROLES) {
    if (draft.fonts[role] !== ENGINE_FONTS[role])
      set(FONT_PARAMS[role], draft.fonts[role]);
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

  const palettes: ThemeDraft['palettes'] = {};
  for (const key of PALETTE_KEYS) {
    const edit = decodeNumbers(params.get(key) ?? '', PALETTE_MAXIMUMS);
    if (edit) {
      palettes[key] = {
        ...(edit.h === undefined ? {} : { hue: edit.h }),
        ...(edit.c === undefined ? {} : { chroma: edit.c }),
      };
    }
  }

  const ownPalettes: OwnPalette[] = [];
  for (const [name, value] of decodeList(params.get('own'))) {
    const { h: hue, c: chroma } = decodeNumbers(value, PALETTE_MAXIMUMS) ?? {};
    const isTaken = ownPalettes.some((palette) => palette.name === name);
    if (hue === undefined || chroma === undefined || isTaken) continue;
    if (isPaletteName(name)) ownPalettes.push({ name, hue, chroma });
  }

  const roleNames = roleGroupsOf(ownPalettes).flatMap(({ roles }) => roles);
  const roles: ThemeDraft['roles'] = {};
  for (const [name, value] of decodeList(params.get('roles'))) {
    const edit = decodeNumbers(value, ROLE_MAXIMUMS);
    if (!edit || !roleNames.includes(name)) continue;
    roles[name] = {
      ...(edit.l === undefined ? {} : { light: edit.l }),
      ...(edit.d === undefined ? {} : { dark: edit.d }),
    };
  }

  const font = (role: (typeof FONT_ROLES)[number]) =>
    THEME_FONTS.find(({ id }) => id === params.get(FONT_PARAMS[role]))?.id ??
    ENGINE_FONTS[role];

  return createThemeDraft({
    sourceColor,
    contrast: level('contrast'),
    backgroundLevel: Math.round(level('level')),
    backgroundTint: level('tint'),
    palettes,
    ownPalettes,
    roles,
    fonts: { expressive: font('expressive'), neutral: font('neutral') },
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
