import { useState } from 'react';
import { Chip, Slider, Switch } from '@udixio/ui-react';
import {
  type EngineSettings,
  type EngineTheme,
  OWN_PALETTES,
  type OwnPalette,
} from './engine';

type OnChange = (change: Partial<EngineSettings>) => void;

/** The two settings that move every role along its palette. */
export function ToneControls({
  contrast,
  dark,
  onChange,
}: {
  contrast: number;
  dark: boolean;
  onChange: OnChange;
}) {
  return (
    <div data-live className="mt-8 flex max-w-100 flex-col gap-5">
      <div>
        <p className="mb-3 flex justify-between text-title-medium">
          <span>Contrast</span>
          <span className="tabular-nums">{contrast.toFixed(2)}</span>
        </p>
        <Slider
          aria-label="Contrast"
          min={-1}
          max={1}
          step={0.25}
          value={contrast}
          onChange={(next) => onChange({ contrast: next })}
        />
      </div>
      <div className="flex items-center justify-between text-title-medium">
        Dark{' '}
        <Switch
          aria-label="Dark"
          checked={dark}
          onCheckedChange={(next) => onChange({ dark: next })}
        />
      </div>
    </div>
  );
}

/** The hue of each palette that can leave the source color. */
export function PaletteControls({
  own,
  theme,
  onChange,
}: {
  own: EngineSettings['own'];
  theme: EngineTheme;
  onChange: OnChange;
}) {
  const [palette, setPalette] = useState<OwnPalette>('tertiary');
  const ownHue = Math.round(own[palette] ?? theme.palettes[palette].hue);
  return (
    <div data-live className="mt-8 flex max-w-100 flex-col gap-5">
      <div className="flex flex-wrap gap-2">
        {OWN_PALETTES.map((name) => (
          <Chip
            key={name}
            label={name[0].toUpperCase() + name.slice(1)}
            selected={palette === name}
            onSelectedChange={() => setPalette(name)}
          />
        ))}
      </div>
      <div>
        <p className="mb-3 flex justify-between text-title-medium">
          <span>Hue of the palette</span>
          <span className="tabular-nums">{ownHue}°</span>
        </p>
        <Slider
          aria-label={`Hue of the ${palette} palette`}
          min={0}
          max={359}
          value={ownHue}
          onChange={(hue) => onChange({ own: { ...own, [palette]: hue } })}
        />
      </div>
    </div>
  );
}
