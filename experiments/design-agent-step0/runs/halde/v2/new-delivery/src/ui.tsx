import { Chip, TextField } from '@udixio/ui-react';
import type { ReactNode } from 'react';

export const cx = (...parts: (string | false | null | undefined)[]): string =>
  parts.filter(Boolean).join(' ');

/** One numbered box of the waybill: number in the top left corner, a ruled title strip. */
export function Box({
  n,
  title,
  className,
  children,
}: {
  n: number;
  title: string;
  className?: string;
  children: ReactNode;
}) {
  const id = `box-${n}`;
  return (
    <section
      aria-labelledby={id}
      className={cx('flex flex-col bg-surface-container-lowest', className)}
    >
      <header className="flex items-stretch border-b border-outline">
        <span
          aria-hidden="true"
          className="flex min-w-9 items-center justify-center border-r border-outline px-2 font-expressive text-title-medium"
        >
          {n}
        </span>
        <h2 id={id} className="px-3 py-1.5 text-title-medium">
          {title}
        </h2>
      </header>
      <div className="flex flex-1 flex-col gap-3 p-3">{children}</div>
    </section>
  );
}

/** A choose-one option: a square chip, filled with the primary colour when it is the one. */
export function Choice({
  label,
  selected,
  onSelect,
  disabled,
  mono,
}: {
  label: string;
  selected: boolean;
  onSelect: () => void;
  disabled?: boolean;
  mono?: boolean;
}) {
  return (
    <Chip
      type="button"
      label={label}
      selected={selected}
      disabled={disabled}
      onSelectedChange={(next) => {
        if (next) onSelect();
      }}
      className={{
        chip: cx(
          'rounded-none shadow-none',
          selected
            ? 'border-primary bg-primary text-on-primary'
            : 'border-outline bg-surface-container-lowest text-on-surface',
        ),
        label: cx(selected ? 'text-on-primary' : 'text-on-surface', mono && 'font-expressive'),
        leadingIcon: selected ? 'text-on-primary' : 'text-primary',
        stateLayer: 'rounded-none',
      }}
    />
  );
}

export function ChoiceRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {children}
    </div>
  );
}

/** An outlined text field with square corners. */
export function Field({
  label,
  name,
  value,
  onChange,
  error,
  mono,
  multiline,
  supportingText,
  mask,
}: {
  label: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  mono?: boolean;
  multiline?: boolean;
  supportingText?: string;
  mask?: (raw: string) => string;
}) {
  return (
    <TextField
      variant="outlined"
      label={label}
      name={name}
      value={value}
      onChange={onChange}
      errorText={error}
      supportingText={supportingText}
      multiline={multiline}
      mask={mask}
      autoComplete="off"
      className={{
        textField: 'w-full',
        content: 'rounded-none',
        stateLayer: 'rounded-none',
        input: mono ? 'font-expressive' : '',
      }}
    />
  );
}

/** A ruled line of a definition list: the word at the left, the figure flush right. */
export function Row({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-t border-outline-variant py-1.5 first:border-t-0">
      <dt className="text-body-medium text-on-surface-variant">{term}</dt>
      <dd className="text-right text-body-large">{children}</dd>
    </div>
  );
}
