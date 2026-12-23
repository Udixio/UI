import { useState, type FormEvent } from 'react';
import { Button, Radio, RadioGroup } from '@udixio/ui-react';

const options = [
  { value: 'home', label: 'At home' },
  { value: 'pickup', label: 'At a pickup point' },
];

export default function RadioGroupValidationReact() {
  const [delivery, setDelivery] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const invalid = submitted && !delivery;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted(true);
  };

  return (
    <form
      className="flex flex-col items-start gap-4"
      noValidate
      onSubmit={submit}
    >
      <p id="radio-react-delivery" className="text-title-medium">
        Delivery
      </p>
      <RadioGroup
        aria-labelledby="radio-react-delivery"
        aria-describedby="radio-react-delivery-description"
        name="delivery"
        value={delivery}
        required
        invalid={invalid}
        onValueChange={setDelivery}
      >
        {options.map(({ value, label }) => (
          <div key={value} className="flex items-center gap-3">
            <Radio id={`radio-react-${value}`} value={value} />
            <label htmlFor={`radio-react-${value}`}>{label}</label>
          </div>
        ))}
      </RadioGroup>
      <p
        id="radio-react-delivery-description"
        className={invalid ? 'text-error' : 'text-on-surface-variant'}
        aria-live="polite"
      >
        {invalid ? 'Choose a delivery.' : 'Required to continue.'}
      </p>
      <Button type="submit" label="Continue" />
    </form>
  );
}
