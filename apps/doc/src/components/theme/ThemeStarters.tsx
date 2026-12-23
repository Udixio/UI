import { useStore } from '@nanostores/react';
import { Card } from '@udixio/ui-react';
import {
  createThemeDraft,
  encodeThemeDraft,
  isSameThemeDraft,
  type ThemeDraft,
} from '@/lib/theme-draft.ts';
import { themeConfigStore } from '@/stores/themeConfigStore.ts';
import { applyThemeDraft, themeDraftOf } from '@/stores/themeDraftStore.ts';
import { readSwatch, ThemeSwatch } from './ThemeSwatch';
import { useThemeColors } from './useThemeColors';

const STARTERS: { name: string; draft: ThemeDraft }[] = [
  { name: 'Iris', draft: createThemeDraft({ sourceColor: '#5b4bff' }) },
  {
    name: 'Cobalt',
    draft: createThemeDraft({ sourceColor: '#0b5fff', backgroundTint: -0.6 }),
  },
  {
    name: 'Lagoon',
    draft: createThemeDraft({ sourceColor: '#00a59b', variant: 'vibrant' }),
  },
  {
    name: 'Moss',
    draft: createThemeDraft({ sourceColor: '#4c7a34', variant: 'tonalSpot' }),
  },
  { name: 'Sunbeam', draft: createThemeDraft({ sourceColor: '#f5b800' }) },
  { name: 'Ember', draft: createThemeDraft({ sourceColor: '#ff5a1f' }) },
  { name: 'Peony', draft: createThemeDraft({ sourceColor: '#e0247c' }) },
  {
    name: 'Graphite',
    draft: createThemeDraft({ sourceColor: '#5f6470', variant: 'neutral' }),
  },
];

const STARTERS_KEY = STARTERS.map(({ draft }) =>
  encodeThemeDraft(draft),
).join();

/** Finished themes to start from: one press replaces the current theme. */
export const ThemeStarters = () => {
  const config = useStore(themeConfigStore, { ssr: 'initial' });
  const current = themeDraftOf(config);
  const swatches = useThemeColors(
    STARTERS.map(({ draft }) => draft),
    config.isDark ?? false,
    readSwatch,
    STARTERS_KEY,
  );

  return (
    <div
      role="group"
      aria-label="Themes to start from"
      className="grid grid-cols-4 gap-1"
    >
      {STARTERS.map(({ name, draft }, index) => {
        const isCurrent = isSameThemeDraft(current, draft);
        return (
          <Card
            key={name}
            interactive
            variant="filled"
            aria-pressed={isCurrent}
            onClick={() => applyThemeDraft(draft)}
            className={`flex flex-col items-center gap-2 rounded-2xl px-1 py-3 ${isCurrent ? 'bg-secondary-container text-on-secondary-container' : 'bg-transparent text-on-surface-variant'}`}
          >
            <ThemeSwatch
              colors={swatches[index]}
              className="size-12 rounded-full"
            />
            <span className="text-label-medium">{name}</span>
          </Card>
        );
      })}
    </div>
  );
};
