import type { ReactNode } from 'react';
import { AssignControl } from './AssignControl';
import type { Job, RiderName } from './data';
import { Mono, ServiceTag, TimeLeft, ZoneBox, statusLabel } from './marks';

export interface JobViewProps {
  job: Job;
  jobs: readonly Job[];
  onAssign: (id: string, rider: RiderName | null) => void;
}

/** The left bar of a job: amber when it needs a rider, red when it is late or in trouble. */
const barClass = (job: Job): string => {
  if (job.status === 'problem' || job.late) return 'border-l-error-container';
  if (job.status === 'unassigned') return 'border-l-tertiary-container';
  return 'border-l-transparent';
};

const surfaceClass = (job: Job): string => {
  if (job.status === 'delivered') return 'bg-surface text-on-surface-variant';
  if (job.status === 'unassigned' || job.status === 'problem' || job.late) {
    return 'bg-surface-container-lowest';
  }
  return 'bg-surface';
};

const Note = ({ job, className }: { job: Job; className: string }) =>
  job.problem ? (
    <div
      className={`flex items-center gap-2 bg-error-container px-2 py-1 text-on-error-container ${className}`}
    >
      <span className="text-label-small font-bold uppercase tracking-wider">
        Problem
      </span>
      <span className="text-body-medium">{job.problem}</span>
    </div>
  ) : null;

const Place = ({ name, address }: { name: string; address: string }) => (
  <span className="flex flex-col">
    <span className="text-title-small">{name}</span>
    <span className="text-body-small text-on-surface-variant">{address}</span>
  </span>
);

/** The shared column template of the desktop table: its header row uses it too. */
export const ROW_GRID =
  'grid grid-cols-[7.5rem_5.5rem_1.5rem_minmax(0,1fr)_minmax(0,1fr)_3rem_3rem_4rem_14rem] items-center gap-x-3 xl:grid-cols-[7.5rem_5.5rem_1.5rem_minmax(0,1fr)_minmax(0,1fr)_3rem_3rem_4rem_17.5rem]';

/** One job as a line of the timetable, from the desktop width up. */
export const JobRow = ({ job, jobs, onAssign }: JobViewProps) => (
  <div
    role="rowgroup"
    className={`border-b border-l-4 border-b-outline-variant ${barClass(job)} ${surfaceClass(job)}`}
  >
    <div role="row" className={`${ROW_GRID} px-2 py-2`}>
      <div role="cell" className="flex flex-col">
        <Mono className="text-body-medium font-bold">{job.id}</Mono>
        <span className="text-label-small uppercase tracking-wider text-on-surface-variant">
          {statusLabel(job)}
        </span>
      </div>
      <div role="cell" className="flex flex-col items-start gap-0.5">
        <ServiceTag service={job.service} />
        <span className="text-body-small">{job.load}</span>
      </div>
      <div role="cell">
        <ZoneBox zone={job.zone} />
      </div>
      <div role="cell">
        <Place {...job.pickup} />
      </div>
      <div role="cell">
        <Place {...job.dropoff} />
      </div>
      <div role="cell">
        <Mono className="text-body-medium">{job.readyFrom}</Mono>
      </div>
      <div role="cell">
        <Mono className="text-body-medium font-bold">{job.deliverBy}</Mono>
      </div>
      <div role="cell">
        <TimeLeft job={job} />
      </div>
      <div role="cell">
        <AssignControl job={job} jobs={jobs} onAssign={onAssign} />
      </div>
    </div>
    <Note job={job} className="mx-2 mb-2" />
  </div>
);

const Field = ({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) => (
  <div className="flex flex-col gap-0.5">
    <span className="text-label-small uppercase tracking-wider text-on-surface-variant">
      {label}
    </span>
    {children}
  </div>
);

/** One job as a waybill, below the desktop width: boxed, ruled, the number in the corner. */
export const JobCard = ({ job, jobs, onAssign }: JobViewProps) => (
  <article
    aria-label={job.id}
    className={`border border-l-4 border-on-surface ${barClass(job)} ${surfaceClass(job)}`}
  >
    <header className="flex items-center gap-3 border-b border-outline-variant px-2 py-1.5">
      <Mono className="text-title-large font-bold">{job.id}</Mono>
      <span className="flex flex-col items-start gap-0.5">
        <ServiceTag service={job.service} />
        <span className="text-body-small">{job.load}</span>
      </span>
      <span className="ml-auto flex items-center gap-2">
        <span className="text-label-small uppercase tracking-wider text-on-surface-variant">
          {statusLabel(job)}
        </span>
        <ZoneBox zone={job.zone} />
      </span>
    </header>
    <div className="grid grid-cols-2 gap-x-3 gap-y-2 border-b border-outline-variant px-2 py-2">
      <Field label="Pickup">
        <Place {...job.pickup} />
      </Field>
      <Field label="Drop-off">
        <Place {...job.dropoff} />
      </Field>
    </div>
    <div className="grid grid-cols-3 gap-x-3 border-b border-outline-variant px-2 py-2">
      <Field label="Ready">
        <Mono className="text-body-large">{job.readyFrom}</Mono>
      </Field>
      <Field label="Deliver by">
        <Mono className="text-body-large font-bold">{job.deliverBy}</Mono>
      </Field>
      <Field label="Min left">
        <span className="text-body-large">
          <TimeLeft job={job} />
        </span>
      </Field>
    </div>
    <Note job={job} className="border-b border-outline-variant" />
    <div className="px-2 py-2">
      <AssignControl job={job} jobs={jobs} onAssign={onAssign} />
    </div>
  </article>
);
