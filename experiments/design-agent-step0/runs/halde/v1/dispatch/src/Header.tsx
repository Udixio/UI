import { Button } from '@udixio/ui-react';
import { iAdd } from '@udixio/icons-rounded-400/add';
import { SAMPLE_DATE, SAMPLE_TIME } from './data';
import { Mono } from './marks';

export interface Tally {
  label: string;
  count: number;
  /** Tallies that call for the dispatcher are solid; the rest are outlined. */
  urgent: boolean;
  href: string;
}

const TallyBox = ({ label, count, urgent, href }: Tally) => {
  const active = urgent && count > 0;
  return (
    <a
      href={href}
      className={`flex items-baseline gap-1.5 border px-2 py-0.5 outline-offset-2 focus-visible:outline-2 focus-visible:outline-primary ${
        active
          ? 'border-on-surface bg-on-surface text-surface'
          : 'border-on-surface hover:bg-surface-container-high'
      }`}
    >
      <Mono className="text-title-large">{count}</Mono>
      <span className="text-label-medium font-bold uppercase tracking-wider">
        {label}
      </span>
    </a>
  );
};

export const Header = ({ tallies }: { tallies: readonly Tally[] }) => (
  <header className="sticky top-0 z-10 border-b-2 border-on-surface bg-surface">
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2 lg:px-4">
      <div className="order-1 flex items-center gap-3 lg:order-none">
        <span className="bg-inverse-surface px-2 py-0.5 text-inverse-on-surface">
          <span className="text-headline-small">Halde</span>
        </span>
        <h1 className="text-title-large uppercase tracking-wider">Dispatch</h1>
      </div>
      <nav
        aria-label="Jump to a section"
        className="order-4 flex w-full flex-wrap gap-2 lg:order-none lg:ml-4 lg:w-auto"
      >
        {tallies.map((tally) => (
          <TallyBox key={tally.label} {...tally} />
        ))}
      </nav>
      <p className="order-3 flex items-baseline gap-2 lg:order-none lg:ml-auto">
        <span className="text-label-large uppercase tracking-wider text-on-surface-variant">
          {SAMPLE_DATE}
        </span>
        <Mono className="text-headline-small">{SAMPLE_TIME}</Mono>
      </p>
      <div className="order-2 ml-auto lg:order-none lg:ml-0">
        <Button
          label="New delivery"
          icon={iAdd}
          size="small"
          className={{ button: 'rounded-none' }}
          shapeFeedback="none"
          href="/new-delivery"
          onClick={(event) => event.preventDefault()}
        />
      </div>
    </div>
  </header>
);
