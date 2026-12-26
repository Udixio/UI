import { useEffect, useState } from 'react';
import { type API, type ConfigInterface, loader } from '@udixio/theme';
import { encodeThemeDraft, type ThemeDraft } from '@/lib/theme-draft.ts';
import { accentRoles, roleGroupsOf } from '@/lib/theme-roles.ts';
import { configFromDraft } from '@/stores/themeDraftStore.ts';

export const MODES = ['light', 'dark'] as const;
export type Mode = (typeof MODES)[number];

export interface RoleReading {
  hex: string;
  tone: number;
}

/** What the engine makes of a draft. */
export interface ThemeReading {
  /** The lowest contrast between a text and its background, both modes together. */
  lowestContrast: number;
  roles: Record<string, Record<Mode, RoleReading>>;
  /** Each palette from black to white, as a CSS gradient. */
  ramps: Record<string, string>;
}

/** The engine is asked once the draft has rested this long: a drag changes it several times a second. */
const READ_DELAY = 120;
const RAMP_STEP = 10;
const RAMP_TONES = Array.from(
  { length: 100 / RAMP_STEP + 1 },
  (_, index) => index * RAMP_STEP,
);

/** The text and background pairs that components draw. */
const textPairsOf = ({ ownPalettes }: ThemeDraft) => [
  ...[
    'primary',
    'secondary',
    'tertiary',
    'error',
    ...ownPalettes.map(({ name }) => name),
  ].flatMap((palette) => {
    const [color, onColor, container, onContainer] = accentRoles(palette);
    return [
      [onColor, color],
      [onContainer, container],
    ];
  }),
  ['onSurface', 'surface'],
  ['onSurfaceVariant', 'surface'],
  ['primary', 'surface'],
];

/** The draft in the engine, as an application would get it, without touching the page's own theme. */
const loadDraft = (draft: ThemeDraft): Promise<API> => {
  const { plugins: _plugins, ...config }: ConfigInterface =
    configFromDraft(draft);
  return loader(config, false);
};

const read = (api: API, draft: ThemeDraft): ThemeReading => {
  const groups = roleGroupsOf(draft.ownPalettes);
  const names = groups.flatMap(({ roles }) => roles);
  const pairs = textPairsOf(draft);
  const readMode = (mode: Mode) =>
    api.context.temp({ isDark: mode === 'dark' }, () => ({
      roles: names.map((name) => {
        const { hex, tone } = api.colors.get(name);
        return { hex, tone };
      }),
      contrast: Math.min(
        ...pairs.map(([text, background]) =>
          api.colors.get(text).contrastWith(api.colors.get(background)),
        ),
      ),
    }));
  const light = readMode('light');
  const dark = readMode('dark');

  return {
    lowestContrast: Math.min(light.contrast, dark.contrast),
    roles: Object.fromEntries(
      names.map((name, index) => [
        name,
        { light: light.roles[index], dark: dark.roles[index] },
      ]),
    ),
    ramps: Object.fromEntries(
      groups.map(({ palette }) => {
        const stops = RAMP_TONES.map(
          (tone) => api.palettes.get(palette).getColor(tone).hex,
        );
        return [palette, `linear-gradient(to right, ${stops.join(', ')})`];
      }),
    ),
  };
};

/** Reads the draft again each time it changes. Null until the first reading. */
export const useThemeReading = (draft: ThemeDraft): ThemeReading | null => {
  const [reading, setReading] = useState<ThemeReading | null>(null);
  const key = encodeThemeDraft(draft);

  useEffect(() => {
    let isCurrent = true;
    const timer = setTimeout(async () => {
      const api = await loadDraft(draft);
      if (isCurrent) setReading(read(api, draft));
    }, READ_DELAY);
    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };
    // The draft is a new object on every render: `key` stands for it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return reading;
};
