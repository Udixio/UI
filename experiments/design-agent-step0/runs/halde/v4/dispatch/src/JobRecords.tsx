import { Fragment } from 'react';
import { Button } from '@udixio/ui-react';
import { groupRank, isAssignable, stuckReason, type Job } from './board';
import {
  Figures,
  JobStateBox,
  Unassigned,
  cx,
  headerCell,
  jobButtonClasses,
  rowTone,
  selectionRule,
  squareButton,
} from './ui';

interface JobRecordsProps {
  jobs: readonly Job[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onAssign: (id: string) => void;
}

/** The board at phone width: each job is two ruled lines, never a card. */
export function JobRecords({
  jobs,
  selectedId,
  onSelect,
  onAssign,
}: JobRecordsProps) {
  return (
    <table className="w-full border-collapse text-left text-body-medium lg:hidden">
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
          <th scope="col" className={cx(headerCell, 'text-right')}>
            Deliver by
          </th>
        </tr>
      </thead>
      {jobs.map((job, index) => {
        const selected = job.id === selectedId;
        const endsGroup =
          index === jobs.length - 1 ||
          groupRank(jobs[index + 1]) !== groupRank(job);
        const rule = endsGroup
          ? 'border-b border-b-outline'
          : 'border-b border-b-outline-variant';
        const tone = rowTone(job);
        const closing = selected ? '' : rule;
        return (
          <tbody key={job.id} className={tone}>
            <tr onClick={() => onSelect(job.id)} className="cursor-pointer">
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
              <td className="px-2 py-1.5 text-right align-top font-bold">
                <Figures>{job.deliverBy}</Figures>
              </td>
            </tr>
            <tr className={closing} onClick={() => onSelect(job.id)}>
              <td
                colSpan={2}
                className={cx(
                  'px-2 pb-1.5 pt-0 align-top',
                  selectionRule(selected),
                )}
              >
                {job.pickup.business} to {job.dropOff.business}
              </td>
              <td className="px-2 pb-1.5 pt-0 text-right align-top">
                {job.rider ?? <Unassigned />}
              </td>
            </tr>
            {selected && (
              <Fragment>
                <tr>
                  <td
                    colSpan={3}
                    className={cx('px-2 pb-1.5 pt-0', selectionRule(true))}
                  >
                    <p>
                      <span className="font-bold">Pickup</span>{' '}
                      {job.pickup.street}
                    </p>
                    <p>
                      <span className="font-bold">Drop-off</span>{' '}
                      {job.dropOff.street}
                    </p>
                  </td>
                </tr>
                <tr className={rule}>
                  <td
                    colSpan={3}
                    className={cx('px-2 pb-2 pt-0', selectionRule(true))}
                  >
                    {isAssignable(job) ? (
                      <Button
                        label="Assign"
                        aria-label={`Assign ${job.id}`}
                        variant="outlined"
                        size="small"
                        shape="squared"
                        shapeFeedback="none"
                        className={squareButton}
                        onClick={() => onAssign(job.id)}
                      />
                    ) : (
                      <p>{stuckReason(job)}</p>
                    )}
                  </td>
                </tr>
              </Fragment>
            )}
          </tbody>
        );
      })}
    </table>
  );
}
