import { Button } from '@udixio/ui-react';
import type { Job, Rider } from './data';
import { offerFor, openJobsOf, riderStatusLabel, takesRider } from './board';
import { flatButton, flatButtonParts } from './flat';

type Props = {
  riders: readonly Rider[];
  jobs: readonly Job[];
  selected: Job | null;
  onAssign: (rider: Rider) => void;
  onCancel: () => void;
};

const th =
  'border-b-2 border-b-on-surface px-2 py-1.5 text-label-medium font-medium uppercase';
const cell = 'border-b border-b-outline-variant px-2 py-1.5';

/** What the selected job lets the dispatcher do on one rider's row. */
function RiderOffer({
  job,
  rider,
  onAssign,
}: {
  job: Job;
  rider: Rider;
  onAssign: (rider: Rider) => void;
}) {
  const offer = offerFor(job, rider);
  if (offer.kind === 'none') return null;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <Button
        label="Assign"
        variant="outlined"
        {...flatButton}
        className={flatButtonParts}
        disabled={offer.kind === 'blocked'}
        onClick={() => onAssign(rider)}
      />
      {offer.kind === 'blocked' && (
        <span className="text-body-medium">{offer.reason}</span>
      )}
    </div>
  );
}

/** The line that tells what the riders are for right now. */
function Context({
  selected,
  onCancel,
}: {
  selected: Job | null;
  onCancel: () => void;
}) {
  if (!selected) {
    return (
      <p className="border-b border-outline px-3 py-2 text-body-medium">
        Select a job on the board, then assign a rider.
      </p>
    );
  }
  return (
    <div className="sticky top-0 z-10 flex items-center gap-3 border-b-2 border-l-2 border-b-on-surface border-l-primary bg-surface-container-lowest px-3 py-2 text-body-medium">
      <p className="grow">
        {takesRider(selected) ? (
          <>
            Assign <span className="font-expressive font-bold">{selected.id}</span>
            , deliver by{' '}
            <span className="font-expressive font-bold">{selected.deliverBy}</span>.
            {selected.load === 'Cargo' && ' Cargo load.'}
          </>
        ) : (
          <>
            <span className="font-expressive font-bold">{selected.id}</span> is
            past assigning. Only unassigned and assigned jobs take a rider.
          </>
        )}
      </p>
      <Button
        label="Cancel"
        variant="outlined"
        {...flatButton}
        className={flatButtonParts}
        onClick={onCancel}
      />
    </div>
  );
}

/** The riders as a ruled table at desktop width, as two-line records on a phone. */
export function RiderBoard({
  riders,
  jobs,
  selected,
  onAssign,
  onCancel,
}: Props) {
  const offering = selected && takesRider(selected) ? selected : null;
  return (
    <>
      <h2 className="sr-only text-title-small xl:not-sr-only xl:border-b xl:border-outline xl:px-3 xl:py-2">
        {riders.length} riders
      </h2>
      <Context selected={selected} onCancel={onCancel} />

      <table className="hidden w-full border-separate border-spacing-0 xl:table">
        <caption className="sr-only">Riders of the day</caption>
        <thead>
          <tr className="text-left">
            <th scope="col" className={th}>Rider</th>
            <th scope="col" className={th}>State</th>
            <th scope="col" className={th}>Bike</th>
            <th scope="col" className={`${th} text-right`}>Open jobs</th>
          </tr>
        </thead>
        {riders.map((rider) => {
          const offer = offering ? offerFor(offering, rider) : null;
          const hasOffer = offering && offer && offer.kind !== 'none';
          return (
            <tbody key={rider.name}>
              <tr className="text-body-medium">
                <td className={`${cell} font-bold`}>{rider.name}</td>
                <td className={cell}>{riderStatusLabel(rider)}</td>
                <td className={cell}>{rider.bike}</td>
                <td className={`${cell} text-right font-expressive`}>
                  {openJobsOf(rider, jobs)}
                </td>
              </tr>
              {hasOffer && (
                <tr>
                  <td colSpan={4} className={cell}>
                    <RiderOffer job={offering} rider={rider} onAssign={onAssign} />
                  </td>
                </tr>
              )}
            </tbody>
          );
        })}
      </table>

      <ul className="xl:hidden" aria-label="Riders of the day">
        {riders.map((rider) => (
          <li
            key={rider.name}
            className="flex flex-col gap-1 border-b border-b-outline-variant px-3 py-2 text-body-medium"
          >
            <span className="flex items-baseline gap-3">
              <span className="font-bold">{rider.name}</span>
              <span className="grow">{riderStatusLabel(rider)}</span>
              <span>
                <span className="font-expressive">{openJobsOf(rider, jobs)}</span>{' '}
                open
              </span>
            </span>
            <span>{rider.bike} bike</span>
            {offering && (
              <RiderOffer job={offering} rider={rider} onAssign={onAssign} />
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
