import type { ReactNode } from 'react';

/** One numbered box of the waybill. */
export function Box({ number, title, children }: { number: number; title: string; children: ReactNode }) {
  const titleId = `box-${number}-title`;
  return (
    <section aria-labelledby={titleId} className="border border-outline bg-surface-container-lowest">
      <div className="flex items-stretch border-b border-outline">
        <span className="grid w-8 shrink-0 place-items-center border-r border-outline font-expressive text-label-large font-bold">
          {number}
        </span>
        <h2 id={titleId} className="px-3 py-1.5 text-title-small">
          {title}
        </h2>
      </div>
      <div className="flex flex-col gap-3 p-3">{children}</div>
    </section>
  );
}
