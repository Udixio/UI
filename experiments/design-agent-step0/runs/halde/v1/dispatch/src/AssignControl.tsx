import { Button, Chip } from '@udixio/ui-react';
import { eligibleRiders, openJobsOf } from './board';
import type { Job, RiderName } from './data';
import { RIDERS } from './data';

interface AssignControlProps {
  job: Job;
  jobs: readonly Job[];
  onAssign: (id: string, rider: RiderName | null) => void;
}

/** Square corners everywhere: the components drop their default rounding, state layer included. */
const SQUARE_CHIP = { chip: 'rounded-none', stateLayer: 'rounded-none' };
const SQUARE_BUTTON = { button: 'rounded-none' };

/**
 * The rider cell. An unassigned job lists the riders who can take it, least
 * loaded first, one press each. An assigned job names its rider and, until it
 * is picked up, can be handed back.
 */
export const AssignControl = ({ job, jobs, onAssign }: AssignControlProps) => {
  if (job.status === 'unassigned') {
    const riders = eligibleRiders(job, jobs);
    return (
      <div className="flex flex-col gap-1">
        <span className="text-label-small uppercase tracking-wider text-on-surface-variant">
          Assign · rider, open jobs
        </span>
        <div className="flex flex-wrap gap-1">
          {riders.map((rider) => (
            <Chip
              key={rider.name}
              className={SQUARE_CHIP}
              label={
                rider.state === 'break'
                  ? `${rider.name} · ${openJobsOf(jobs, rider.name)} · back ${rider.breakUntil}`
                  : `${rider.name} · ${openJobsOf(jobs, rider.name)}`
              }
              onClick={() => onAssign(job.id, rider.name)}
            />
          ))}
        </div>
        {job.load === 'Cargo' && (
          <span className="text-body-small text-on-surface-variant">
            Cargo load: cargo bikes only.
          </span>
        )}
      </div>
    );
  }

  const rider = RIDERS.find((candidate) => candidate.name === job.rider);
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="flex flex-col">
        <span className="text-title-small">{job.rider}</span>
        <span className="text-label-small uppercase tracking-wider text-on-surface-variant">
          {rider?.bike} bike
        </span>
      </span>
      {job.status === 'assigned' && (
        <Button
          label="Unassign"
          aria-label={`Unassign ${job.id} from ${job.rider}`}
          variant="text"
          size="xSmall"
          className={SQUARE_BUTTON}
          shapeFeedback="none"
          onClick={() => onAssign(job.id, null)}
        />
      )}
    </div>
  );
};
