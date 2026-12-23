import { stateLabel } from '../board';
import type { Job } from '../data';

/** Square box with the state written out, in capitals. Colour only backs the word. */
const TONE: Record<Job['state'], string> = {
  late: 'border-on-error-container bg-error-container text-on-error-container',
  problem:
    'border-on-error-container bg-error-container text-on-error-container',
  unassigned:
    'border-tertiary-container bg-tertiary-container text-on-tertiary-container',
  assigned: 'border-outline',
  'picked-up': 'border-outline',
  delivered: 'border-outline-variant text-on-surface-variant',
};

export function StateBox({ job }: { job: Job }) {
  return (
    <span
      className={`inline-block border px-1.5 py-0.5 text-label-medium uppercase lg:whitespace-nowrap ${TONE[job.state]}`}
    >
      {stateLabel(job)}
    </span>
  );
}
