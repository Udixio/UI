import type { ReactNode } from 'react';
import { minutesLeft } from './board';
import type { Job, Service, Zone } from './data';

/** Figures (times, numbers, job ids) are set in the monospaced face so columns line up. */
export const Mono = ({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) => (
  <span className={`font-expressive! tabular-nums ${className}`}>{children}</span>
);

/** The zone, boxed like the corner of a waybill. */
export const ZoneBox = ({ zone }: { zone: Zone }) => (
  <span className="inline-flex size-6 items-center justify-center border border-on-surface">
    <Mono className="text-body-medium font-bold">{zone}</Mono>
    <span className="sr-only">Zone {zone}</span>
  </span>
);

/** Express is the one service that reads as a stamp; standard is plain text. */
export const ServiceTag = ({ service }: { service: Service }) =>
  service === 'Express' ? (
    <span className="inline-block bg-on-surface px-1 text-label-small font-bold uppercase tracking-wider text-surface">
      Express
    </span>
  ) : (
    <span className="text-label-small uppercase tracking-wider text-on-surface-variant">
      Standard
    </span>
  );

export const formatLeft = (minutes: number): string =>
  minutes < 0 ? `−${Math.abs(minutes)}` : String(minutes);

/** Minutes left to deliver. A late job is a solid red box; a delivered job has none. */
export const TimeLeft = ({ job }: { job: Job }) => {
  if (job.status === 'delivered') {
    return <span className="text-on-surface-variant">—</span>;
  }
  const minutes = minutesLeft(job);
  const late = minutes < 0;
  return (
    <span
      className={
        late
          ? 'inline-block bg-error-container px-1.5 py-0.5 text-on-error-container'
          : undefined
      }
    >
      <Mono className="text-body-medium font-bold">
        <span aria-hidden="true">{formatLeft(minutes)}</span>
      </Mono>
      <span className="sr-only">
        {Math.abs(minutes)} min {late ? 'late' : 'left'}
      </span>
    </span>
  );
};

export const statusLabel = (job: Job): string => {
  switch (job.status) {
    case 'unassigned':
      return 'Unassigned';
    case 'assigned':
      return 'Assigned';
    case 'picked-up':
      return job.late ? 'Picked up, late' : 'Picked up';
    case 'delivered':
      return `Delivered ${job.deliveredAt}`;
    case 'problem':
      return 'Problem';
  }
};
