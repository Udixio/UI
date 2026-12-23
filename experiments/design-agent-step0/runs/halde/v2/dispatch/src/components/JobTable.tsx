import { Fragment } from 'react';
import { groupOf } from '../board';
import type { Job } from '../data';
import { Fig } from './Fig';
import { JobAddresses } from './JobAddresses';
import { StateBox } from './StateBox';
import { jobTone } from './job-tone';

interface Column {
  label: string;
  /** Figures sit flush right, text flush left. */
  align: 'left' | 'right';
}

const COLUMNS: readonly Column[] = [
  { label: 'Job', align: 'right' },
  { label: 'State', align: 'left' },
  { label: 'Service', align: 'left' },
  { label: 'Load', align: 'left' },
  { label: 'Zone', align: 'right' },
  { label: 'Ready from', align: 'right' },
  { label: 'Deliver by', align: 'right' },
  { label: 'Pickup', align: 'left' },
  { label: 'Drop-off', align: 'left' },
  { label: 'Rider', align: 'left' },
];

const CELL = 'px-2 py-1.5 align-middle';

export interface JobTableProps {
  jobs: readonly Job[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

/** The job board for wide screens: one ruled line per job, figures aligned. */
export function JobTable({ jobs, selectedId, onSelect }: JobTableProps) {
  return (
    <table className="hidden w-full border-collapse text-left text-body-medium lg:table">
      <caption className="sr-only">
        Jobs, grouped by urgency and sorted by deliver by time
      </caption>
      <thead>
        <tr className="border-b-2 border-on-surface">
          {COLUMNS.map(({ label, align }, index) => (
            <th
              key={label}
              scope="col"
              className={`px-2 py-2 text-label-medium uppercase whitespace-nowrap ${
                align === 'right' ? 'text-right' : 'text-left'
              } ${index === 0 ? 'border-l-2 border-l-transparent pl-6' : ''}`}
            >
              {label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {jobs.map((job, index) => {
          const selected = job.id === selectedId;
          const next = jobs[index + 1];
          const endsGroup =
            next !== undefined && groupOf(next) !== groupOf(job);
          const rule = endsGroup
            ? 'border-b-2 border-outline'
            : 'border-b border-outline-variant';
          const tone = jobTone(job, selected);
          return (
            <Fragment key={job.id}>
              <tr
                className={`cursor-pointer ${tone}`}
                onClick={() => onSelect(job.id)}
              >
                <td
                  className={`${CELL} ${selected ? '' : rule} border-l-2 pl-6 text-right ${
                    selected ? 'border-l-primary' : 'border-l-transparent'
                  }`}
                >
                  <button
                    type="button"
                    aria-pressed={selected}
                    aria-label={`Select job ${job.id}`}
                    className="cursor-pointer font-expressive font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
                  >
                    {job.id}
                  </button>
                </td>
                <td className={`${CELL} ${selected ? '' : rule}`}>
                  <StateBox job={job} />
                </td>
                <td className={`${CELL} ${selected ? '' : rule}`}>
                  {job.service}
                </td>
                <td className={`${CELL} ${selected ? '' : rule}`}>
                  {job.load}
                </td>
                <td className={`${CELL} ${selected ? '' : rule} text-right`}>
                  <Fig>{job.zone}</Fig>
                </td>
                <td className={`${CELL} ${selected ? '' : rule} text-right`}>
                  <Fig>{job.readyFrom}</Fig>
                </td>
                <td className={`${CELL} ${selected ? '' : rule} text-right`}>
                  <Fig className="font-bold">{job.deliverBy}</Fig>
                </td>
                <td className={`${CELL} ${selected ? '' : rule} pl-4`}>
                  {job.pickup.business}
                </td>
                <td className={`${CELL} ${selected ? '' : rule}`}>
                  {job.dropoff.business}
                </td>
                <td className={`${CELL} ${selected ? '' : rule}`}>
                  {job.rider ?? 'None'}
                </td>
              </tr>
              {selected ? (
                <tr className={tone}>
                  <td
                    colSpan={COLUMNS.length}
                    className={`${rule} border-l-2 border-l-primary py-1.5 pl-6 pr-2`}
                  >
                    <JobAddresses job={job} />
                  </td>
                </tr>
              ) : null}
            </Fragment>
          );
        })}
      </tbody>
    </table>
  );
}
