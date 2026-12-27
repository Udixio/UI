import { useEffect } from 'react';
import { useStore } from '@nanostores/react';
import {
  DEFAULT_BACKGROUND_LEVEL,
  type ThemeDraft,
} from '@/lib/theme-draft.ts';
import {
  FONT_ROLES,
  fontVariable,
  SITE_FONTS,
  type ThemeFonts,
} from '@/lib/theme-fonts.ts';
import { accentRoles, roleVariable } from '@/lib/theme-roles.ts';
import {
  resolveSourceColor,
  themeConfigStore,
} from '@/stores/themeConfigStore.ts';
import {
  editTheme,
  startThemeDraft,
  themeDraftOf,
} from '@/stores/themeDraftStore.ts';
import { Adjustment, formatSigned } from './Adjustment';
import { BackgroundSettings } from './BackgroundSettings';
import { ColorPicker } from './ColorPicker';
import { FontSettings } from './FontSettings';
import { paletteColor, PaletteSettings } from './PaletteSettings';
import { RoleSettings } from './RoleSettings';
import { ContrastValue, ThemeReadability } from './ThemeReadability';
import { ThemeSetting } from './ThemeSetting';
import { useThemeReading } from './useThemeReading';

const SURFACE_LAYERS_SHOWN = [
  'surface',
  'surfaceContainer',
  'surfaceContainerHigh',
  'surfaceContainerHighest',
];

const Dots = ({ colors }: { colors: string[] }) => (
  <span aria-hidden="true" className="flex shrink-0 -space-x-2">
    {colors.map((color) => (
      <span
        key={color}
        className="size-6 rounded-full ring-2 ring-surface-container-low"
        style={{ background: color }}
      />
    ))}
  </span>
);

const BackgroundValue = () => (
  <span
    aria-hidden="true"
    className="flex h-6 shrink-0 overflow-hidden rounded-full ring-1 ring-outline-variant"
  >
    {SURFACE_LAYERS_SHOWN.map((surface) => (
      <span
        key={surface}
        className="w-4"
        style={{ background: `var(${roleVariable(surface)})` }}
      />
    ))}
  </span>
);

const FontValue = ({ fonts }: { fonts: ThemeFonts }) => (
  <span
    aria-hidden="true"
    className="flex shrink-0 items-baseline gap-2 text-title-large"
  >
    {FONT_ROLES.map((role) => (
      <span
        key={role}
        style={{ fontFamily: `var(${fontVariable(fonts[role])})` }}
      >
        Aa
      </span>
    ))}
  </span>
);

const RoleValue = ({ roles }: Pick<ThemeDraft, 'roles'>) => {
  const changed = Object.keys(roles).length;
  return changed ? (
    <span className="shrink-0 text-label-large text-on-surface">
      {changed} changed
    </span>
  ) : (
    <Dots
      colors={accentRoles('primary').map(
        (role) => `var(${roleVariable(role)})`,
      )}
    />
  );
};

/** Every setting of the theme: the list shows them all with what they are now, and each opens on its controls. */
export const ThemePicker = () => {
  const config = useStore(themeConfigStore, { ssr: 'initial' });
  const draft = themeDraftOf(config);
  const reading = useThemeReading(draft);
  const paletteKeys = [
    'primary',
    'secondary',
    'tertiary',
    'neutral',
    'error',
    ...draft.ownPalettes.map(({ name }) => name),
  ];

  useEffect(() => startThemeDraft(), []);

  return (
    <div className="grid gap-2">
      <ThemeSetting
        title="Source color"
        description="The others start from it"
        value={<Dots colors={[draft.sourceColor]} />}
        initiallyOpen
      >
        <ColorPicker />
      </ThemeSetting>

      <ThemeSetting
        title="Palettes"
        description="Change any, add yours"
        value={<Dots colors={paletteKeys.map(paletteColor)} />}
      >
        <PaletteSettings
          draft={draft}
          sourceHue={resolveSourceColor(config.sourceColor).hue}
        />
      </ThemeSetting>

      <ThemeSetting
        title="Backgrounds"
        description="How deep, how tinted"
        value={<BackgroundValue />}
        onReset={
          draft.backgroundLevel !== DEFAULT_BACKGROUND_LEVEL ||
          draft.backgroundTint !== 0
            ? () =>
                editTheme({
                  backgroundLevel: DEFAULT_BACKGROUND_LEVEL,
                  backgroundTint: 0,
                })
            : undefined
        }
      >
        <BackgroundSettings draft={draft} />
      </ThemeSetting>

      <ThemeSetting
        title="Contrast"
        description="How much texts stand out"
        value={<ContrastValue lowest={reading?.lowestContrast} />}
      >
        <Adjustment
          label="Contrast"
          help="The distance between texts and their backgrounds. 0 is Material’s standard, +1 the highest; below 0, some text may become hard to read."
          value={draft.contrast}
          min={-1}
          step={0.1}
          max={1}
          format={formatSigned}
          onChange={(contrast) => editTheme({ contrast })}
        />
        <ThemeReadability lowest={reading?.lowestContrast} />
      </ThemeSetting>

      <ThemeSetting
        title="Roles"
        description="Each color, in light and in dark"
        value={<RoleValue roles={draft.roles} />}
        onReset={
          Object.keys(draft.roles).length
            ? () => editTheme({ roles: {} })
            : undefined
        }
      >
        <RoleSettings draft={draft} reading={reading} />
      </ThemeSetting>

      <ThemeSetting
        title="Fonts"
        description="Large texts and the others"
        value={<FontValue fonts={draft.fonts} />}
        onReset={
          FONT_ROLES.some((role) => draft.fonts[role] !== SITE_FONTS[role])
            ? () => editTheme({ fonts: SITE_FONTS })
            : undefined
        }
      >
        <FontSettings fonts={draft.fonts} />
      </ThemeSetting>
    </div>
  );
};
