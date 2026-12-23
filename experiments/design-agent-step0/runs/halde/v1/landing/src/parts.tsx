import type { ReactNode } from 'react';

/** Monospaced, column-aligned figure: times, prices, limits. */
export function Fig({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span className={`font-expressive tabular-nums ${className}`}>
      {children}
    </span>
  );
}

/** Numbered section bar, like the numbered fields of a waybill. */
export function SectionHead({
  id,
  n,
  title,
  aside,
}: {
  id: string;
  n: string;
  title: string;
  aside?: ReactNode;
}) {
  return (
    <header className="flex items-stretch border-y-2 border-on-surface bg-inverse-surface text-inverse-on-surface">
      <span className="font-expressive text-title-large flex items-center border-r-2 border-inverse-on-surface px-3">
        {n}
      </span>
      <h2
        id={id}
        className="text-headline-small flex-1 px-3 py-2 lg:text-headline-medium"
      >
        {title}
      </h2>
      {aside ? (
        <p className="text-label-large hidden items-center px-3 lg:flex">
          {aside}
        </p>
      ) : null}
    </header>
  );
}

/** Visible stand-in for material the client does not have yet. */
export function Placeholder({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`font-expressive text-label-large border border-dashed border-on-surface px-1.5 py-0.5 ${className}`}
    >
      {children}
    </span>
  );
}

export const FOCUS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';
