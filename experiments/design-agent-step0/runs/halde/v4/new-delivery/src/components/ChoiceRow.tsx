import { Chip } from '@udixio/ui-react';

export type Choice<T extends string> = { value: T; label: string; disabled?: boolean };

/** A row of square chips with exactly one selected. */
export function ChoiceRow<T extends string>({
  label,
  choices,
  value,
  onChange,
  figures = false,
}: {
  label: string;
  choices: Choice<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Sets the labels in the monospaced face, for rows made of figures. */
  figures?: boolean;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {choices.map((choice) => (
        <Chip
          key={choice.value}
          label={choice.label}
          disabled={choice.disabled}
          selected={choice.value === value}
          onSelectedChange={() => onChange(choice.value)}
          className={{
            chip: 'rounded-none',
            stateLayer: 'rounded-none',
            label: figures ? 'font-expressive' : '',
          }}
        />
      ))}
    </div>
  );
}
