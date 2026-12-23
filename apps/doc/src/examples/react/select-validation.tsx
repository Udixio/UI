import { useState, type FormEvent } from 'react';
import { Button, Select } from '@udixio/ui-react';

const sizes = [
  { value: 's', label: 'Small' },
  { value: 'm', label: 'Medium' },
  { value: 'l', label: 'Large' },
];

export default function SelectValidationReact() {
  const [size, setSize] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted(true);
  };

  return (
    <form
      className="flex w-full max-w-xs flex-col items-start gap-4"
      noValidate
      onSubmit={submit}
    >
      <Select
        className="w-full"
        variant="outlined"
        label="Size"
        name="size"
        options={sizes}
        value={size}
        required
        supportingText="Required to continue."
        errorText={submitted && !size ? 'Choose a size.' : null}
        onValueChange={setSize}
      />
      <Button type="submit" label="Add to the cart" />
    </form>
  );
}
