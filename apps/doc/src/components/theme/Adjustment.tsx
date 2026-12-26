import type { ComponentProps } from 'react';
import { iInfo } from '@udixio/icons-rounded-400/info';
import { IconButton, Slider, Tooltip } from '@udixio/ui-react';

type SliderProps = ComponentProps<typeof Slider>;

export const formatSigned = (value: number) => {
  const rounded = Math.round(value * 10) / 10;
  return `${rounded > 0 ? '+' : ''}${rounded}`;
};

/** One adjustment on a slider: its name, its value, and a tooltip that says what it does when the name is not enough. */
export const Adjustment = ({
  label,
  help,
  format,
  value,
  ...sliderProps
}: {
  label: string;
  help?: string;
  value: number;
  format: (value: number) => string;
  onChange: (value: number) => void;
} & Pick<SliderProps, 'min' | 'max' | 'step' | 'style' | 'className'>) => (
  <div>
    <div className="flex items-center justify-between gap-3 text-label-large text-on-surface-variant">
      <span className="flex items-center gap-1">
        {label}
        {help && (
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
        )}
      </span>
      <span className="shrink-0 tabular-nums">{format(value)}</span>
    </div>
    <Slider
      name={`theme-builder-${label.toLowerCase().replaceAll(' ', '-')}`}
      aria-label={label}
      value={value}
      valueFormatter={format}
      {...sliderProps}
    />
  </div>
);
