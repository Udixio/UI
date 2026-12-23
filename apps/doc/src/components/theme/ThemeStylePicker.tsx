import { useId } from 'react';
import { useStore } from '@nanostores/react';
import { Radio, RadioGroup } from '@udixio/ui-react';
import { Variants } from '@udixio/theme';
import {
  encodeThemeDraft,
  VARIANT_NAMES,
  type VariantName,
} from '@/lib/theme-draft.ts';
import { VARIANT_EXPORTS } from '@/lib/theme-export.ts';
import { themeConfigStore } from '@/stores/themeConfigStore.ts';
import { themeDraftOf } from '@/stores/themeDraftStore.ts';
import { readSwatch, ThemeSwatch } from './ThemeSwatch';
import { useThemeColors } from './useThemeColors';

const STYLES: Record<VariantName, { label: string; description: string }> = {
  udixio: { label: 'Udixio', description: 'Your color, kept as it is' },
  tonalSpot: { label: 'Tonal spot', description: 'Calm, Material’s default' },
  vibrant: { label: 'Vibrant', description: 'As colorful as it gets' },
  expressive: { label: 'Expressive', description: 'Unexpected accents' },
  neutral: { label: 'Neutral', description: 'Almost grey' },
};

/** The variant of the theme, each shown with the colours it gives to the current source colour. */
export const ThemeStylePicker = ({ labelledBy }: { labelledBy: string }) => {
  const id = useId();
  const config = useStore(themeConfigStore, { ssr: 'initial' });
  const draft = themeDraftOf(config);
  const swatches = useThemeColors(
    VARIANT_NAMES.map((variant) => ({ ...draft, variant })),
    config.isDark ?? false,
    readSwatch,
    encodeThemeDraft({ ...draft, variant: 'udixio' }),
  );

  const select = (variant: VariantName) =>
    themeConfigStore.set({
      ...themeConfigStore.get(),
      variant: Variants[VARIANT_EXPORTS[variant]],
    });

  return (
    <RadioGroup
      aria-labelledby={labelledBy}
      value={draft.variant}
      onValueChange={(value) => select(value as VariantName)}
      className="grid gap-1"
    >
      {VARIANT_NAMES.map((variant, index) => (
        <label
          key={variant}
          htmlFor={`${id}-${variant}`}
          className="flex cursor-pointer items-center gap-3 rounded-2xl py-2 ps-3 pe-2 has-checked:bg-secondary-container has-checked:text-on-secondary-container"
        >
          <Radio id={`${id}-${variant}`} value={variant} />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-title-small">{STYLES[variant].label}</span>
            <span className="text-body-small opacity-80">
              {STYLES[variant].description}
            </span>
          </span>
          <ThemeSwatch colors={swatches[index]} className="size-9 rounded-xl" />
        </label>
      ))}
    </RadioGroup>
  );
};
