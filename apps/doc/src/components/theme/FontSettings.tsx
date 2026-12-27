import { Select } from '@udixio/ui-react';
import {
  FONT_ROLES,
  type FontId,
  type FontRole,
  fontVariable,
  THEME_FONTS,
  type ThemeFonts,
} from '@/lib/theme-fonts.ts';
import { editTheme } from '@/stores/themeDraftStore.ts';

const OPTIONS = THEME_FONTS.map(({ id, family }) => ({
  value: id,
  label: family,
}));

const LABELS: Record<FontRole, { label: string; sample: string }> = {
  expressive: { label: 'Large texts', sample: 'Four days in Lisbon' },
  neutral: {
    label: 'Everything else',
    sample: 'Tram 28 climbs to Graça from Martim Moniz, every ten minutes.',
  },
};

/** The two font families of the theme. */
export const FontSettings = ({ fonts }: { fonts: ThemeFonts }) => (
  <>
    {FONT_ROLES.map((role) => (
      <div key={role} className="grid gap-2">
        <Select
          variant="outlined"
          className="w-full"
          label={LABELS[role].label}
          name={`theme-builder-font-${role}`}
          options={OPTIONS}
          value={fonts[role]}
          onValueChange={(font) =>
            editTheme({ fonts: { ...fonts, [role]: font as FontId } })
          }
        />
        <p
          className={`text-on-surface ${role === 'expressive' ? 'text-headline-small' : 'text-body-medium'}`}
          style={{ fontFamily: `var(${fontVariable(fonts[role])})` }}
        >
          {LABELS[role].sample}
        </p>
      </div>
    ))}
    <p className="text-body-small text-on-surface-variant">
      Your app can use any other font: write its name in the file.
    </p>
  </>
);
