import { type ReactNode, useEffect, useId, useState } from 'react';
import { useStore } from '@nanostores/react';
import {
  createBackgroundChromaPaletteOverride,
  createSurfaceLevelColors,
  isDerivedPaletteOverride,
  themeConfigStore,
} from '@/stores/themeConfigStore.ts';
import { startThemeDraft, themeDraftOf } from '@/stores/themeDraftStore.ts';
import {
  DEFAULT_BACKGROUND_LEVEL,
  type PaletteKey,
} from '@/lib/theme-draft.ts';
import { Card, IconButton, Slider, Tooltip } from '@udixio/ui-react';
import { iInfo } from '@udixio/icons-rounded-400/info';
import { ColorPicker } from './ColorPicker';
import { Collapsible, RotatingChevron } from './Collapsible';
import { ThemeReadability } from './ThemeReadability';
import { ThemeStarters } from './ThemeStarters';
import { ThemeStylePicker } from './ThemeStylePicker';

const PALETTES: { key: PaletteKey; label: string }[] = [
  { key: 'primary', label: 'Primary' },
  { key: 'secondary', label: 'Secondary' },
  { key: 'tertiary', label: 'Tertiary' },
  { key: 'neutral', label: 'Neutral' },
  { key: 'error', label: 'Error' },
];

const formatSigned = (value: number) => {
  const rounded = Math.round(value * 10) / 10;
  return `${rounded > 0 ? '+' : ''}${rounded}`;
};

/** One adjustment on a slider: its name, its value, and a tooltip that says what it does. */
const Adjustment = ({
  label,
  help,
  value,
  min,
  step,
  max,
  format,
  onChange,
}: {
  label: string;
  help: string;
  value: number;
  min: number;
  step: number;
  max: number;
  format: (value: number) => string;
  onChange: (value: number) => void;
}) => (
  <div>
    <div className="flex items-center justify-between gap-3 text-label-large text-on-surface-variant">
      <span className="flex items-center gap-1">
        {label}
        <Tooltip
          variant="rich"
          content={
            <p className="text-body-small text-on-surface-variant">{help}</p>
          }
        >
          <IconButton
            icon={iInfo}
            variant="standard"
            size="xSmall"
            label={`About ${label.toLowerCase()}`}
          />
        </Tooltip>
      </span>
      <span className="shrink-0 tabular-nums">{format(value)}</span>
    </div>
    <Slider
      name={`theme-builder-${label.toLowerCase().replaceAll(' ', '-')}`}
      aria-label={label}
      value={value}
      min={min}
      step={step}
      max={max}
      valueFormatter={format}
      onChange={onChange}
    />
  </div>
);

const Section = ({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: (titleId: string) => ReactNode;
}) => {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId}>
      <h2 id={titleId} className="text-title-medium text-on-surface">
        {title}
      </h2>
      <p className="mb-3 text-body-medium text-on-surface-variant">
        {description}
      </p>
      {children(titleId)}
    </section>
  );
};

/** Settings most themes leave alone, folded under their title. */
const FoldedSection = ({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) => {
  const [open, setOpen] = useState(false);
  return (
    <section>
      <Card
        interactive
        variant="filled"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="-mx-3 flex items-center gap-3 rounded-2xl bg-transparent p-3"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-title-medium text-on-surface">
            {title}
          </span>
          <span className="block text-body-medium text-on-surface-variant">
            {description}
          </span>
        </span>
        <RotatingChevron open={open} />
      </Card>
      <Collapsible open={open}>
        <div className="grid gap-4 pt-3 pb-2">{children}</div>
      </Collapsible>
    </section>
  );
};

const PaletteCard = ({
  paletteKey,
  label,
  isEdited,
}: {
  paletteKey: PaletteKey;
  label: string;
  isEdited: boolean;
}) => {
  const [open, setOpen] = useState(false);
  return (
    <div className="overflow-hidden rounded-2xl bg-surface-container-highest">
      <Card
        interactive
        variant="filled"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex items-center gap-3 rounded-2xl p-2"
      >
        <span
          aria-hidden="true"
          className="size-10 shrink-0 rounded-full"
          style={{
            background: `var(--color-${paletteKey === 'neutral' ? 'outline' : paletteKey})`,
          }}
        />
        <span className="flex-1 text-title-small">{label}</span>
        {isEdited && (
          <span className="text-label-medium text-on-surface-variant">
            Edited
          </span>
        )}
        <RotatingChevron open={open} />
      </Card>
      <Collapsible open={open}>
        <div className="px-4 pt-4 pb-3">
          <ColorPicker paletteKey={paletteKey} />
        </div>
      </Collapsible>
    </div>
  );
};

const setBackgroundLevel = (level: number) => {
  const { colors: _colors, ...config } = themeConfigStore.get();
  themeConfigStore.set(
    level === DEFAULT_BACKGROUND_LEVEL
      ? config
      : { ...config, colors: createSurfaceLevelColors(level) },
  );
};

const setBackgroundTint = (value: number) => {
  const config = themeConfigStore.get();
  const { neutral: _neutral, ...palettes } = config.palettes ?? {};
  const tint = Math.round(value * 10) / 10;
  themeConfigStore.set({
    ...config,
    palettes:
      tint === 0
        ? palettes
        : { ...palettes, neutral: createBackgroundChromaPaletteOverride(tint) },
  });
};

const setContrast = (contrastLevel: number) =>
  themeConfigStore.set({ ...themeConfigStore.get(), contrastLevel });

/** The settings of the theme builder. */
export const ThemePicker = () => {
  const config = useStore(themeConfigStore, { ssr: 'initial' });
  const draft = themeDraftOf(config);

  useEffect(() => startThemeDraft(), []);

  return (
    <div className="grid gap-8">
      <Section
        title="Start from a theme"
        description="Pick one, then make it yours."
      >
        {() => <ThemeStarters />}
      </Section>

      <Section
        title="Your color"
        description="Every other color is derived from it."
      >
        {() => (
          <div className="grid gap-2">
            <ColorPicker />
            <ThemeReadability />
          </div>
        )}
      </Section>

      <Section
        title="Style"
        description="How the other colors relate to yours."
      >
        {(titleId) => <ThemeStylePicker labelledBy={titleId} />}
      </Section>

      <div className="grid gap-2">
        <FoldedSection
          title="Backgrounds and contrast"
          description="How deep, how tinted, how sharp"
        >
          <Adjustment
            label="Background depth"
            help="1 is the style’s own. 0 brings the backgrounds close to white (black in dark mode); each step above 1 moves every surface one layer away from it."
            value={draft.backgroundLevel}
            min={0}
            step={1}
            max={5}
            format={String}
            onChange={setBackgroundLevel}
          />
          <Adjustment
            label="Background tint"
            help="How much of your color the greys hold: 0 is the style’s own, −1 gives pure greys, +1 doubles the tint. Moving it replaces a neutral palette set by hand."
            value={draft.backgroundTint}
            min={-1}
            step={0.1}
            max={1}
            format={formatSigned}
            onChange={setBackgroundTint}
          />
          <Adjustment
            label="Contrast"
            help="The distance between texts and their backgrounds. 0 is Material’s standard, +1 the highest; below 0, some text may become hard to read."
            value={draft.contrast}
            min={-1}
            step={0.1}
            max={1}
            format={formatSigned}
            onChange={setContrast}
          />
        </FoldedSection>

        <FoldedSection
          title="Palettes"
          description="Set one yourself; the others keep following"
        >
          <div className="grid gap-2">
            {PALETTES.map(({ key, label }) => {
              const palette = config.palettes?.[key];
              return (
                <PaletteCard
                  key={key}
                  paletteKey={key}
                  label={label}
                  isEdited={
                    palette !== undefined && !isDerivedPaletteOverride(palette)
                  }
                />
              );
            })}
          </div>
        </FoldedSection>
      </div>
    </div>
  );
};
