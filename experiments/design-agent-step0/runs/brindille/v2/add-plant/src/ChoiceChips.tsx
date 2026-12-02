import { useId } from 'react';
import { Chip } from '@udixio/ui-react';
import type { Choice } from './data';

type ChoiceChipsProps<T extends string> = {
  question: string;
  choices: readonly Choice<T>[];
  value: T;
  onChange: (value: T) => void;
};

/** A question with all its options visible as filter chips, exactly one selected. */
export function ChoiceChips<T extends string>({
  question,
  choices,
  value,
  onChange,
}: ChoiceChipsProps<T>) {
  const questionId = useId();
  return (
    <div className="flex flex-col gap-3">
      <p id={questionId} className="text-title-medium">
        {question}
      </p>
      <div
        role="group"
        aria-labelledby={questionId}
        className="flex flex-wrap gap-3"
      >
        {choices.map((choice) => (
          <Chip
            key={choice.value}
            label={choice.label}
            selected={choice.value === value}
            onSelectedChange={(selected) => {
              // One choice always stays selected: pressing it again changes nothing.
              if (selected) onChange(choice.value);
            }}
          />
        ))}
      </div>
    </div>
  );
}
