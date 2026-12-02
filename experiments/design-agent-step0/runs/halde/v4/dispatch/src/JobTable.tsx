import { Fragment } from 'react';
import { groupRank, type Job } from './board';
import {
  Figures,
  JobStateBox,
  Unassigned,
  cx,
  headerCell,
  jobButtonClasses,
  rowTone,
  selectionRule,
} from './ui';

interface JobTableProps {
  jobs: readonly Job[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

const cell = 'px-2 py-1.5 align-top';
const figureCell = cx(cell, 'text-right');

/** The board at desktop width: one ruled line per job, figures flush right. */
export function JobTable({ jobs, selectedId, onSelect }: JobTableProps) {
  return (
    <table className="hidden w-full border-collapse text-left text-body-medium lg:table">
      <caption className="sr-only">Jobs of the day</caption>
      <thead>
        <tr>
          <th
            scope="col"
            className={cx(
              headerCell,
              'border-l-2 border-l-transparent text-left',
            )}
          >
            Job
          </th>
          <th scope="col" className={cx(headerCell, 'text-left')}>
            State
          </th>
          <th scope="col" className={cx(headerCell, 'text-left')}>
            Service
          </th>
          <th scope="col" className={cx(headerCell, 'text-left')}>
            Load
          </th>
          <th scope="col" className={cx(headerCell, 'text-right')}>
            Zone
          </th>
          <th scope="col" className={cx(headerCell, 'text-right')}>
            Ready from
          </th>
          <th scope="col" className={cx(headerCell, 'text-right')}>
            Deliver by
          </th>
          <th scope="col" className={cx(headerCell, 'text-left')}>
            Pickup
          </th>
          <th scope="col" className={cx(headerCell, 'text-left')}>
            Drop-off
          </th>
          <th scope="col" className={cx(headerCell, 'text-left')}>
            Rider
          </th>
        </tr>
      </thead>
      <tbody>
        {jobs.map((job, index) => {
          const selected = job.id === selectedId;
          const endsGroup =
            index === jobs.length - 1 ||
            groupRank(jobs[index + 1]) !== groupRank(job);
          const rule = endsGroup
            ? 'border-b border-b-outline'
            : 'border-b border-b-outline-variant';
          const tone = rowTone(job);
          return (
            <Fragment key={job.id}>
              <tr
                className={cx(tone, 'cursor-pointer', !selected && rule)}
                onClick={() => onSelect(job.id)}
              >
                <th
                  scope="row"
                  className={cx(
                    'border-r border-r-outline p-0 text-left font-expressive text-body-medium',
                    selectionRule(selected),
                  )}
                >
                  <button
                    type="button"
                    aria-pressed={selected}
                    className={jobButtonClasses(job)}
                  >
                    {job.id}
                  </button>
                </th>
                <td className="px-2 py-1 align-top">
                  <JobStateBox job={job} />
                </td>
                <td className={cell}>{job.service}</td>
                <td className={cell}>{job.load}</td>
                <td className={figureCell}>
                  <Figures>{job.zone}</Figures>
                </td>
                <td className={figureCell}>
                  <Figures>{job.readyFrom}</Figures>
                </td>
                <td className={cx(figureCell, 'font-bold')}>
                  <Figures>{job.deliverBy}</Figures>
                </td>
                <td className={cell}>{job.pickup.business}</td>
                <td className={cell}>{job.dropOff.business}</td>
                <td className={cell}>{job.rider ?? <Unassigned />}</td>
              </tr>
              {selected && (
                <tr className={cx(tone, rule)}>
                  <td
                    colSpan={10}
                    className={cx(
                      'px-2 pb-1.5 pt-0 text-body-medium',
                      selectionRule(true),
                    )}
                  >
                    <span className="font-bold">Pickup</span>{' '}
                    {job.pickup.street}
                    <span className="px-3" aria-hidden="true">
                      |
                    </span>
                    <span className="font-bold">Drop-off</span>{' '}
                    {job.dropOff.street}
                  </td>
                </tr>
              )}
            </Fragment>
          );
        })}
      </tbody>
    </table>
  );
}
