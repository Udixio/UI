import type { Job } from '../data';

/** The street addresses of a selected job. */
export function JobAddresses({ job }: { job: Job }) {
  return (
    <p className="flex flex-wrap gap-x-6 gap-y-0.5 text-body-medium">
      <span>
        <span className="font-medium">Pickup</span> {job.pickup.street}
      </span>
      <span>
        <span className="font-medium">Drop-off</span> {job.dropoff.street}
      </span>
    </p>
  );
}
