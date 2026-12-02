import { Fragment } from 'react';
import { Button } from '@udixio/ui-react';
import {
  eligibility,
  isAssignable,
  openJobs,
  riderStateLabel,
  type Job,
  type Rider,
} from './board';
import { Figures, cx, riderHeaderCell, squareButton } from './ui';

interface RiderTableProps {
  riders: readonly Rider[];
  jobs: readonly Job[];
  selectedJob: Job | undefined;
  onAssign: (rider: Rider) => void;
}

const cell = 'px-1.5 py-1.5 align-top lg:px-2';
const reason = 'Cargo goes to a rider on a cargo bike.';

/** Riders with their state, bike and open jobs; Assign appears once a job is selected. */
export function RiderTable({
  riders,
  jobs,
  selectedJob,
  onAssign,
}: RiderTableProps) {
  const assigning = selectedJob !== undefined && isAssignable(selectedJob);
  return (
    <table className="w-full border-collapse text-left text-body-medium">
      <caption className="sr-only">Riders</caption>
      <thead>
        <tr>
          <th scope="col" className={cx(riderHeaderCell, 'text-left')}>
            Rider
          </th>
          <th scope="col" className={cx(riderHeaderCell, 'text-left')}>
            State
          </th>
          <th scope="col" className={cx(riderHeaderCell, 'text-left')}>
            Bike
          </th>
          <th scope="col" className={cx(riderHeaderCell, 'text-right')}>
            Open jobs
          </th>
          <th scope="col" className={riderHeaderCell}>
            <span className="sr-only">Assign</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {riders.map((rider) => {
          const open = openJobs(jobs, rider);
          const working = rider.availability.kind === 'working';
          const verdict = assigning ? eligibility(rider, selectedJob) : null;
          const blocked = verdict?.kind === 'cargo-only';
          const reasonId = `reason-${rider.name}`;
          return (
            <Fragment key={rider.name}>
              <tr
                className={cx(
                  !blocked && 'border-b border-b-outline-variant',
                  !working && 'text-on-surface-variant',
                )}
              >
                <th scope="row" className={cx(cell, 'text-left font-bold')}>
                  {rider.name}
                </th>
                <td className={cell}>{riderStateLabel(rider, open)}</td>
                <td className={cell}>{rider.bike}</td>
                <td className={cx(cell, 'text-right')}>
                  <Figures>{open}</Figures>
                </td>
                <td className="px-1.5 py-1 align-top lg:px-2">
                  {verdict?.kind === 'ok' && (
                    <Button
                      label="Assign"
                      aria-label={`Assign ${selectedJob?.id} to ${rider.name}`}
                      variant="outlined"
                      size="xSmall"
                      shape="squared"
                      shapeFeedback="none"
                      className={squareButton}
                      onClick={() => onAssign(rider)}
                    />
                  )}
                  {blocked && (
                    <Button
                      label="Assign"
                      aria-label={`Assign ${selectedJob?.id} to ${rider.name}`}
                      aria-describedby={reasonId}
                      variant="outlined"
                      size="xSmall"
                      shape="squared"
                      shapeFeedback="none"
                      className={squareButton}
                      disabled
                    />
                  )}
                  {verdict?.kind === 'already' && (
                    <span className="text-label-large">Assigned</span>
                  )}
                </td>
              </tr>
              {blocked && (
                <tr className="border-b border-b-outline-variant">
                  <td
                    id={reasonId}
                    colSpan={5}
                    className="px-1.5 pb-1.5 pt-0 text-label-large lg:px-2"
                  >
                    {reason}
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
