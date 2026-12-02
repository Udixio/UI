import { useId, type ReactNode } from 'react';

const GROUP =
  'grid gap-px border border-on-surface bg-on-surface';
const CELL =
  'flex cursor-pointer bg-surface text-on-surface not-has-[:checked]:hover:bg-surface-container-high has-[:checked]:bg-inverse-surface has-[:checked]:text-inverse-on-surface has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-4 has-[:focus-visible]:outline-current';

type ChoiceOption<T extends string> = {
  value: T;
  label: string;
  /** Second line, set in the monospaced face. */
  detail?: string;
};

type ChoiceGroupProps<T extends string> = {
  legend: string;
  name: string;
  value: T | '';
  options: readonly ChoiceOption<T>[];
  onChange: (value: T) => void;
  error?: string;
  /** Tailwind grid-columns class of the group. */
  columns: string;
};

/**
 * One choice among a few, as ruled cells that read at a glance. Udixio has no
 * radio group, so this is native radio inputs styled on the theme's tokens.
 */
export function ChoiceGroup<T extends string>({
  legend,
  name,
  value,
  options,
  onChange,
  error,
  columns,
}: ChoiceGroupProps<T>) {
  const errorId = useId();
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="mb-1 p-0 text-label-large text-on-surface-variant">
        {legend}
      </legend>
      <div className={`${GROUP} ${columns}`}>
        {options.map((option) => (
          <label key={option.value} className={CELL}>
            <input
              type="radio"
              className="sr-only"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              aria-describedby={error ? errorId : undefined}
            />
            <span className="flex min-h-12 w-full flex-col justify-center px-3 py-1.5">
              <span className="text-title-small">{option.label}</span>
              {option.detail && (
                <span className="font-expressive text-label-medium">
                  {option.detail}
                </span>
              )}
            </span>
          </label>
        ))}
      </div>
      {error && <ErrorLine id={errorId}>{error}</ErrorLine>}
    </fieldset>
  );
}

export function ErrorLine({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p id={id} className="mt-1 text-body-small text-error">
      {children}
    </p>
  );
}
