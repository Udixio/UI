import { useId, type ReactNode } from 'react';

type SectionProps = {
  number: string;
  title: string;
  action?: ReactNode;
  children: ReactNode;
};

/** A ruled box of the waybill: a numbered header strip over its fields. */
export function Section({ number, title, action, children }: SectionProps) {
  const headingId = useId();
  return (
    <section
      aria-labelledby={headingId}
      className="border border-on-surface bg-surface"
    >
      <header className="flex min-h-10 items-center justify-between gap-3 border-b border-on-surface bg-surface-container-high pl-3">
        <h2
          id={headingId}
          className="flex items-baseline gap-2 text-title-medium uppercase"
        >
          <span className="font-expressive">{number}</span>
          {title}
        </h2>
        {action}
      </header>
      <div className="flex flex-col gap-3 p-3">{children}</div>
    </section>
  );
}
