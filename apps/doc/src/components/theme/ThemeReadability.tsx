import { iInfo } from '@udixio/icons-rounded-400/info';
import { IconButton, Tooltip } from '@udixio/ui-react';

/** The WCAG 2 ratios for text, from the most to the least demanding. */
const LEVELS = [
  { label: 'AAA', minimum: 7 },
  { label: 'AA', minimum: 4.5 },
] as const;

/** A contrast as it is shown, with its WCAG level when it reaches one. Rounded down: 4.49 is not 4.5. */
const describeContrast = (contrast: number) => ({
  ratio: `${Math.floor(contrast * 10) / 10}:1`,
  level: LEVELS.find(({ minimum }) => contrast >= minimum)?.label,
});

/** The lowest contrast of the theme in a few characters. */
export const ContrastValue = ({ lowest }: { lowest?: number }) => {
  if (lowest === undefined) return null;
  const { ratio, level } = describeContrast(lowest);
  return (
    <span
      className={`text-label-large tabular-nums ${level ? 'text-on-surface' : 'text-error'}`}
    >
      {level} {ratio}
    </span>
  );
};

/**
 * Whether the text of the theme can be read: the lowest contrast among the pairs the components draw, in both modes. The source
 * colour's own contrast would say nothing: the engine moves its tone until the text on it is readable.
 */
export const ThemeReadability = ({ lowest }: { lowest?: number }) => {
  const { ratio, level } = describeContrast(lowest ?? 0);
  return (
    <div className="flex items-center gap-1 text-body-medium text-on-surface-variant">
      <p aria-live="polite" className="min-h-6">
        {lowest !== undefined && (
          <>
            {level ? 'Readable text' : 'Some text is hard to read'}
            {' · '}
            <span
              className={`tabular-nums ${level ? 'text-success' : 'text-error'}`}
            >
              {level ? `${level}, ` : ''}
              {ratio} at least
            </span>
          </>
        )}
      </p>
      <Tooltip
        variant="rich"
        content={
          <p className="text-body-small text-on-surface-variant">
            The lowest contrast between a text and its background in this theme,
            in light and dark mode. WCAG asks for 4.5:1 (AA) or 7:1 (AAA). The
            lines on the color map show where your color itself reaches 3:1,
            4.5:1 and 7:1 on the page background.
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
