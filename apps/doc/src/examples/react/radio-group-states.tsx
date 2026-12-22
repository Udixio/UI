import { useState } from 'react';
import { Radio, RadioGroup } from '@udixio/ui-react';

const options = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'Same as the system' },
  { value: 'schedule', label: 'On a schedule', disabled: true },
];

export default function RadioGroupStatesReact() {
  const [theme, setTheme] = useState('light');

  return (
    <RadioGroup aria-label="Theme" value={theme} onValueChange={setTheme}>
      {options.map(({ value, label, disabled }) => (
        <div key={value} className="flex items-center gap-3">
          <Radio
            id={`radio-react-${value}`}
            value={value}
            disabled={disabled}
          />
          <label htmlFor={`radio-react-${value}`}>{label}</label>
        </div>
      ))}
    </RadioGroup>
  );
}
