import { Chip, type Icon } from '@udixio/ui-react';

export interface Choice<T extends string> {
  id: T;
  label: string;
  icon?: Icon;
}

interface Props<T extends string> {
  /** Id of the element that names the group. */
  labelledBy: string;
  choices: readonly Choice<T>[];
  value: T | null;
  onChange: (value: T) => void;
}

/** One choice among a few, shown as a wrapped row of filter chips. */
export function ChoiceChips<T extends string>({
  labelledBy,
  choices,
  value,
  onChange,
}: Props<T>) {
  return (
    <div role="group" aria-labelledby={labelledBy} className="flex flex-wrap gap-2">
      {choices.map((choice) => (
        <Chip
          key={choice.id}
          label={choice.label}
          icon={choice.icon}
          selected={value === choice.id}
          onSelectedChange={(selected) => {
            if (selected) onChange(choice.id);
          }}
        />
      ))}
    </div>
  );
}
