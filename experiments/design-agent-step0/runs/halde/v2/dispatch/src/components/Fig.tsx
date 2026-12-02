import type { ReactNode } from 'react';

/** A figure of the data (time, job number, count, zone letter): the monospaced face. */
export function Fig({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span className={`font-expressive ${className}`.trim()}>{children}</span>
  );
}
