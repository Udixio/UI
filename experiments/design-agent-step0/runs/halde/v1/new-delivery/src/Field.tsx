import { TextField, type TextFieldProps } from '@udixio/ui-react';

type FieldProps = {
  label: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hint?: string;
  /** Sets the value in the monospaced face, for times and phone numbers. */
  figures?: boolean;
  type?: 'text' | 'tel';
  mask?: (raw: string) => string;
  multiline?: boolean;
  autoComplete?: string;
};

/** Square, ruled variant of the TextField used by every field of the form. */
const fieldClasses = (figures: boolean | undefined, multiline: boolean | undefined) => ({
  textField: 'w-full',
  content: multiline ? 'rounded-none' : 'h-12 rounded-none',
  input: figures ? 'py-3 font-expressive' : 'py-3',
});

export function Field({
  label,
  name,
  value,
  onChange,
  error,
  hint,
  figures,
  type = 'text',
  mask,
  multiline,
  autoComplete = 'off',
}: FieldProps) {
  return (
    <TextField
      variant="outlined"
      label={label}
      name={name}
      type={type}
      value={value}
      onChange={onChange}
      errorText={error}
      supportingText={hint}
      mask={mask}
      multiline={multiline}
      autoComplete={autoComplete}
      className={fieldClasses(figures, multiline)}
    />
  );
}

type SelectFieldProps = {
  label: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
  options: NonNullable<TextFieldProps['options']>;
  hint?: string;
};

export function SelectField({
  label,
  name,
  value,
  onChange,
  options,
  hint,
}: SelectFieldProps) {
  return (
    <TextField
      variant="outlined"
      label={label}
      name={name}
      type="select"
      value={value}
      onChange={onChange}
      options={options}
      supportingText={hint}
      className={fieldClasses(false, false)}
    />
  );
}
