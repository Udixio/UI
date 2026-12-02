import type { Job } from './data';
import { stateLabel } from './board';

const TONE: Record<Job['state']['kind'], string> = {
  late: 'border-on-error-container bg-error-container text-on-error-container',
  problem:
    'border-on-error-container bg-error-container text-on-error-container',
  unassigned:
    'border-on-tertiary-container bg-tertiary-container text-on-tertiary-container',
  assigned: 'border-outline text-on-surface',
  'picked-up': 'border-outline text-on-surface',
  delivered: 'border-outline text-on-surface-variant',
};

/** A job's state: a square box with its word, never a colour alone. */
export function StateBox({ job }: { job: Job }) {
  const { state } = job;
  return (
    <span
      className={`inline-block border px-1.5 py-0.5 text-label-medium uppercase ${TONE[state.kind]}`}
    >
      {state.kind === 'delivered' ? (
        <>
          Delivered <span className="font-expressive">{state.at}</span>
        </>
      ) : (
        stateLabel(job)
      )}
    </span>
  );
}
