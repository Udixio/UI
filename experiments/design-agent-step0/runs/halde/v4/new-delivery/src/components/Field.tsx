import { TextField } from '@udixio/ui-react';

/** An outlined, square text field. Figures (times, phone numbers) are set in the monospaced face. */
export function Field({
  id,
  label,
  value,
  onChange,
  error,
  figure = false,
  mask,
  multiline = false,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  figure?: boolean;
  mask?: (raw: string) => string;
  multiline?: boolean;
}) {
  return (
    <TextField
      id={id}
      name={id}
      label={label}
      variant="outlined"
      value={value}
      onChange={onChange}
      errorText={error}
      mask={mask}
      multiline={multiline}
      className={{
        textField: 'w-full rounded-none',
        content: 'rounded-none',
        stateLayer: 'rounded-none',
        activeIndicator: 'rounded-none',
        input: figure ? 'font-expressive' : '',
      }}
    />
  );
}
