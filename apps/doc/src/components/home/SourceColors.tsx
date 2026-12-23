import { useStore } from '@nanostores/react';
import { iCheck } from '@udixio/icons-rounded-400/check';
import { iColorize } from '@udixio/icons-rounded-400/colorize';
import { Color } from '@udixio/theme';
import { Icon, IconButton } from '@udixio/ui-react';
import {
  resolveSourceColor,
  themeConfigStore,
} from '@/stores/themeConfigStore';

const COLORS = [
  { name: 'Lavender', hex: '#D0BCFE' },
  { name: 'Coral', hex: '#FF5A36' },
  { name: 'Sun', hex: '#FFC400' },
  { name: 'Lime', hex: '#7BD13B' },
  { name: 'Lagoon', hex: '#00C2A8' },
  { name: 'Cobalt', hex: '#2F6BFF' },
] as const;

const setSourceColor = (hex: string) =>
  themeConfigStore.set({
    ...themeConfigStore.get(),
    sourceColor: Color.fromHex(hex),
  });

export type SourceColorsProps = {
  /** The text beside the swatches. */
  label: string;
};

/** Gives the whole site another source color: `ThemeProvider` computes every role from it again, in the page. */
export function SourceColors({ label }: SourceColorsProps) {
  const config = useStore(themeConfigStore, { ssr: 'initial' });
  const current = resolveSourceColor(config.sourceColor).hex.toLowerCase();

  return (
    <div className="flex flex-col gap-3" role="group" aria-label="Source color">
      <span className="text-title-medium">{label}</span>
      <div className="flex flex-wrap items-center gap-2 max-lg:gap-1.5">
        {COLORS.map(({ name, hex }) => {
          const selected = current === hex.toLowerCase();
          return (
            <IconButton
              key={hex}
              variant="filled"
              label={name}
              icon={iCheck}
              toggleable
              pressed={selected}
              onPressedChange={() => setSourceColor(hex)}
              // A swatch shows its own color, whatever the theme is: the one place a raw color is meant.
              style={{ backgroundColor: hex }}
              className={
                selected
                  ? 'max-lg:p-1.5 text-[black] outline-2 outline-offset-2 outline-current/40'
                  : 'max-lg:p-1.5 text-transparent'
              }
              stateColor="on-primary-fixed"
            />
          );
        })}
        {/* The browser's colour picker, which Udixio UI has no component for: a native input, invisible over its icon. */}
        <span className="relative grid size-10 max-lg:size-9 place-items-center rounded-full border border-current has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-current">
          <Icon icon={iColorize} className="size-5" />
          <input
            type="color"
            aria-label="Another color"
            value={current}
            onChange={(event) => setSourceColor(event.target.value)}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
          />
        </span>
      </div>
    </div>
  );
}
