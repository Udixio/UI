import type { ReactNode } from 'react';

interface Props {
  number: number;
  /** Id of the heading, so the control inside can point at it. */
  id: string;
  title: string;
  hint: string;
  children: ReactNode;
}

/** One question of the form: a number, a handwritten title, a hint, the control. */
export function Step({ number, id, title, hint, children }: Props) {
  return (
    <section className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-4">
      <span
        aria-hidden="true"
        className="text-title-medium bg-primary-container text-on-primary-container grid size-10 place-items-center rounded-full"
      >
        {number}
      </span>
      <div>
        <h2 id={id} className="text-headline-small text-on-surface">
          {title}
        </h2>
        <p className="text-body-medium text-on-surface-variant">{hint}</p>
      </div>
      <div className="col-span-2 sm:col-span-1 sm:col-start-2">{children}</div>
    </section>
  );
}
