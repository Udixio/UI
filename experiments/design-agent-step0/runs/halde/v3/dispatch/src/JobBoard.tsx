import { Fragment } from 'react';
import type { Job } from './data';
import { endsGroup, sortJobs } from './board';
import { StateBox } from './StateBox';
import { JobAddresses, RecordDetail } from './JobDetail';

type Props = {
  jobs: readonly Job[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onAssign: () => void;
};

const SELECT_RULE = 'border-l-primary';

function rowTone(job: Job): string {
  if (job.state.kind === 'late' || job.state.kind === 'problem') {
    return 'bg-error-container text-on-error-container hover:bg-error-container/70';
  }
  if (job.state.kind === 'delivered') {
    return 'text-on-surface-variant hover:bg-on-surface/[0.06]';
  }
  return 'hover:bg-on-surface/[0.06]';
}

const th = 'border-b-2 border-b-on-surface px-2 py-1.5 text-label-medium font-medium uppercase';

/** The board as a ruled timetable at desktop width, as two-line records on a phone. */
export function JobBoard({ jobs, selectedId, onSelect, onAssign }: Props) {
  const sorted = sortJobs(jobs);
  return (
    <>
      <table className="hidden w-full border-separate border-spacing-0 xl:table">
        <caption className="sr-only">Jobs of the day</caption>
        <thead>
          <tr className="text-left">
            <th scope="col" className={`${th} border-l-2 border-l-transparent`}>Job</th>
            <th scope="col" className={th}>State</th>
            <th scope="col" className={th}>Service</th>
            <th scope="col" className={th}>Load</th>
            <th scope="col" className={`${th} text-right`}>Zone</th>
            <th scope="col" className={`${th} text-right`}>Ready from</th>
            <th scope="col" className={`${th} text-right`}>Deliver by</th>
            <th scope="col" className={th}>Pickup</th>
            <th scope="col" className={th}>Drop-off</th>
            <th scope="col" className={th}>Rider</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((job, i) => {
            const selected = job.id === selectedId;
            const rule = endsGroup(sorted, i) && !selected
              ? 'border-b-outline'
              : 'border-b-outline-variant';
            const cell = `border-b px-2 py-1.5 ${selected ? 'border-b-transparent' : rule}`;
            return (
              <Fragment key={job.id}>
                <tr
                  className={`cursor-pointer text-body-medium ${rowTone(job)}`}
                  onClick={() => onSelect(job.id)}
                >
                  <td
                    className={`border-b border-l-2 border-r border-r-outline bg-surface-container-lowest p-0 text-on-surface ${selected ? SELECT_RULE : 'border-l-transparent'} ${selected ? 'border-b-transparent' : rule}`}
                  >
                    <button
                      type="button"
                      aria-pressed={selected}
                      className="w-full cursor-pointer px-2 py-1.5 text-left font-expressive font-bold focus-visible:outline-2 focus-visible:outline-primary"
                    >
                      {job.id}
                    </button>
                  </td>
                  <td className={cell}>
                    <StateBox job={job} />
                  </td>
                  <td className={cell}>{job.service}</td>
                  <td className={cell}>{job.load}</td>
                  <td className={`${cell} text-right font-expressive`}>{job.zone}</td>
                  <td className={`${cell} text-right font-expressive`}>{job.readyFrom}</td>
                  <td className={`${cell} text-right font-expressive font-bold`}>{job.deliverBy}</td>
                  <td className={cell}>{job.pickup.name}</td>
                  <td className={cell}>{job.dropOff.name}</td>
                  <td className={cell}>{job.rider ?? 'None'}</td>
                </tr>
                {selected && (
                  <tr className="text-body-medium">
                    <td
                      colSpan={10}
                      className={`border-b border-l-2 bg-surface-container-lowest px-2 py-1.5 ${SELECT_RULE} ${endsGroup(sorted, i) ? 'border-b-outline' : 'border-b-outline-variant'}`}
                    >
                      <JobAddresses job={job} />
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>

      <ul className="xl:hidden" aria-label="Jobs of the day">
        {sorted.map((job, i) => {
          const selected = job.id === selectedId;
          return (
            <li
              key={job.id}
              className={`border-b ${endsGroup(sorted, i) ? 'border-b-outline' : 'border-b-outline-variant'}`}
            >
              <button
                type="button"
                aria-pressed={selected}
                onClick={() => onSelect(job.id)}
                className={`flex w-full cursor-pointer flex-col gap-1 border-l-2 px-3 py-2 text-left text-body-medium focus-visible:outline-2 focus-visible:outline-primary ${selected ? SELECT_RULE : 'border-l-transparent'} ${rowTone(job)}`}
              >
                <span className="flex items-center gap-2">
                  <span className="border border-outline bg-surface-container-lowest px-1.5 py-0.5 font-expressive font-bold text-on-surface">
                    {job.id}
                  </span>
                  <StateBox job={job} />
                  <span className="ml-auto">
                    by <span className="font-expressive font-bold">{job.deliverBy}</span>
                  </span>
                </span>
                <span className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0">
                    {job.pickup.name} to {job.dropOff.name}
                  </span>
                  <span className="shrink-0 font-bold">{job.rider ?? 'No rider'}</span>
                </span>
              </button>
              {selected && <RecordDetail job={job} onAssign={onAssign} />}
            </li>
          );
        })}
      </ul>
    </>
  );
}
