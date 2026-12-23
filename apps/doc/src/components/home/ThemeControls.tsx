import { useStore } from '@nanostores/react';
import { type Variant, Variants } from '@udixio/theme';
import { Chip, Slider } from '@udixio/ui-react';
import { themeConfigStore } from '@/stores/themeConfigStore';
import { SourceColors } from './SourceColors';

const VARIANTS = [
  { name: 'TonalSpot', variant: Variants.TonalSpot },
  { name: 'Neutral', variant: Variants.Neutral },
  { name: 'Vibrant', variant: Variants.Vibrant },
  { name: 'Expressive', variant: Variants.Expressive },
  { name: 'Udixio', variant: Variants.Udixio },
] as const satisfies readonly { name: string; variant: Variant }[];

/** The settings of the theme, on the whole site: `ThemeProvider` computes every role again, in the page. */
export function ThemeControls() {
  const config = useStore(themeConfigStore, { ssr: 'initial' });
  const current = config.variant ?? Variants.Udixio;
  const contrastLevel = config.contrastLevel ?? 0;
  const set = (change: Partial<typeof config>) =>
    themeConfigStore.set({ ...themeConfigStore.get(), ...change });

  return (
    <div className="flex w-full flex-col gap-7 rounded-[2.5rem] bg-surface-container-lowest p-6 text-on-surface shadow-4 lg:p-9">
      <SourceColors label="Color" />
      <div className="flex flex-col gap-3" role="group" aria-label="Variant">
        <span className="text-title-medium">Variant</span>
        <div className="flex flex-wrap gap-2">
          {VARIANTS.map(({ name, variant }) => (
            <Chip
              key={name}
              label={name}
              selected={current.name === variant.name}
              onSelectedChange={() => set({ variant })}
            />
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-3">
        <div className="flex justify-between text-title-medium">
          <span>Contrast</span>
          <span className="tabular-nums">{contrastLevel}</span>
        </div>
        <Slider
          aria-label="Contrast"
          min={-1}
          max={1}
          step={0.25}
          value={contrastLevel}
          onChange={(level) => set({ contrastLevel: level })}
        />
      </div>
    </div>
  );
}
