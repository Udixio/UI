import { useState } from 'react';
import { Select } from '@udixio/ui-react';

const countries = [
  { value: 'be', label: 'Belgium' },
  { value: 'fr', label: 'France' },
  { value: 'it', label: 'Italy' },
  { value: 'jp', label: 'Japan' },
];

export default function SelectVariantsReact() {
  const [country, setCountry] = useState<string | null>('fr');

  return (
    <div className="grid w-full max-w-xl gap-4 sm:grid-cols-2">
      <Select
        label="Country"
        options={countries}
        value={country}
        onValueChange={setCountry}
      />
      <Select
        variant="outlined"
        label="Country"
        options={countries}
        value={country}
        onValueChange={setCountry}
      />
    </div>
  );
}
