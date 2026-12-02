import type { ReactNode } from 'react';
import { Button, Chip, TextField } from '@udixio/ui-react';

/** A numbered, boxed section of the waybill. */
export function WaybillBox({
  number,
  title,
  children,
}: {
  number: number;
  title: string;
  children: ReactNode;
}) {
  const headingId = `box-${number}-title`;
  return (
    <section
      aria-labelledby={headingId}
      className="relative border border-outline bg-surface-container-lowest"
    >
      <span
        aria-hidden="true"
        className="absolute -left-px -top-px flex h-7 w-7 items-center justify-center border border-outline bg-surface font-expressive text-label-large font-bold text-on-surface"
      >
        {number}
      </span>
      <h2
        id={headingId}
        className="flex h-7 items-center pl-9 text-title-small text-on-surface"
      >
        {title}
      </h2>
      <div className="flex flex-col gap-3 px-3 pb-3 pt-2">{children}</div>
    </section>
  );
}

type FieldProps = {
  label: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
  errorText?: string;
  /** Figures (times, phone numbers) are set in the monospaced face. */
  mono?: boolean;
  type?: 'text' | 'tel';
  mask?: (raw: string) => string;
  multiline?: boolean;
};

/** An outlined, square TextField with the brand's classes. */
export function Field({ mono, ...props }: FieldProps) {
  return (
    <TextField
      variant="outlined"
      className={{
        content: 'h-12 rounded-none bg-surface-container-lowest',
        stateLayer: 'rounded-none',
        activeIndicator: 'rounded-none',
        input: mono ? 'py-2 font-expressive' : 'py-2',
      }}
      {...props}
    />
  );
}

export type Choice<T extends string> = {
  value: T;
  label: string;
  disabled?: boolean;
  /** The label holds figures: it is set in the monospaced face. */
  mono?: boolean;
};

/** A row of square chips with exactly one selected. */
export function ChoiceRow<T extends string>({
  label,
  choices,
  value,
  onChange,
}: {
  label: string;
  choices: Choice<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {choices.map((choice) => (
        <Chip
          key={choice.value}
          type="button"
          variant="outlined"
          label={choice.label}
          selected={value === choice.value}
          disabled={choice.disabled}
          onSelectedChange={(selected) => {
            if (selected) onChange(choice.value);
          }}
          className={({ isSelected, disabled }) => ({
            chip: [
              'min-h-10 rounded-none border pl-3 lg:min-h-8',
              disabled
                ? 'border-outline-variant bg-surface-container-lowest text-on-surface-variant'
                : isSelected
                  ? 'border-primary bg-primary text-on-primary'
                  : 'border-outline bg-surface-container-lowest text-on-surface',
            ].join(' '),
            stateLayer: 'rounded-none',
            // The selected check icon is not used: the fill and the word say it.
            leadingIcon: 'hidden!',
            label: choice.mono ? 'font-expressive' : '',
          })}
        />
      ))}
    </div>
  );
}

/** A plain sentence under a field or a row. */
export function Line({ children }: { children: ReactNode }) {
  return <p className="text-body-medium text-on-surface-variant">{children}</p>;
}

export function SquareButton({
  label,
  variant,
  size,
  type,
  onClick,
  className,
  inverse,
}: {
  label: string;
  variant: 'filled' | 'outlined';
  size: 'small' | 'medium' | 'large';
  type?: 'button' | 'submit';
  onClick?: () => void;
  className?: string;
  /** Drawn on the black band. */
  inverse?: boolean;
}) {
  return (
    <Button
      label={label}
      variant={variant}
      size={size}
      shape="squared"
      shapeFeedback="none"
      type={type}
      onClick={onClick}
      stateColor={inverse ? 'inverse-on-surface' : undefined}
      className={{
        button: [
          'rounded-none',
          variant === 'outlined'
            ? inverse
              ? 'border-inverse-on-surface text-inverse-on-surface'
              : 'border-outline text-on-surface'
            : '',
          className ?? '',
        ].join(' '),
        stateLayer: 'rounded-none',
      }}
    />
  );
}
