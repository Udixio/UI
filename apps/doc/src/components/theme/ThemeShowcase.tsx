import { type ReactNode, useId, useState } from 'react';
import { useStore } from '@nanostores/react';
import {
  Button,
  Checkbox,
  Chip,
  Fab,
  Icon,
  IconButton,
  ProgressIndicator,
  Slider,
  Switch,
  TextField,
} from '@udixio/ui-react';
import { iAdd } from '@udixio/icons-rounded-400/add';
import { iFavorite } from '@udixio/icons-rounded-400/favorite';
import { iFavoriteFilled } from '@udixio/icons-rounded-400/favorite.filled';
import { iFlight } from '@udixio/icons-rounded-400/flight';
import { iSearch } from '@udixio/icons-rounded-400/search';
import { shapePath } from '@/lib/m3-shapes';
import type { OwnPalette, ThemeDraft } from '@/lib/theme-draft.ts';
import { fontOverrides } from '@/lib/theme-fonts.ts';
import { accentRoles, roleVariable } from '@/lib/theme-roles.ts';
import { themeConfigStore } from '@/stores/themeConfigStore.ts';
import { themeDraftOf } from '@/stores/themeDraftStore.ts';

const MODES = ['Light', 'Dark', 'Both'] as const;
type Mode = (typeof MODES)[number];

const SUNNY = shapePath(8, 0.16, 0);
const FILTERS = ['Food', 'Views', 'Museums', 'Beach'];
const PLANS = ['Tram 28 to Graça', 'Lunch at the market', 'Sunset in Alfama'];
const euros = (value: number) => `€${Math.round(value)}`;

const Tile = ({
  className,
  children,
}: {
  className: string;
  children: ReactNode;
}) => (
  <div className={`relative overflow-hidden rounded-[28px] p-5 ${className}`}>
    {children}
  </div>
);

/** The palettes the visitor added, each with its container and the texts the engine makes for them. */
const OwnColors = ({ palettes }: { palettes: readonly OwnPalette[] }) => (
  <div className="grid grid-cols-[repeat(auto-fit,minmax(min(12rem,100%),1fr))] gap-3 @xl/scene:col-span-2">
    {palettes.map(({ name }) => {
      const [color, onColor, container, onContainer] = accentRoles(name).map(
        (role) => `var(${roleVariable(role)})`,
      );
      return (
        <div
          key={name}
          className="flex items-center justify-between gap-3 rounded-[28px] p-5"
          style={{ background: container, color: onContainer }}
        >
          <span className="min-w-0">
            <span className="block truncate text-title-medium">{name}</span>
            <span className="block text-body-medium">Your color</span>
          </span>
          <span
            className="rounded-full px-4 py-2 text-label-large"
            style={{ background: color, color: onColor }}
          >
            Aa
          </span>
        </div>
      );
    })}
  </div>
);

/** A travel app in the theme, made of live components: each tile draws on another family of colours. */
const TripApp = ({ ownPalettes }: Pick<ThemeDraft, 'ownPalettes'>) => {
  const id = useId();
  const [filters, setFilters] = useState(['Food', 'Views']);
  const [budget, setBudget] = useState(90);

  return (
    <div className="grid grid-cols-1 gap-3 @xl/scene:grid-cols-2">
      <Tile className="bg-primary-container text-on-primary-container @xl/scene:row-span-2">
        <svg
          viewBox="0 0 100 100"
          aria-hidden="true"
          className="absolute -top-10 -right-10 size-44 fill-primary"
        >
          <path d={SUNNY} />
        </svg>
        <Icon
          icon={iFlight}
          className="absolute top-9 right-9 size-8 rotate-45 text-on-primary"
        />
        <p className="text-label-large">14 – 18 May</p>
        <p className="mt-20 text-display-medium">Lisbon</p>
        <p className="mt-1 mb-6 text-body-large">Four days, three friends</p>
        <div className="flex items-center gap-2">
          <Button size="small" label="Book the trip" />
          <IconButton
            size="small"
            variant="tonal"
            toggleable
            defaultPressed
            icon={iFavorite}
            pressedIcon={iFavoriteFilled}
            label="Keep for later"
          />
        </div>
      </Tile>

      <Tile className="bg-tertiary-container text-on-tertiary-container">
        <p className="text-label-large">Left to spend</p>
        <p className="mt-1 mb-4 text-headline-large tabular-nums">€840</p>
        <ProgressIndicator
          variant="linear-determinate"
          value={62}
          aria-label="Budget left"
        />
      </Tile>

      <Tile className="bg-surface-container-high">
        <div className="flex items-center justify-between gap-3 text-label-large">
          <span>A day’s budget</span>
          <span className="tabular-nums">{euros(budget)}</span>
        </div>
        <Slider
          aria-label="A day’s budget"
          name={`${id}-budget`}
          min={20}
          max={200}
          value={budget}
          valueFormatter={euros}
          onChange={setBudget}
        />
        <div className="flex items-center justify-between gap-3">
          <span id={`${id}-alerts`} className="text-label-large">
            Price alerts
          </span>
          <Switch defaultChecked aria-labelledby={`${id}-alerts`} />
        </div>
      </Tile>

      <Tile className="bg-surface-container-low">
        <p className="mb-2 text-title-medium">Friday</p>
        <ul>
          {PLANS.map((plan, index) => (
            <li key={plan}>
              <label className="flex cursor-pointer items-center gap-3 py-2 text-body-large">
                <Checkbox defaultChecked={index === 0} />
                {plan}
              </label>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex justify-end">
          <Fab extended variant="tertiary" icon={iAdd} label="Add a stop" />
        </div>
      </Tile>

      <div className="grid content-start gap-3">
        <Tile className="bg-surface-container-low">
          <TextField
            variant="outlined"
            label="Search in Lisbon"
            name={`${id}-search`}
            leadingIcon={iSearch}
          />
          <div className="mt-4 flex flex-wrap gap-2">
            {FILTERS.map((filter) => (
              <Chip
                key={filter}
                label={filter}
                selected={filters.includes(filter)}
                onSelectedChange={(selected) =>
                  setFilters(
                    selected
                      ? [...filters, filter]
                      : filters.filter((name) => name !== filter),
                  )
                }
              />
            ))}
          </div>
        </Tile>
        <Tile className="bg-error-container text-on-error-container">
          <p className="text-title-medium">Your gate changed</p>
          <p className="text-body-medium">Boarding is now at B12.</p>
        </Tile>
      </div>

      {ownPalettes.length > 0 && <OwnColors palettes={ownPalettes} />}
    </div>
  );
};

const Scene = ({
  mode,
  draft: { fonts, ownPalettes },
}: {
  mode: 'light' | 'dark';
  draft: ThemeDraft;
}) => (
  <div
    role="group"
    aria-label={`Preview in ${mode} mode`}
    className={`@container/scene min-w-0 rounded-[36px] border border-outline-variant bg-surface p-3 text-on-surface ${mode}`}
    style={fontOverrides(fonts)}
  >
    <TripApp ownPalettes={ownPalettes} />
  </div>
);

/** The theme on an application, in light mode, in dark mode, or in both side by side, whichever mode the page is in. It starts in the page's. */
export const ThemeShowcase = () => {
  const draft = themeDraftOf(useStore(themeConfigStore));
  // The body holds the page's mode before the configuration does (Navigation.tsx).
  const [mode, setMode] = useState<Mode>(() =>
    document.body.classList.contains('dark') ? 'Dark' : 'Light',
  );

  return (
    <div className="grid gap-4">
      <div role="group" aria-label="Preview mode" className="flex gap-2">
        {MODES.map((name) => (
          // One mode at a time: a chip's request to clear its own selection keeps it selected.
          <Chip
            key={name}
            label={name}
            selected={mode === name}
            onSelectedChange={() => setMode(name)}
          />
        ))}
      </div>
      <div
        className={`grid items-start gap-4 ${mode === 'Both' ? '@xl/preview:grid-cols-2' : ''}`}
      >
        {mode !== 'Dark' && <Scene mode="light" draft={draft} />}
        {mode !== 'Light' && <Scene mode="dark" draft={draft} />}
      </div>
    </div>
  );
};
