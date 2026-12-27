import type { ThemeDraft } from '@/lib/theme-draft.ts';
import { editTheme } from '@/stores/themeDraftStore.ts';
import { Adjustment, formatSigned } from './Adjustment';

/** The tint and a neutral palette set by hand both say how grey the greys are: the last one moved wins. */
const setTint = (draft: ThemeDraft, value: number) => {
  const { neutral: _neutral, ...palettes } = draft.palettes;
  editTheme({ backgroundTint: Math.round(value * 10) / 10, palettes });
};

/** How deep and how tinted the surfaces are. */
export const BackgroundSettings = ({ draft }: { draft: ThemeDraft }) => (
  <>
    <Adjustment
      label="Background depth"
      help="1 is the engine’s own. 0 brings the backgrounds close to white (black in dark mode); each step above 1 moves every surface one layer away from it."
      value={draft.backgroundLevel}
      min={0}
      step={1}
      max={5}
      format={String}
      onChange={(backgroundLevel) => editTheme({ backgroundLevel })}
    />
    <Adjustment
      label="Background tint"
      help="How much of your color the greys hold: 0 is the engine’s own, −1 gives pure greys, +1 doubles the tint. Moving it replaces a neutral palette set by hand."
      value={draft.backgroundTint}
      min={-1}
      step={0.1}
      max={1}
      format={formatSigned}
      onChange={(value) => setTint(draft, value)}
    />
  </>
);
