import type { Job } from '../data';
import { isAssignable } from '../board';
import { Fig } from './Fig';
import { JobAddresses } from './JobAddresses';
import { SquareButton } from './SquareButton';
import { StateBox } from './StateBox';
import { jobTone } from './job-tone';

export interface JobListProps {
  jobs: readonly Job[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

/** The job board for phones: each job is two ruled lines, never a card. */
export function JobList({ jobs, selectedId, onSelect }: JobListProps) {
  return (
    <ul
      aria-label="Jobs, grouped by urgency and sorted by deliver by time"
      className="lg:hidden"
    >
      {jobs.map((job) => {
        const selected = job.id === selectedId;
        return (
          <li
            key={job.id}
            onClick={() => onSelect(job.id)}
            className={`cursor-pointer border-b border-l-2 border-outline-variant ${
              selected ? 'border-l-primary' : 'border-l-transparent'
            } ${jobTone(job, selected)}`}
          >
            <div className="flex items-start gap-2 px-3 pt-2">
              <button
                type="button"
                aria-pressed={selected}
                aria-label={`Select job ${job.id}`}
                className="cursor-pointer font-expressive font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
              >
                {job.id}
              </button>
              <StateBox job={job} />
              <span className="ml-auto flex items-baseline gap-1 whitespace-nowrap text-body-medium">
                <span>By</span>
                <Fig className="font-bold">{job.deliverBy}</Fig>
              </span>
            </div>
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 px-3 pb-2 pt-1 text-body-medium">
              <span>{job.service}</span>
              <span>{job.load}</span>
              <span>
                Zone <Fig>{job.zone}</Fig>
              </span>
              <span>
                Ready <Fig>{job.readyFrom}</Fig>
              </span>
              <span className="basis-full" />
              <span>
                Pickup{' '}
                <span className="font-medium">{job.pickup.business}</span>
              </span>
              <span>
                Drop-off{' '}
                <span className="font-medium">{job.dropoff.business}</span>
              </span>
              <span>
                Rider <span className="font-medium">{job.rider ?? 'None'}</span>
              </span>
            </div>
            {selected ? (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant px-3 py-2">
                <JobAddresses job={job} />
                {isAssignable(job) ? (
                  <SquareButton
                    label="Go to riders"
                    variant="outlined"
                    size="xSmall"
                    href="#riders"
                  />
                ) : null}
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
