import type { API } from '@udixio/theme';

export interface SwatchColors {
  primary: string;
  secondary: string;
  tertiary: string;
}

export const readSwatch = (api: API): SwatchColors => ({
  primary: api.colors.get('primary').hex,
  secondary: api.colors.get('secondary').hex,
  tertiary: api.colors.get('tertiary').hex,
});

/** A theme at a glance: its primary, secondary and tertiary colours. A placeholder of the same size until they are known. */
export const ThemeSwatch = ({
  colors,
  className = '',
}: {
  colors?: SwatchColors;
  className?: string;
}) => (
  <span
    aria-hidden="true"
    className={`grid shrink-0 grid-cols-2 grid-rows-2 overflow-hidden bg-surface-container-highest ${className}`}
  >
    {colors && (
      <>
        <span className="col-span-2" style={{ background: colors.primary }} />
        <span style={{ background: colors.secondary }} />
        <span style={{ background: colors.tertiary }} />
      </>
    )}
  </span>
);
