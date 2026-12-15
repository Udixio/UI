import { Button } from '@udixio/ui-react';
import type { MouseEventHandler } from 'react';

/** The brand's only two buttons: filled for the main action of a region, outlined for the rest. */
export interface SquareButtonProps {
  label: string;
  variant: 'filled' | 'outlined';
  size?: 'xSmall' | 'small' | 'medium';
  disabled?: boolean;
  onClick?: MouseEventHandler<HTMLButtonElement>;
  href?: string;
  /** Focus ring in the page ink instead of the button's own, for a button on a dark band. */
  ringOnInk?: boolean;
  'aria-label'?: string;
}

const SQUARE = {
  button: 'rounded-none',
  stateLayer: 'rounded-none',
} as const;

const SQUARE_RING_ON_INK = {
  ...SQUARE,
  button: 'rounded-none focus-visible:outline-on-surface',
} as const;

/** Udixio Button with the brand's square corners and no shape feedback. */
export function SquareButton({
  label,
  variant,
  size = 'small',
  disabled,
  onClick,
  href,
  ringOnInk = false,
  'aria-label': ariaLabel,
}: SquareButtonProps) {
  const shared = {
    label,
    variant,
    size,
    shape: 'squared',
    shapeFeedback: 'none',
    className: ringOnInk ? SQUARE_RING_ON_INK : SQUARE,
    'aria-label': ariaLabel,
  } as const;
  if (href !== undefined) return <Button {...shared} href={href} />;
  return <Button {...shared} disabled={disabled} onClick={onClick} />;
}
