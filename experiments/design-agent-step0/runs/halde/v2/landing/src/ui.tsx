import type { ReactNode } from 'react';
import { Button } from '@udixio/ui-react';

/** A visible, square, labelled stand-in for a fact the brief does not give. */
export function Placeholder({ label }: { label: string }) {
  return (
    <span className="font-expressive text-body-medium border-outline inline-block border border-dashed px-2 py-0.5">
      {label}
    </span>
  );
}

/** A section title sitting on a 2px rule. */
export function SectionTitle({
  id,
  children,
}: {
  id: string;
  children: ReactNode;
}) {
  return (
    <h2
      id={id}
      className="text-title-large border-on-surface border-t-2 pt-2 pb-2"
    >
      {children}
    </h2>
  );
}

/** A square, flat, static Udixio button. */
export function SquareButton({
  label,
  variant,
  href,
  onDark = false,
}: {
  label: string;
  variant: 'filled' | 'outlined';
  href?: string;
  onDark?: boolean;
}) {
  return (
    <Button
      label={label}
      variant={variant}
      size="small"
      shape="squared"
      shapeFeedback="none"
      href={href}
      stateColor={onDark ? 'inverse-surface' : undefined}
      className={{
        button: onDark
          ? 'rounded-none shadow-none bg-inverse-primary text-inverse-surface'
          : 'rounded-none shadow-none',
        stateLayer: 'rounded-none',
        touchTarget: 'rounded-none',
      }}
    />
  );
}
