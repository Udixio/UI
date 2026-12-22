import { Radio, RadioGroup } from '@udixio/ui-react';

const options = ['Standard', 'Express', 'Pickup point'];

/** A `Radio` reads its group from a React context, which an `.astro` file does not carry to its children. */
export function RadioGroupScene() {
  return (
    <RadioGroup aria-label="Delivery" defaultValue="Express">
      {options.map((option) => (
        <div key={option} className="flex items-center gap-3">
          <Radio value={option} aria-label={option} />
          <span className="text-body-large">{option}</span>
        </div>
      ))}
    </RadioGroup>
  );
}
