import { useStore } from '@nanostores/react';
import { iInfo } from '@udixio/icons-rounded-400/info';
import type { API } from '@udixio/theme';
import { IconButton, Tooltip } from '@udixio/ui-react';
import { encodeThemeDraft } from '@/lib/theme-draft.ts';
import { themeConfigStore } from '@/stores/themeConfigStore.ts';
import { themeDraftOf } from '@/stores/themeDraftStore.ts';
import { useThemeColors } from './useThemeColors';

/** The WCAG 2 ratios for text, from the most to the least demanding. */
const LEVELS = [
  { label: 'AAA', minimum: 7 },
  { label: 'AA', minimum: 4.5 },
] as const;

/** The text and background pairs that components draw. */
const TEXT_PAIRS = [
  ['onPrimary', 'primary'],
  ['onPrimaryContainer', 'primaryContainer'],
  ['onSecondary', 'secondary'],
  ['onSecondaryContainer', 'secondaryContainer'],
  ['onTertiary', 'tertiary'],
  ['onTertiaryContainer', 'tertiaryContainer'],
  ['onError', 'error'],
  ['onErrorContainer', 'errorContainer'],
  ['onSurface', 'surface'],
  ['onSurfaceVariant', 'surface'],
  ['primary', 'surface'],
] as const;

const readLowestContrast = (api: API) =>
  Math.min(
    ...TEXT_PAIRS.map(([text, background]) =>
      api.colors.get(text).contrastWith(api.colors.get(background)),
    ),
  );

/**
 * Whether the text of the theme can be read: the lowest contrast among the pairs the components draw, in the current mode. The source
 * colour's own contrast would say nothing: the engine moves its tone until the text on it is readable.
 */
export const ThemeReadability = () => {
  const config = useStore(themeConfigStore, { ssr: 'initial' });
  const draft = themeDraftOf(config);
  const [lowest] = useThemeColors(
    [draft],
    config.isDark ?? false,
    readLowestContrast,
    encodeThemeDraft(draft),
  );
  // Rounded down: 4.49 is not 4.5.
  const ratio = lowest === undefined ? null : Math.floor(lowest * 10) / 10;
  const level = LEVELS.find(({ minimum }) => (lowest ?? 0) >= minimum);

  return (
    <div className="flex items-center gap-1 text-body-medium text-on-surface-variant">
      <p aria-live="polite" className="min-h-6">
        {ratio !== null && (
          <>
            {level ? 'Readable text' : 'Some text is hard to read'}
            {' · '}
            <span
              className={`tabular-nums ${level ? 'text-success' : 'text-error'}`}
            >
              {level ? `${level.label}, ` : ''}
              {ratio}:1 at least
            </span>
          </>
        )}
      </p>
      <Tooltip
        variant="rich"
        content={
          <p className="text-body-small text-on-surface-variant">
            The lowest contrast between a text and its background in this theme.
            WCAG asks for 4.5:1 (AA) or 7:1 (AAA). The lines on the map show
            where your color itself reaches 3:1, 4.5:1 and 7:1 on the page
            background.
          </p>
        }
      >
        <IconButton
          icon={iInfo}
          variant="standard"
          size="xSmall"
          label="About readability"
        />
      </Tooltip>
    </div>
  );
};
