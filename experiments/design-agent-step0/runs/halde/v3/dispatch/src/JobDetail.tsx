import { Button } from '@udixio/ui-react';
import type { Job } from './data';
import { takesRider } from './board';
import { flatButton, flatButtonParts } from './flat';

/** The street addresses of the selected job, on a line under its row. */
export function JobAddresses({ job }: { job: Job }) {
  return (
    <p className="flex flex-wrap gap-x-6 gap-y-1">
      <span>
        <span className="font-bold">Pickup</span> {job.pickup.name},{' '}
        {job.pickup.address}
      </span>
      <span>
        <span className="font-bold">Drop-off</span> {job.dropOff.name},{' '}
        {job.dropOff.address}
      </span>
    </p>
  );
}

/** The record's remaining facts, which the phone layout has no column for. */
export function JobFacts({ job }: { job: Job }) {
  return (
    <p>
      {job.service}, {job.load.toLowerCase()}. Zone {job.zone}. Ready from{' '}
      {job.readyFrom}, deliver by {job.deliverBy}.
    </p>
  );
}

/** Detail of a selected record at phone width, with the way to the riders. */
export function RecordDetail({
  job,
  onAssign,
}: {
  job: Job;
  onAssign: () => void;
}) {
  return (
    <div className="flex flex-col items-start gap-2 border-l-2 border-primary bg-surface-container-lowest px-3 py-2 text-body-medium">
      <JobAddresses job={job} />
      <JobFacts job={job} />
      {takesRider(job) && (
        <Button
          label="Assign"
          variant="outlined"
          {...flatButton}
          className={flatButtonParts}
          onClick={onAssign}
        />
      )}
    </div>
  );
}
