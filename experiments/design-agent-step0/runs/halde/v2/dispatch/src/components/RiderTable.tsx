import {
  REFUSAL_TEXT,
  assignRefusal,
  canWork,
  isAssignable,
  openJobsOf,
  riderStateLabel,
  stateSentence,
} from '../board';
import type { ReactNode } from 'react';
import type { Job, Rider } from '../data';
import { Fig } from './Fig';
import { SquareButton } from './SquareButton';

export interface RiderTableProps {
  riders: readonly Rider[];
  jobs: readonly Job[];
  /** The selected job, when there is one. */
  job: Job | null;
  onAssign: (riderName: string) => void;
}

const HEAD = 'px-2 py-2 text-label-medium uppercase whitespace-nowrap';
const CELL = 'px-2 py-1.5 align-middle';

/** The riders, and an Assign button on each rider who can take the selected job. */
export function RiderTable({ riders, jobs, job, onAssign }: RiderTableProps) {
  const assigning = job !== null && isAssignable(job);
  return (
    <>
      {job !== null && !assigning ? (
        <p className="px-4 pb-2 text-body-medium">
          {job.id} is {stateSentence(job)}. It cannot be assigned.
        </p>
      ) : null}
      <table className="w-full border-collapse text-left text-body-medium">
        <caption className="sr-only">Riders</caption>
        <thead>
          <tr className="border-b-2 border-on-surface">
            <th scope="col" className={`${HEAD} pl-4 text-left`}>
              Rider
            </th>
            <th scope="col" className={`${HEAD} text-left`}>
              State
            </th>
            <th scope="col" className={`${HEAD} text-left`}>
              Bike
            </th>
            <th scope="col" className={`${HEAD} pr-4 text-right`}>
              Open jobs
            </th>
          </tr>
        </thead>
        <tbody>
          {riders.map((rider) => {
            const off = !canWork(rider);
            const refusal =
              assigning && !off ? assignRefusal(job, rider) : null;
            const showAssign = assigning && !off;
            const rule = 'border-b border-outline-variant';
            const ink = off ? 'text-on-surface-variant' : '';
            return (
              <RiderRows
                key={rider.name}
                rider={rider}
                ink={ink}
                rule={showAssign ? '' : rule}
                state={riderStateLabel(rider, jobs)}
                open={openJobsOf(jobs, rider)}
                action={
                  showAssign ? (
                    <div
                      className={`flex items-center gap-3 pb-2 pl-4 pr-2 ${rule}`}
                    >
                      <SquareButton
                        label="Assign"
                        variant="outlined"
                        size="xSmall"
                        disabled={refusal !== null}
                        aria-label={`Assign ${job.id} to ${rider.name}`}
                        onClick={() => onAssign(rider.name)}
                      />
                      {refusal !== null ? (
                        <span className="text-body-small">
                          {REFUSAL_TEXT[refusal]}
                        </span>
                      ) : null}
                    </div>
                  ) : null
                }
              />
            );
          })}
        </tbody>
      </table>
    </>
  );
}

function RiderRows({
  rider,
  ink,
  rule,
  state,
  open,
  action,
}: {
  rider: Rider;
  ink: string;
  rule: string;
  state: string;
  open: number;
  action: ReactNode;
}) {
  return (
    <>
      <tr className={ink}>
        <th scope="row" className={`${CELL} ${rule} pl-4 text-left font-bold`}>
          {rider.name}
        </th>
        <td className={`${CELL} ${rule}`}>{state}</td>
        <td className={`${CELL} ${rule}`}>{rider.bike}</td>
        <td className={`${CELL} ${rule} pr-4 text-right`}>
          <Fig>{open}</Fig>
        </td>
      </tr>
      {action !== null ? (
        <tr>
          <td colSpan={4} className="p-0">
            {action}
          </td>
        </tr>
      ) : null}
    </>
  );
}
