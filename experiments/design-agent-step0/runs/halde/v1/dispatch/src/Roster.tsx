import { openJobsOf, stateLabel } from './board';
import { RIDERS, type Job, type RiderName } from './data';
import { Mono } from './marks';

interface RosterProps {
  jobs: readonly Job[];
  selected: RiderName | null;
  onSelect: (rider: RiderName | null) => void;
}

/**
 * The six riders, one box each with a name on it. Pressing a box shows that
 * rider's jobs only; pressing it again shows them all.
 */
export const Roster = ({ jobs, selected, onSelect }: RosterProps) => (
  <section aria-labelledby="roster-title" className="px-3 pt-3 lg:px-4">
    <h2
      id="roster-title"
      className="mb-1 text-label-small font-bold uppercase tracking-wider text-on-surface-variant"
    >
      Riders · open jobs
    </h2>
    <ul className="grid grid-cols-3 border-l border-t border-on-surface lg:grid-cols-6">
      {RIDERS.map((rider) => {
        const open = openJobsOf(jobs, rider.name);
        const total = jobs.filter((job) => job.rider === rider.name).length;
        const pressed = selected === rider.name;
        const out = rider.state === 'off' || rider.state === 'break';
        return (
          <li key={rider.name} className="contents">
            <button
              type="button"
              aria-pressed={pressed}
              disabled={total === 0}
              onClick={() => onSelect(pressed ? null : rider.name)}
              className={`flex flex-col gap-0.5 border-b border-r border-on-surface px-2 py-1.5 text-left outline-offset-2 focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed ${
                pressed
                  ? 'bg-inverse-surface text-inverse-on-surface'
                  : out
                    ? 'bg-surface-container text-on-surface-variant hover:bg-surface-container-high'
                    : 'bg-surface-container-lowest hover:bg-surface-container-high'
              }`}
            >
              <span className="flex items-baseline justify-between gap-2">
                <span className="text-title-medium">{rider.name}</span>
                <Mono className="text-headline-small">{open}</Mono>
              </span>
              <span className="text-body-small">
                {stateLabel(rider, open)}
              </span>
              <span className="text-label-small uppercase tracking-wider">
                {rider.bike} bike
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  </section>
);
